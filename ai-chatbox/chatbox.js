// Vitalis AI-chatbox: voice narrator + guided steps (from the memory-wall prototype) in a chat window.
// Prepared answers always work offline. Free questions go to Claude via server.js, but only when an
// API key is set there. We don't have one yet, so that part can only be tested once connected to Claude.
(() => {
  const C = window.CONTENT;
  const $ = (s) => document.querySelector(s);
  const chat = $("#chat");
  let connected = false;     // true when server.js reports an API key
  let muted = false;

  /* ---------------- connection status ---------------- */
  async function checkStatus() {
    try {
      const r = await fetch("api/status", { cache: "no-store" });
      connected = r.ok && (await r.json()).connected === true;
    } catch { connected = false; }      // opened as a file or server not running
    $("#status").textContent = connected ? "Claude: verbonden" : "Claude: niet verbonden";
    $("#status").classList.toggle("is-on", connected);
    $("#notice").hidden = connected;
  }

  /* ---------------- narrator (Dutch voice) ---------------- */
  const synth = window.speechSynthesis;
  let nlVoice = null;
  function pickVoice() {
    const vs = synth ? synth.getVoices() : [];
    nlVoice = vs.find(v => /nl[-_]NL/i.test(v.lang) && /natural|online/i.test(v.name))
           || vs.find(v => /nl[-_]NL/i.test(v.lang)) || vs.find(v => /^nl/i.test(v.lang)) || null;
  }
  if (synth) { pickVoice(); synth.onvoiceschanged = pickVoice; }
  // Speaks sentence by sentence (long single utterances can stall in Chrome); onend runs after the last one.
  let sayToken = 0;
  function say(text, onend) {
    const token = ++sayToken;
    if (!synth || muted) { onend && setTimeout(() => token === sayToken && onend(), 600); return; }
    synth.cancel();
    const parts = text.match(/[^.!?]+[.!?]*/g) || [text];
    parts.forEach((part, i) => {
      const u = new SpeechSynthesisUtterance(part.trim());
      u.lang = "nl-NL"; u.rate = 0.88; u.pitch = 1; if (nlVoice) u.voice = nlVoice;
      if (i === parts.length - 1) u.onend = () => { if (token === sayToken && onend) onend(); };
      synth.speak(u);
    });
  }
  const hush = () => { sayToken++; synth && synth.cancel(); };

  /* ---------------- chat bubbles ---------------- */
  const esc = (s) => String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  function scroll() { chat.scrollTop = chat.scrollHeight; }
  function bubble(who, text) {
    const el = document.createElement("div");
    el.className = `msg msg--${who}`;
    el.innerHTML = esc(text);
    chat.appendChild(el); scroll();
    return el;
  }
  // A bot message is always spoken too; the 🔊 button repeats it.
  function bot(text, onend) {
    const el = bubble("bot", text);
    const rep = document.createElement("button");
    rep.className = "msg__say"; rep.textContent = "🔊"; rep.setAttribute("aria-label", "Nog een keer voorlezen");
    rep.onclick = () => say(text);
    el.appendChild(rep);
    say(text, onend);
    return el;
  }

  /* ---------------- "Hoe werkt het?" ---------------- */
  function explainHowItWorks() {
    stopConfirm(); stepToken++;
    bot(C.howItWorks, () => { if (!connected) bot(C.noApiKey); });
  }

  /* ---------------- prepared topics: step by step with voice ---------------- */
  function match(text) {
    const words = text.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");
    let best = null, score = 0;
    for (const t of C.topics) {
      const sc = t.keywords.filter(k => words.includes(k)).length;
      if (sc > score) { score = sc; best = t; }
    }
    return best;
  }

  let stepToken = 0;
  function showStep(t, i) {
    stopConfirm();
    chat.querySelectorAll(".step").forEach(s => s.classList.add("is-old"));
    const s = t.steps[i], last = i === t.steps.length - 1;
    const card = document.createElement("div");
    card.className = "step";
    card.innerHTML = `
      <div class="step__pic"><span class="step__num">${i + 1}</span>
        ${s.video ? `<video src="${s.video}" poster="${s.img}" autoplay muted loop playsinline></video>` : `<img src="${s.img}" alt="">`}</div>
      <div class="step__body">
        <h3>${esc(t.label)}</h3>
        <div class="progress">${t.steps.map((_, n) => `<i class="${n <= i ? "on" : ""}"></i>`).join("")}</div>
        <p class="step__text">${esc(s.text)}</p>
        <div class="step__btns">
          <button class="btn btn--ghost" data-again>Nog een keer</button>
          <button class="btn" data-ok>${last ? "Gelukt, klaar" : "Gelukt ›"}</button>
        </div>
        <div class="note">Voorbeeldtekst — wordt nog gecontroleerd door Vitalis.</div>
      </div>`;
    chat.appendChild(card); scroll();

    // The narrator explains this step, asks if it worked, and waits for "ja" (voice) or a tap on "Gelukt".
    const token = ++stepToken;
    const next = () => {
      if (token !== stepToken) return; stopConfirm(); stepToken++;
      card.classList.add("is-old");
      if (last) bot(t.done); else showStep(t, i + 1);
    };
    const again = () => { if (token !== stepToken) return; stopConfirm(); explain(false); };
    const question = last ? t.lastQuestion : "Is het gelukt? Zeg ja, of tik op gelukt. Dan gaan we verder.";
    function explain(first) {
      say(`${first && i === 0 ? t.intro + " " : ""}Stap ${i + 1}. ${s.text} ${question}`, () => {
        if (token === stepToken) askConfirm({ yes: next, repeat: again });
      });
    }
    card.querySelector("[data-ok]").onclick = next;
    card.querySelector("[data-again]").onclick = again;
    explain(true);
  }

  /* ---------------- speech recognition ---------------- */
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  let confirmRec = null, rec = null;
  const YES = /\b(ja|jawel|gelukt|klaar|volgende|verder|oke|okay|ok|goed|zit goed)\b/;
  const REPEAT = /\b(nee|nog een keer|nog eens|herhaal|opnieuw|wat|pardon|niet gelukt)\b/;
  const showListening = (on) => { $("#listening").hidden = !on; };
  function stopConfirm() { if (confirmRec) { try { confirmRec.abort(); } catch {} confirmRec = null; } showListening(false); }
  // After each step: listen briefly for "ja" / "nog een keer". Without speech recognition the buttons still work.
  function askConfirm({ yes, repeat }) {
    if (!SR) return;
    stopConfirm();
    const r = confirmRec = new SR(); r.lang = "nl-NL"; r.interimResults = false; r.maxAlternatives = 3;
    showListening(true);
    r.onresult = (e) => {
      const said = [...e.results[0]].map(a => a.transcript.toLowerCase()).join(" | ");
      if (REPEAT.test(said)) repeat(); else if (YES.test(said)) yes();
    };
    r.onerror = () => {};
    r.onend = () => { if (confirmRec === r) { confirmRec = null; showListening(false); } };
    try { r.start(); } catch {}
    setTimeout(() => { if (confirmRec === r) r.stop(); }, 9000);
  }
  // Microphone button: ask a question by voice.
  function listen() {
    if (!SR) { bot("Spreken werkt niet in deze browser. Typ uw vraag, of tik op een onderwerp."); return; }
    if (rec) { rec.stop(); return; }
    hush(); stopConfirm();
    rec = new SR(); rec.lang = "nl-NL"; rec.interimResults = false; rec.maxAlternatives = 3;
    const mic = $("#micBtn"); mic.classList.add("is-on"); showListening(true);
    let got = false;
    rec.onresult = (e) => { got = true; const alts = [...e.results[0]].map(a => a.transcript); handle(alts.find(a => match(a)) || alts[0]); };
    rec.onerror = () => {};
    rec.onend = () => { showListening(false); mic.classList.remove("is-on"); rec = null;
      if (!got) bot("Ik heb niets gehoord. Tik nog een keer op de microfoon."); };
    rec.start();
    setTimeout(() => rec && rec.stop(), 8000);   // never listen longer than 8 seconds
  }

  /* ---------------- answering a question ---------------- */
  const history = [];   // only the free conversation with Claude
  async function askClaude(text) {
    const typing = bubble("bot", "Even denken…"); typing.classList.add("msg--typing");
    history.push({ role: "user", content: text });
    try {
      const r = await fetch("api/chat", { method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ messages: history.slice(-12) }) });
      const data = await r.json();
      typing.remove();
      if (!r.ok || !data.reply) throw new Error(data.error || "geen antwoord");
      history.push({ role: "assistant", content: data.reply });
      bot(data.reply);
    } catch (err) {
      typing.remove(); history.pop();
      console.warn("Claude:", err);
      bot(C.unknown);
    }
  }
  function handle(text) {
    text = String(text || "").trim(); if (!text) return;
    hush(); stopConfirm(); stepToken++;
    bubble("user", text);
    if (/hoe werkt (het|dit|jij|u)/i.test(text)) { explainHowItWorks(); return; }
    const t = match(text);
    if (t) { showStep(t, 0); return; }
    if (connected) { askClaude(text); return; }
    bot(`${C.unknown} Het AI-gesprek werkt pas als de chatbox met Claude is verbonden.`);
  }

  /* ---------------- wiring ---------------- */
  $("#topics").innerHTML = C.topics.map(t => `<button class="topic" data-topic="${t.id}">${t.icon} ${esc(t.label)}</button>`).join("");
  $("#topics").addEventListener("click", (e) => {
    const b = e.target.closest("[data-topic]"); if (!b) return;
    const t = C.topics.find(x => x.id === b.dataset.topic);
    hush(); stepToken++; bubble("user", t.label); showStep(t, 0);
  });
  $("#composer").addEventListener("submit", (e) => { e.preventDefault(); const i = $("#input"); handle(i.value); i.value = ""; });
  $("#micBtn").onclick = listen;
  $("#howBtn").onclick = explainHowItWorks;
  $("#muteBtn").onclick = () => {
    muted = !muted; if (muted) hush();
    $("#muteBtn").textContent = muted ? "🔇 Stem uit" : "🔊 Stem aan";
    $("#muteBtn").setAttribute("aria-pressed", String(muted));
  };
  $("#startBtn").onclick = () => { $("#start").hidden = true; explainHowItWorks(); };

  checkStatus();
})();
