// Data layer. Everything that talks to the database lives here, so the
// upload website and the NFC screens share one API — and swapping Firebase
// for another backend later only means rewriting this file.
//
// Data model
//   Firestore: residents/{residentNumber}/memories/{memoryId}
//     type:          "photo" | "video"
//     url:           photo download URL, or the video link as entered
//     storagePath:   (photo only) path of the file in Cloud Storage
//     videoProvider: (video only) "youtube" | "vimeo" | "file"
//     videoId:       (youtube/vimeo only) id used to build an embed
//     note:          string, may be empty
//     createdAt:     server timestamp
//   Storage: residents/{residentNumber}/{timestamp}-{random}.jpg

import { firebaseConfig } from "./firebase-config.js";

const SDK = "https://www.gstatic.com/firebasejs/11.0.2";

export const RESIDENT_NUMBER_PATTERN = /^\d{8}$/;
export const MAX_NOTE_LENGTH = 1000;

export const isDemoMode = firebaseConfig.apiKey.startsWith("YOUR_");

export function isValidResidentNumber(value) {
  return RESIDENT_NUMBER_PATTERN.test(value);
}

// Recognise YouTube, Vimeo and direct video-file links.
// Returns { provider, videoId? } or null when the link isn't a playable video.
export function parseVideoLink(raw) {
  let url;
  try {
    url = new URL(raw.trim());
  } catch {
    return null;
  }
  if (url.protocol !== "https:") return null; // screens can't play http:// on an https site
  const host = url.hostname.replace(/^www\.|^m\./, "");

  if (host === "youtu.be") {
    const id = url.pathname.slice(1).split("/")[0];
    return id ? { provider: "youtube", videoId: id } : null;
  }
  if (host === "youtube.com" || host === "youtube-nocookie.com") {
    const id =
      url.searchParams.get("v") ||
      url.pathname.match(/^\/(?:shorts|embed|live)\/([\w-]+)/)?.[1];
    return id ? { provider: "youtube", videoId: id } : null;
  }
  if (host === "vimeo.com" || host === "player.vimeo.com") {
    const id = url.pathname.match(/(\d+)/)?.[1];
    return id ? { provider: "vimeo", videoId: id } : null;
  }
  if (/\.(mp4|webm|mov|m4v)$/i.test(url.pathname)) {
    return { provider: "file" };
  }
  return null;
}

// Shrink photos before upload: screens don't need 12 MP originals, and it keeps
// storage and bandwidth low. Falls back to the original file if the browser
// can't decode it (e.g. HEIC in Chrome).
async function resizeImage(file, maxSize = 1920, quality = 0.85) {
  try {
    const bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
    const scale = Math.min(1, maxSize / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(bitmap.width * scale);
    canvas.height = Math.round(bitmap.height * scale);
    canvas.getContext("2d").drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    bitmap.close();
    const blob = await new Promise((res) => canvas.toBlob(res, "image/jpeg", quality));
    return blob ?? file;
  } catch {
    return file;
  }
}

function fileName() {
  return `${Date.now()}-${Math.random().toString(36).slice(2, 8)}.jpg`;
}

// ---------------------------------------------------------------- Firebase

let firebase; // lazily loaded SDK + instances

async function getFirebase() {
  if (firebase) return firebase;
  const [{ initializeApp }, fs, st] = await Promise.all([
    import(`${SDK}/firebase-app.js`),
    import(`${SDK}/firebase-firestore.js`),
    import(`${SDK}/firebase-storage.js`),
  ]);
  const app = initializeApp(firebaseConfig);
  firebase = { fs, st, db: fs.getFirestore(app), storage: st.getStorage(app) };
  return firebase;
}

function memoriesRef(fb, residentNumber) {
  return fb.fs.collection(fb.db, "residents", residentNumber, "memories");
}

const firebaseBackend = {
  async addPhoto(residentNumber, file, note, onProgress) {
    const fb = await getFirebase();
    const blob = await resizeImage(file);
    const storagePath = `residents/${residentNumber}/${fileName()}`;
    const ref = fb.st.ref(fb.storage, storagePath);
    const task = fb.st.uploadBytesResumable(ref, blob, {
      contentType: blob.type || file.type,
    });
    await new Promise((resolve, reject) => {
      task.on(
        "state_changed",
        (s) => onProgress?.(s.bytesTransferred / s.totalBytes),
        reject,
        resolve,
      );
    });
    const url = await fb.st.getDownloadURL(ref);
    await fb.fs.addDoc(memoriesRef(fb, residentNumber), {
      type: "photo",
      url,
      storagePath,
      note,
      createdAt: fb.fs.serverTimestamp(),
    });
  },

  async addVideo(residentNumber, link, parsed, note) {
    const fb = await getFirebase();
    await fb.fs.addDoc(memoriesRef(fb, residentNumber), {
      type: "video",
      url: link,
      videoProvider: parsed.provider,
      ...(parsed.videoId ? { videoId: parsed.videoId } : {}),
      note,
      createdAt: fb.fs.serverTimestamp(),
    });
  },

  // Calls `callback(memories)` now and on every change. Returns an unsubscribe
  // function. The NFC screens use this so new uploads appear without reloading.
  watch(residentNumber, callback, onError) {
    let unsubscribe = () => {};
    let cancelled = false;
    getFirebase().then((fb) => {
      if (cancelled) return;
      const q = fb.fs.query(memoriesRef(fb, residentNumber), fb.fs.orderBy("createdAt", "desc"));
      unsubscribe = fb.fs.onSnapshot(
        q,
        (snap) =>
          callback(
            snap.docs.map((d) => {
              const data = d.data();
              return { id: d.id, ...data, createdAt: data.createdAt?.toDate() ?? new Date() };
            }),
          ),
        onError,
      );
    }, onError);
    return () => {
      cancelled = true;
      unsubscribe();
    };
  },
};

// ---------------------------------------------------------------- Demo mode
// Same API, backed by localStorage, so the flow can be tried before Firebase
// is set up. Photos are stored as small data URLs.

const DEMO_KEY = "vitalis-demo-memories";
const demoListeners = new Set();

function demoLoad() {
  return JSON.parse(localStorage.getItem(DEMO_KEY) || "{}");
}

function demoSave(all) {
  localStorage.setItem(DEMO_KEY, JSON.stringify(all));
  demoListeners.forEach((fn) => fn());
}

function demoAdd(residentNumber, memory) {
  const all = demoLoad();
  (all[residentNumber] ||= []).unshift({
    id: crypto.randomUUID(),
    ...memory,
    createdAt: new Date().toISOString(),
  });
  demoSave(all);
}

const demoBackend = {
  async addPhoto(residentNumber, file, note, onProgress) {
    const blob = await resizeImage(file, 1024, 0.7);
    const url = await new Promise((res, rej) => {
      const reader = new FileReader();
      reader.onload = () => res(reader.result);
      reader.onerror = rej;
      reader.readAsDataURL(blob);
    });
    onProgress?.(1);
    demoAdd(residentNumber, { type: "photo", url, note });
  },

  async addVideo(residentNumber, link, parsed, note) {
    demoAdd(residentNumber, {
      type: "video",
      url: link,
      videoProvider: parsed.provider,
      ...(parsed.videoId ? { videoId: parsed.videoId } : {}),
      note,
    });
  },

  watch(residentNumber, callback) {
    const emit = () =>
      callback(
        (demoLoad()[residentNumber] || []).map((m) => ({ ...m, createdAt: new Date(m.createdAt) })),
      );
    const onStorage = (e) => e.key === DEMO_KEY && emit();
    demoListeners.add(emit);
    window.addEventListener("storage", onStorage); // other tabs, e.g. a screen
    emit();
    return () => {
      demoListeners.delete(emit);
      window.removeEventListener("storage", onStorage);
    };
  },
};

// ---------------------------------------------------------------- Public API

const backend = isDemoMode ? demoBackend : firebaseBackend;

function cleanNote(note) {
  return (note || "").trim().slice(0, MAX_NOTE_LENGTH);
}

function assertResident(residentNumber) {
  if (!isValidResidentNumber(residentNumber)) {
    throw new Error("Resident number must be exactly 8 digits.");
  }
}

export async function addPhotoMemory(residentNumber, file, note, onProgress) {
  assertResident(residentNumber);
  if (!file?.type.startsWith("image/")) throw new Error("Please choose an image file.");
  await backend.addPhoto(residentNumber, file, cleanNote(note), onProgress);
}

export async function addVideoMemory(residentNumber, link, note) {
  assertResident(residentNumber);
  const parsed = parseVideoLink(link);
  if (!parsed) {
    throw new Error("Use a YouTube or Vimeo link, or a direct link to a video file (.mp4, .webm).");
  }
  await backend.addVideo(residentNumber, link.trim(), parsed, cleanNote(note));
}

export function watchMemories(residentNumber, callback, onError) {
  assertResident(residentNumber);
  return backend.watch(residentNumber, callback, onError);
}
