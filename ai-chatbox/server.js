// Small server for the Vitalis AI-chatbox.
// - Serves the chatbox files (index.html, chatbox.js, images, videos).
// - /api/status tells the page whether Claude is connected.
// - /api/chat sends a free question to Claude.
//
// We do NOT have an API key yet. Without ANTHROPIC_API_KEY the chatbox still works with the
// prepared answers; the AI conversation can only be tested once it is connected to Claude.
// The key stays on the server: never put it in the browser code or commit it to git.
import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import Anthropic from "@anthropic-ai/sdk";

const here = path.dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.env.PORT) || 3000;
const connected = Boolean(process.env.ANTHROPIC_API_KEY);
const client = connected ? new Anthropic() : null;

const SYSTEM = `You are the Vitalis assistant: a friendly helper for older residents of Vitalis, a care organisation in Eindhoven.
Your answers are read out loud by a speech voice.
- Keep it short and simple: at most four short sentences. No lists, formatting or emoji.
- Give no medical advice and never tell anyone to change their medicine. For pain, illness, medicine or doubt: tell them to ask a carer.
- In an emergency or after a fall: tell them to press the alarm button right away or call a carer.
- There are prepared spoken step-by-step explanations for putting on compression socks and for the medicine dispenser. If the question is about those, tell them to tap that button.
- If you are not sure about something, say so honestly and refer them to a carer.`;

// The chatbox can be switched between Dutch and English; Claude answers in the chosen language.
const LANG = {
  nl: { rule: 'Answer in simple Dutch and address the resident formally with "u". The buttons are called "Steunkousen aantrekken" and "De medicijndispenser".',
        refused: "Daar kan ik u niet mee helpen. Vraag het gerust aan een verzorgende.",
        empty: "Daar weet ik het antwoord niet op. Vraag het gerust aan een verzorgende." },
  en: { rule: 'Answer in simple, polite English. The buttons are called "Putting on compression socks" and "The medicine dispenser".',
        refused: "I can't help you with that. Please ask a carer.",
        empty: "I don't know the answer to that. Please ask a carer." }
};

const TYPES = { ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".css": "text/css; charset=utf-8",
  ".png": "image/png", ".jpg": "image/jpeg", ".mp4": "video/mp4", ".json": "application/json" };

function send(res, status, body, type = "application/json") {
  res.writeHead(status, { "Content-Type": type });
  res.end(typeof body === "string" ? body : JSON.stringify(body));
}

function readJson(req) {
  return new Promise((resolve, reject) => {
    let data = "";
    req.on("data", (c) => { data += c; if (data.length > 100_000) req.destroy(); });
    req.on("end", () => { try { resolve(JSON.parse(data || "{}")); } catch (e) { reject(e); } });
    req.on("error", reject);
  });
}

// Keep only well-formed, alternating user/assistant text turns that start with the user.
function cleanMessages(list) {
  const out = [];
  for (const m of Array.isArray(list) ? list.slice(-12) : []) {
    if (!m || !["user", "assistant"].includes(m.role) || typeof m.content !== "string") continue;
    const content = m.content.slice(0, 2000).trim();
    if (!content) continue;
    if (out.length === 0 && m.role !== "user") continue;
    if (out.length && out[out.length - 1].role === m.role) out[out.length - 1].content += "\n" + content;
    else out.push({ role: m.role, content });
  }
  return out;
}

async function chat(req, res) {
  if (!client) return send(res, 503, { error: "Nog geen API-sleutel: de chatbox is niet met Claude verbonden." });
  let body;
  try { body = await readJson(req); } catch { return send(res, 400, { error: "Ongeldig verzoek" }); }
  const L = LANG[body.lang] || LANG.nl;
  const messages = cleanMessages(body.messages);
  if (!messages.length || messages[messages.length - 1].role !== "user") return send(res, 400, { error: "Geen vraag" });
  try {
    const response = await client.beta.messages.create({
      model: "claude-opus-5-5",
      max_tokens: 16000,
      output_config: { effort: "low" },          // short spoken answers: low effort is quick and enough
      betas: ["server-side-fallback-2026-07-01"],
      fallbacks: "default",                      // if a request is declined, the API retries on a fallback model
      system: `${SYSTEM}\n- ${L.rule}`,
      messages,
    });
    if (response.stop_reason === "refusal") {
      return send(res, 200, { reply: L.refused });
    }
    const reply = response.content.filter((b) => b.type === "text").map((b) => b.text).join(" ").trim();
    send(res, 200, { reply: reply || L.empty });
  } catch (err) {
    if (err instanceof Anthropic.AuthenticationError) console.error("Claude: API-sleutel klopt niet.");
    else if (err instanceof Anthropic.RateLimitError) console.error("Claude: te veel verzoeken, probeer later opnieuw.");
    else if (err instanceof Anthropic.APIError) console.error("Claude API-fout:", err.status, err.message);
    else console.error("Claude: geen verbinding:", err);
    send(res, 502, { error: "Claude gaf geen antwoord" });
  }
}

function serveFile(req, res) {
  const urlPath = decodeURIComponent(new URL(req.url, "http://localhost").pathname);
  const file = path.normalize(path.join(here, urlPath === "/" ? "index.html" : urlPath));
  if (!file.startsWith(here + path.sep) || path.basename(file) === "server.js" || file.includes("node_modules")) {
    return send(res, 404, "Niet gevonden", "text/plain");
  }
  fs.stat(file, (err, st) => {
    if (err || !st.isFile()) return send(res, 404, "Niet gevonden", "text/plain");
    res.writeHead(200, { "Content-Type": TYPES[path.extname(file)] || "application/octet-stream", "Content-Length": st.size });
    fs.createReadStream(file).pipe(res);
  });
}

http.createServer((req, res) => {
  if (req.url === "/api/status") return send(res, 200, { connected });
  if (req.url === "/api/chat" && req.method === "POST") return chat(req, res);
  if (req.method === "GET") return serveFile(req, res);
  send(res, 405, "Niet toegestaan", "text/plain");
}).listen(PORT, () => {
  console.log(`Vitalis AI-chatbox: http://localhost:${PORT}`);
  console.log(connected
    ? "Claude is verbonden (ANTHROPIC_API_KEY gevonden)."
    : "Nog geen API-sleutel: alleen de voorbereide antwoorden werken. Zet ANTHROPIC_API_KEY om Claude te verbinden.");
});
