// Vitalis AI-chatbox: a talking chatbox, in Dutch and English.
// The narrator speaks every instruction step by step (from the memory-wall prototype) and listens for
// voice commands: "ja"/"yes", "nog een keer"/"again", or a question via the microphone.
// Prepared answers always work. Free questions go to Claude via server.js, but only when an API key is set
// there. We don't have one yet, so that part can only be tested once the chatbox is connected to Claude.
(() => {
  const $ = (s) => document.querySelector(s);
  const chat = $("#chat");
  let lang = localStorage.getItem("vitalis-lang") === "en" ? "en" : "nl";
  let C = window.CONTENT[lang];
  let connected = false;     // true when server.js reports an API key
  let muted = false, started = false;

  /* ---------------- texts on the page ---------------- */
  function paintUi() {
    const u = C.ui;
    document.documentElement.lang = lang;
    $(".sub").textContent = u.sub;
    $("#startBtn").textContent = u.start;
    $("#howBtn").textContent = u.how;
    $("#muteBtn").textContent = muted ? u.voiceOff : u.voiceOn;
    $("#notice").innerHTML = u.notice;
    $("#input").placeholder = u.placeholder;
    $("#sendBtn").textContent = u.send;
    $("#micBtn").setAttribute("aria-label", u.mic);
    $("#listening").lastChild.textContent = " " + u.listening;
    $("#langBtn").textContent = lang === "nl" ? "🇬🇧 English" : "🇳🇱 Nederlands";
    $("#status").textContent = connected ? u.connected : u.notConnected;
    $("#topics").innerHTML = C.topics.map(t => `<button class="topic" data-topic="${t.id}">${t.icon} ${esc(t.label)}</button>`).join("");
  }

  /* ---------------- connection status ---------------- */
  async function checkStatus() {
    try {
      const r = await fetch("api/status", { cache: "no-store" });
      connected = r.ok && (await r.json()).connected === true;
    } catch { connected = false; }      // opened as a file or server not running
    $("#status").classList.toggle("is-on", connected);
    $("#notice").hidden = connected;
    paintUi();
  }

  /* ---------------- narrator ---------------- */
  const synth = window.speechSynthesis;
  let voice = null;
  function pickVoice() {
    const vs = synth ? synth.getVoices() : [];
    const code = C.speechLang, base = code.slice(0, 2);
    const exact = new RegExp(code.replace("-", "[-_]"), "i");
    voice = vs.find(v => exact.test(v.lang) && /natural|online/i.test(v.name))
         || vs.find(v => exact.test(v.lang)) || vs.find(v => v.lang.toLowerCase().startsWith(base)) || null;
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
      u.lang = C.speechLang; u.rate = 0.88; u.pitch = 1; if (voice) u.voice = voice;
      if (i === parts.length - 1) u.onend = () => { if (token === sayToken && onend) onend(); };
      synth.speak(u);
    });
  }
  const hush = () => { sayToken++; synth && synth.cancel(); };

  /* ---------------- chat bubbles ---------------- */
  function esc(s) { return String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c])); }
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
    rep.className = "msg__say"; rep.textContent = "🔊"; rep.setAttribute("aria-label", C.ui.repeat);
    rep.onclick = () => say(text);
    el.appendChild(rep);
    say(text, onend);
    return el;
  }

  /* ---------------- "How does it work?" ---------------- */
  function explainHowItWorks() {
    stopConfirm(); stepToken++;
    bot(C.howItWorks, () => { if (!connected) bot(C.noApiKey); });
  }

  /* ---------------- prepared topics: step by step, spoken ---------------- */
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
    const text = t.steps[i], last = i === t.steps.length - 1, u = C.ui;
    const card = document.createElement("div");
    card.className = "step";
    card.innerHTML = `
      <div class="step__side"><span class="step__num">${i + 1}</span><span class="step__icon">${t.icon}</span></div>
      <div class="step__body">
        <h3>${esc(t.label)}</h3>
        <div class="progress">${t.steps.map((_, n) => `<i class="${n <= i ? "on" : ""}"></i>`).join("")}</div>
        <p class="step__text">${esc(text)}</p>
        <div class="step__btns">
          <button class="btn btn--ghost" data-again>${u.again}</button>
          <button class="btn" data-ok>${last ? u.okLast : u.ok}</button>
        </div>
        <div class="note">${u.note}</div>
      </div>`;
    chat.appendChild(card); scroll();

    // The narrator explains this step, asks if it worked, and waits for "yes" (voice) or a tap on the button.
    const token = ++stepToken;
    const next = () => {
      if (token !== stepToken) return; stopConfirm(); stepToken++;
      card.classList.add("is-old");
      if (last) bot(t.done); else showStep(t, i + 1);
    };
    const again = () => { if (token !== stepToken) return; stopConfirm(); explain(false); };
    const question = last ? t.lastQuestion : u.stepQuestion;
    function explain(first) {
      say(`${first && i === 0 ? t.intro + " " : ""}${u.step} ${i + 1}. ${text} ${question}`, () => {
        if (token === stepToken) askConfirm({ yes: next, repeat: again });
      });
    }
    card.querySelector("[data-ok]").onclick = next;
    card.querySelector("[data-again]").onclick = again;
    explain(true);
  }

  /* ---------------- voice commands (speech recognition) ---------------- */
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  let confirmRec = null, rec = null;
  const showListening = (on) => { $("#listening").hidden = !on; };
  function stopConfirm() { if (confirmRec) { try { confirmRec.abort(); } catch {} confirmRec = null; } showListening(false); }
  // After each step: listen briefly for "yes" / "again". Without speech recognition the buttons still work.
  function askConfirm({ yes, repeat }) {
    if (!SR) return;
    stopConfirm();
    const r = confirmRec = new SR(); r.lang = C.speechLang; r.interimResults = false; r.maxAlternatives = 3;
    showListening(true);
    r.onresult = (e) => {
      const said = [...e.results[0]].map(a => a.transcript.toLowerCase()).join(" | ");
      if (C.repeat.test(said)) repeat(); else if (C.yes.test(said)) yes();
    };
    r.onerror = () => {};
    r.onend = () => { if (confirmRec === r) { confirmRec = null; showListening(false); } };
    try { r.start(); } catch {}
    setTimeout(() => { if (confirmRec === r) r.stop(); }, 9000);
  }
  // Microphone button: ask a question by voice.
  function listen() {
    if (!SR) { bot(C.ui.noMic); return; }
    if (rec) { rec.stop(); return; }
    hush(); stopConfirm();
    rec = new SR(); rec.lang = C.speechLang; rec.interimResults = false; rec.maxAlternatives = 3;
    const mic = $("#micBtn"); mic.classList.add("is-on"); showListening(true);
    let got = false;
    rec.onresult = (e) => { got = true; const alts = [...e.results[0]].map(a => a.transcript); handle(alts.find(a => match(a)) || alts[0]); };
    rec.onerror = () => {};
    rec.onend = () => { showListening(false); mic.classList.remove("is-on"); rec = null;
      if (!got) bot(C.ui.heardNothing); };
    rec.start();
    setTimeout(() => rec && rec.stop(), 8000);   // never listen longer than 8 seconds
  }

  /* ---------------- answering a question ---------------- */
  let history = [];   // only the free conversation with Claude
  async function askClaude(text) {
    const typing = bubble("bot", C.ui.thinking); typing.classList.add("msg--typing");
    history.push({ role: "user", content: text });
    try {
      const r = await fetch("api/chat", { method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ lang, messages: history.slice(-12) }) });
      const data = await r.json();
      typing.remove();
      if (!r.ok || !data.reply) throw new Error(data.error || "no answer");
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
    if (C.howQuestion.test(text)) { explainHowItWorks(); return; }
    const t = match(text);
    if (t) { showStep(t, 0); return; }
    if (connected) { askClaude(text); return; }
    bot(`${C.unknown} ${C.ui.notConnectedYet}`);
  }

  /* ---------------- language switch ---------------- */
  function setLang(next) {
    lang = next; C = window.CONTENT[lang];
    localStorage.setItem("vitalis-lang", lang);
    hush(); stopConfirm(); stepToken++;
    chat.innerHTML = ""; history = [];
    pickVoice(); paintUi();
    if (started) explainHowItWorks();
  }

  /* ---------------- wiring ---------------- */
  $("#topics").addEventListener("click", (e) => {
    const b = e.target.closest("[data-topic]"); if (!b) return;
    const t = C.topics.find(x => x.id === b.dataset.topic);
    hush(); stepToken++; bubble("user", t.label); showStep(t, 0);
  });
  $("#composer").addEventListener("submit", (e) => { e.preventDefault(); const i = $("#input"); handle(i.value); i.value = ""; });
  $("#micBtn").onclick = listen;
  $("#howBtn").onclick = explainHowItWorks;
  $("#langBtn").onclick = () => setLang(lang === "nl" ? "en" : "nl");
  $("#muteBtn").onclick = () => {
    muted = !muted; if (muted) hush();
    $("#muteBtn").textContent = muted ? C.ui.voiceOff : C.ui.voiceOn;
    $("#muteBtn").setAttribute("aria-pressed", String(muted));
  };
  $("#startBtn").onclick = () => { started = true; $("#start").hidden = true; explainHowItWorks(); };

  paintUi();
  checkStatus();
})();
