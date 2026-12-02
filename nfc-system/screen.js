// Memory screen for the home. Waits for a bracelet scan, then shows that
// resident's photos and videos full screen. Tapping shows the note.
//
// A bracelet scan can arrive in four ways:
//   1. Arduino + RC522 over USB (arduino/nfc-reader): Web Serial in desktop
//      Chrome/Edge. Click "Connect scanner" once; after that it reconnects by itself.
//   2. USB NFC reader in keyboard mode: it "types" the number and presses Enter.
//   3. Web NFC (Chrome on Android): reads a Text or URL record on the tag.
//   4. For testing: screen.html?resident=12345678, or type 8 digits + Enter.
//
// Keyboard (staff/testing): ←/→ step through memories, Esc returns to the start screen.
//
// URL options: ?photoSeconds=10  ?idleSeconds=300  ?resident=12345678

import { watchMemories } from "./db.js";

const params = new URLSearchParams(location.search);
const PHOTO_SECONDS = Number(params.get("photoSeconds")) || 10;
const IDLE_SECONDS = Number(params.get("idleSeconds")) || 300;
const MESSAGE_SECONDS = 8;

// All resident-facing text in one place so it's easy to translate.
const TEXT = {
  loading: "One moment…",
  empty: "There are no memories for this bracelet yet.",
  unknown: "This bracelet wasn't recognised. Please try again.",
  offline: "The memories couldn't be loaded. Please check the internet connection.",
  noNote: "No message was added to this one.",
  sharedOn: (date) => `Shared on ${date.toLocaleDateString(undefined, { day: "numeric", month: "long", year: "numeric" })}`,
  nfcEnable: "Tap the screen once to turn on the bracelet scanner",
  nfcReady: "",
  nfcFailed: "The bracelet scanner couldn't start",
  readerStarting: "Starting the bracelet scanner…",
  readerWiring: "The scanner is connected, but the NFC reader isn't responding. Check its wiring.",
  readerLost: "The bracelet scanner was disconnected. Plug it back in.",
  readerBusy: "The scanner couldn't be opened. Close any other program using it (such as the Arduino Serial Monitor).",
};

const $ = (id) => document.getElementById(id);

const session = {
  resident: null,
  memories: [],
  index: -1,
  loaded: false,
  unsubscribe: () => {},
  media: null, // { pause, resume, destroy } for the current slide
  slideToken: 0, // guards against async work for a slide that's no longer shown
  advanceTimer: null,
  idleTimer: null,
  messageTimer: null,
  noteOpen: false,
};

// ================================================================= Views

function showView(name) {
  for (const v of ["idle", "show", "message"]) $(v).hidden = v !== name;
  document.body.classList.toggle("hide-cursor", name !== "idle");
}

function showMessage(text, { thenIdle = true } = {}) {
  $("message-text").textContent = text;
  showView("message");
  clearTimeout(session.messageTimer);
  if (thenIdle) session.messageTimer = setTimeout(endSession, MESSAGE_SECONDS * 1000);
}

// ================================================================= Idle clock

function tickClock() {
  const now = new Date();
  $("clock-time").textContent = now.toLocaleTimeString(undefined, { hour: "2-digit", minute: "2-digit" });
  $("clock-date").textContent = now.toLocaleDateString(undefined, { weekday: "long", day: "numeric", month: "long" });
}
tickClock();
setInterval(tickClock, 10_000);

// ================================================================= Sessions

function startSession(residentNumber) {
  endSession({ quiet: true });
  session.resident = residentNumber;
  showMessage(TEXT.loading, { thenIdle: false });
  resetIdleTimer();

  session.unsubscribe = watchMemories(
    residentNumber,
    (memories) => onMemories(residentNumber, memories),
    (err) => {
      console.error(err);
      if (session.resident === residentNumber) showMessage(TEXT.offline);
    },
  );
}

function onMemories(residentNumber, memories) {
  if (session.resident !== residentNumber) return;
  const current = session.memories[session.index];
  session.memories = memories;

  if (!session.loaded) {
    session.loaded = true;
    if (memories.length === 0) return showMessage(TEXT.empty);
    clearTimeout(session.messageTimer);
    showView("show");
    return showSlide(0);
  }

  // Live update while showing (e.g. family uploaded something new).
  if (memories.length === 0) return showMessage(TEXT.empty);
  if ($("show").hidden) {
    clearTimeout(session.messageTimer);
    showView("show");
    return showSlide(0);
  }
  const newIndex = current ? memories.findIndex((m) => m.id === current.id) : -1;
  if (newIndex === -1) {
    showSlide(Math.min(session.index, memories.length - 1));
  } else {
    session.index = newIndex;
    renderDots();
  }
}

function endSession({ quiet = false } = {}) {
  session.unsubscribe();
  session.unsubscribe = () => {};
  destroyMedia();
  clearTimeout(session.advanceTimer);
  clearTimeout(session.idleTimer);
  clearTimeout(session.messageTimer);
  Object.assign(session, { resident: null, memories: [], index: -1, loaded: false, noteOpen: false });
  $("stage").replaceChildren();
  $("note").hidden = true;
  $("show").classList.remove("note-open");
  if (!quiet) showView("idle");
}

function resetIdleTimer() {
  clearTimeout(session.idleTimer);
  session.idleTimer = setTimeout(endSession, IDLE_SECONDS * 1000);
}

// ================================================================= Slides

function destroyMedia() {
  session.slideToken++;
  session.media?.destroy();
  session.media = null;
}

function showSlide(index) {
  const memory = session.memories[index];
  if (!memory) return;
  destroyMedia();
  clearTimeout(session.advanceTimer);
  closeNote();
  session.index = index;
  renderDots();

  const token = session.slideToken;
  const stage = $("stage");
  stage.replaceChildren();

  if (memory.type === "photo") showPhoto(memory, stage, token);
  else if (memory.videoProvider === "youtube") showYouTube(memory, stage, token);
  else if (memory.videoProvider === "vimeo") showVimeo(memory, stage, token);
  else showVideoFile(memory, stage, token);

  const hint = $("hint");
  hint.hidden = true;
  if (memory.note) {
    void hint.offsetWidth; // restart the fade animation
    hint.hidden = false;
  }
}

function next() {
  if (session.memories.length === 0) return;
  // A single photo just stays up; re-showing it would only flicker.
  if (session.memories.length === 1 && session.memories[0].type === "photo") return;
  showSlide((session.index + 1) % session.memories.length);
}

function scheduleNext(seconds) {
  clearTimeout(session.advanceTimer);
  session.advanceTimer = setTimeout(next, seconds * 1000);
}

function renderDots() {
  const dots = $("dots");
  const count = session.memories.length;
  dots.replaceChildren();
  if (count < 2 || count > 15) return;
  for (let i = 0; i < count; i++) {
    const dot = document.createElement("span");
    if (i === session.index) dot.className = "active";
    dots.append(dot);
  }
}

// ---- Photo

function showPhoto(memory, stage, token) {
  const backdrop = new Image();
  backdrop.className = "backdrop fade-in";
  backdrop.alt = "";
  const photo = new Image();
  photo.className = "photo fade-in";
  photo.alt = memory.note || "";
  photo.style.setProperty("--photo-seconds", `${PHOTO_SECONDS}s`);
  photo.onload = () => token === session.slideToken && !session.noteOpen && scheduleNext(PHOTO_SECONDS);
  photo.onerror = () => token === session.slideToken && scheduleNext(2);
  backdrop.src = photo.src = memory.url;
  stage.append(backdrop, photo);

  session.media = {
    pause: () => clearTimeout(session.advanceTimer),
    resume: () => scheduleNext(PHOTO_SECONDS / 2),
    destroy: () => {},
  };
  preloadNext();
}

function preloadNext() {
  const upcoming = session.memories[(session.index + 1) % session.memories.length];
  if (upcoming?.type === "photo") new Image().src = upcoming.url;
}

// ---- Direct video file

function showVideoFile(memory, stage, token) {
  const video = document.createElement("video");
  video.src = memory.url;
  video.playsInline = true;
  video.className = "fade-in";
  video.onended = () => token === session.slideToken && next();
  video.onerror = () => token === session.slideToken && scheduleNext(2);
  stage.append(video);
  playWithFallback(() => video.play(), () => { video.muted = true; return video.play(); });

  session.media = {
    pause: () => video.pause(),
    resume: () => video.play().catch(() => {}),
    destroy: () => { video.pause(); video.removeAttribute("src"); video.load(); },
  };
}

// Browsers may block autoplay with sound until someone has touched the page.
// Try with sound first; if that's refused, play muted rather than not at all.
function playWithFallback(play, playMuted) {
  Promise.resolve()
    .then(play)
    .catch(() => playMuted())
    .catch((err) => console.warn("Video could not autoplay", err));
}

// ---- YouTube

let youTubeApi;
function loadYouTubeApi() {
  return (youTubeApi ||= new Promise((resolve, reject) => {
    if (window.YT?.Player) return resolve(window.YT);
    window.onYouTubeIframeAPIReady = () => resolve(window.YT);
    loadScript("https://www.youtube.com/iframe_api").catch(reject);
  }));
}

function showYouTube(memory, stage, token) {
  const holder = document.createElement("div");
  stage.append(holder);
  let player;

  session.media = {
    pause: () => player?.pauseVideo?.(),
    resume: () => player?.playVideo?.(),
    destroy: () => player?.destroy?.(),
  };

  loadYouTubeApi().then(
    (YT) => {
      if (token !== session.slideToken) return;
      player = new YT.Player(holder, {
        videoId: memory.videoId,
        width: "100%",
        height: "100%",
        playerVars: { autoplay: 1, controls: 0, rel: 0, playsinline: 1, iv_load_policy: 3, disablekb: 1, fs: 0 },
        events: {
          onReady: (e) => {
            e.target.playVideo();
            // If autoplay with sound was blocked, start muted instead.
            setTimeout(() => {
              if (token !== session.slideToken || session.noteOpen) return;
              if (e.target.getPlayerState() !== YT.PlayerState.PLAYING) {
                e.target.mute();
                e.target.playVideo();
              }
            }, 1500);
          },
          onStateChange: (e) => {
            if (token === session.slideToken && e.data === YT.PlayerState.ENDED) next();
          },
          onError: () => token === session.slideToken && scheduleNext(2),
        },
      });
    },
    () => token === session.slideToken && scheduleNext(2),
  );
}

// ---- Vimeo

let vimeoApi;
function loadVimeoApi() {
  return (vimeoApi ||= loadScript("https://player.vimeo.com/api/player.js").then(() => window.Vimeo));
}

function showVimeo(memory, stage, token) {
  const iframe = document.createElement("iframe");
  iframe.src = `https://player.vimeo.com/video/${encodeURIComponent(memory.videoId)}?autoplay=1&controls=0&dnt=1&title=0&byline=0&portrait=0`;
  iframe.allow = "autoplay; fullscreen";
  stage.append(iframe);
  let player;

  session.media = {
    pause: () => player?.pause().catch(() => {}),
    resume: () => player?.play().catch(() => {}),
    destroy: () => player?.destroy().catch(() => {}),
  };

  loadVimeoApi().then(
    (Vimeo) => {
      if (token !== session.slideToken) return;
      player = new Vimeo.Player(iframe);
      player.on("ended", () => token === session.slideToken && next());
      player.on("error", () => token === session.slideToken && scheduleNext(2));
      playWithFallback(() => player.play(), () => player.setMuted(true).then(() => player.play()));
    },
    () => token === session.slideToken && scheduleNext(2),
  );
}

function loadScript(src) {
  return new Promise((resolve, reject) => {
    const s = document.createElement("script");
    s.src = src;
    s.onload = resolve;
    s.onerror = reject;
    document.head.append(s);
  });
}

// ================================================================= Note

function openNote() {
  const memory = session.memories[session.index];
  if (!memory) return;
  $("note-date").textContent = TEXT.sharedOn(memory.createdAt);
  const text = $("note-text");
  text.textContent = memory.note || TEXT.noNote;
  text.classList.toggle("empty", !memory.note);
  $("note").hidden = false;
  $("show").classList.add("note-open");
  $("hint").hidden = true;
  session.noteOpen = true;
  session.media?.pause();
}

function closeNote() {
  if (!session.noteOpen) return;
  $("note").hidden = true;
  $("show").classList.remove("note-open");
  session.noteOpen = false;
  session.media?.resume();
}

$("tap-layer").addEventListener("click", () => {
  resetIdleTimer();
  session.noteOpen ? closeNote() : openNote();
});

// ================================================================= Scanning

function handleScan(raw) {
  const number = String(raw).match(/(?:^|\D)(\d{8})(?:\D|$)/)?.[1];
  if (!number) {
    endSession({ quiet: true });
    return showMessage(TEXT.unknown);
  }
  startSession(number);
}

// 2. USB readers in keyboard mode (and manual testing): digits then Enter.
let keyBuffer = "";
let lastKeyAt = 0;
document.addEventListener("keydown", (e) => {
  const now = Date.now();
  if (now - lastKeyAt > 3000) keyBuffer = "";
  lastKeyAt = now;
  if (e.key === "Enter") {
    if (keyBuffer) handleScan(keyBuffer);
    keyBuffer = "";
  } else if (e.key === "Escape") {
    endSession();
  } else if (e.key === "ArrowRight" || e.key === "ArrowLeft") {
    // For staff and testing: step through the memories.
    const count = session.memories.length;
    if (!count || $("show").hidden) return;
    resetIdleTimer();
    showSlide((session.index + (e.key === "ArrowRight" ? 1 : count - 1)) % count);
  } else if (e.key.length === 1) {
    keyBuffer = (keyBuffer + e.key).slice(-64);
  }
});

const nfcStatus = $("nfc-status");

function setStatus(text) {
  nfcStatus.textContent = text;
  nfcStatus.hidden = !text;
}

// 1. Arduino + RC522 over USB serial (Web Serial: desktop Chrome/Edge).
// The sketch sends one line per event: READY, MISSING, RESIDENT:12345678, UNKNOWN:<uid>.
const SERIAL_FILTERS = [
  { usbVendorId: 0x2341 }, // Arduino
  { usbVendorId: 0x2a03 }, // Arduino (arduino.org / Genuino)
  { usbVendorId: 0x1a86 }, // CH340 clones
  { usbVendorId: 0x10c4 }, // CP210x clones
];
const connectButton = $("connect-reader");
let serialPort = null;

function handleReaderLine(line) {
  if (line.startsWith("RESIDENT:")) {
    handleScan(line.slice("RESIDENT:".length));
  } else if (line.startsWith("UNKNOWN:")) {
    console.info("Tag without a resident number, UID", line.slice("UNKNOWN:".length));
    handleScan("");
  } else if (line.startsWith("READY")) {
    setStatus("");
  } else if (line.startsWith("MISSING")) {
    setStatus(TEXT.readerWiring);
  } else if (line) {
    console.debug("Scanner:", line);
  }
}

async function openSerial(port) {
  if (serialPort) return;
  try {
    await port.open({ baudRate: 115200 });
  } catch (err) {
    console.error(err);
    setStatus(TEXT.readerBusy);
    connectButton.hidden = false;
    return;
  }
  serialPort = port;
  connectButton.hidden = true;
  setStatus(TEXT.readerStarting); // the Uno restarts when the port opens; READY follows
  readSerialLines(port);
}

async function readSerialLines(port) {
  const decoder = new TextDecoderStream();
  const piped = port.readable.pipeTo(decoder.writable).catch(() => {});
  const reader = decoder.readable.getReader();
  let buffer = "";
  try {
    for (;;) {
      const { value, done } = await reader.read();
      if (done) break;
      buffer += value;
      let newline;
      while ((newline = buffer.indexOf("\n")) !== -1) {
        handleReaderLine(buffer.slice(0, newline).trim());
        buffer = buffer.slice(newline + 1);
      }
    }
  } catch (err) {
    console.warn("Scanner connection ended", err);
  } finally {
    reader.releaseLock();
    await piped;
    await port.close().catch(() => {});
    serialPort = null;
    setStatus(TEXT.readerLost);
    connectButton.hidden = false;
  }
}

if ("serial" in navigator) {
  // Reconnect to a scanner this browser was already allowed to use.
  navigator.serial.getPorts().then((ports) => {
    const port = ports.find((p) => SERIAL_FILTERS.some((f) => f.usbVendorId === p.getInfo().usbVendorId));
    if (port) openSerial(port);
    else connectButton.hidden = false;
  });
  // Scanner plugged (back) in.
  navigator.serial.addEventListener("connect", (e) => openSerial(e.target));

  connectButton.addEventListener("click", async () => {
    try {
      openSerial(await navigator.serial.requestPort({ filters: SERIAL_FILTERS }));
    } catch (err) {
      // Usually the picker was closed without choosing a port.
      console.warn("No scanner chosen", err);
    }
  });
}

// 3. Web NFC (Chrome on Android). Starting it needs one tap on the screen.
let nfcStarted = false;

if ("NDEFReader" in window) setStatus(TEXT.nfcEnable);

async function startWebNfc() {
  if (nfcStarted || !("NDEFReader" in window)) return;
  nfcStarted = true;
  try {
    const reader = new NDEFReader();
    await reader.scan();
    setStatus("");
    reader.addEventListener("reading", ({ message }) => {
      const texts = message.records
        .filter((r) => r.recordType === "text" || r.recordType === "url")
        .map((r) => new TextDecoder(r.encoding || "utf-8").decode(r.data));
      handleScan(texts.join(" "));
    });
    reader.addEventListener("readingerror", () => showMessage(TEXT.unknown));
  } catch (err) {
    console.error(err);
    nfcStarted = false;
    setStatus(TEXT.nfcFailed);
  }
}

// First touch: go full screen, start Web NFC, keep the display awake.
document.addEventListener(
  "pointerdown",
  (e) => {
    // Going full screen uses up the click, and the scanner picker needs it.
    if (e.target.closest?.("#connect-reader")) return;
    document.documentElement.requestFullscreen?.().catch(() => {});
    startWebNfc();
    keepAwake();
  },
  { capture: true },
);

// Keep the display from sleeping (re-requested when the tab becomes visible).
async function keepAwake() {
  try {
    await navigator.wakeLock?.request("screen");
  } catch {}
}
document.addEventListener("visibilitychange", () => document.visibilityState === "visible" && keepAwake());
keepAwake();

// 4. Testing: screen.html?resident=12345678
showView("idle");
if (params.get("resident")) handleScan(params.get("resident"));
