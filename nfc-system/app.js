import {
  isDemoMode,
  isValidResidentNumber,
  addPhotoMemory,
  addVideoMemory,
  watchMemories,
} from "./db.js";

const $ = (id) => document.getElementById(id);

let residentNumber = null;
let stopWatching = () => {};
let selectedFile = null;

$("demo-banner").hidden = !isDemoMode;

// ---------------------------------------------------------- Step 1: resident

const residentInput = $("resident-number");

residentInput.addEventListener("input", () => {
  residentInput.value = residentInput.value.replace(/\D/g, "").slice(0, 8);
  $("resident-error").textContent = "";
});

$("resident-form").addEventListener("submit", (e) => {
  e.preventDefault();
  const value = residentInput.value.trim();
  if (!isValidResidentNumber(value)) {
    $("resident-error").textContent = "Please enter all 8 digits of the resident number.";
    residentInput.focus();
    return;
  }
  setResident(value);
});

$("resident-change").addEventListener("click", () => setResident(null));

function setResident(value) {
  residentNumber = value;
  stopWatching();
  const chosen = value !== null;
  $("resident-form").hidden = chosen;
  $("resident-current").hidden = !chosen;
  $("step-memory").hidden = !chosen;
  $("step-list").hidden = !chosen;
  if (!chosen) {
    residentInput.focus();
    return;
  }
  $("resident-display").textContent = value;
  stopWatching = watchMemories(value, renderList, (err) => {
    console.error(err);
    $("list-empty").textContent = "Couldn't load shared memories.";
  });
}

// ---------------------------------------------------------- Step 2: memory

const memoryForm = $("memory-form");
const currentType = () => memoryForm.elements.type.value;

memoryForm.addEventListener("change", (e) => {
  if (e.target.name !== "type") return;
  $("photo-fields").hidden = currentType() !== "photo";
  $("video-fields").hidden = currentType() !== "video";
  clearMessages();
});

$("photo-input").addEventListener("change", (e) => selectFile(e.target.files[0]));

const dropzone = $("dropzone");
["dragenter", "dragover"].forEach((t) =>
  dropzone.addEventListener(t, (e) => {
    e.preventDefault();
    dropzone.classList.add("dragging");
  }),
);
["dragleave", "drop"].forEach((t) =>
  dropzone.addEventListener(t, () => dropzone.classList.remove("dragging")),
);
dropzone.addEventListener("drop", (e) => {
  e.preventDefault();
  selectFile(e.dataTransfer.files[0]);
});

function selectFile(file) {
  clearMessages();
  const preview = $("photo-preview");
  if (preview.src) URL.revokeObjectURL(preview.src);
  if (!file) return;
  if (!file.type.startsWith("image/")) {
    $("memory-error").textContent = "That file isn't an image.";
    return;
  }
  selectedFile = file;
  preview.src = URL.createObjectURL(file);
  preview.hidden = false;
  $("dropzone-text").textContent = `${file.name} — click to choose another`;
}

$("note-input").addEventListener("input", (e) => {
  $("note-count").textContent = e.target.value.length;
});

memoryForm.addEventListener("submit", async (e) => {
  e.preventDefault();
  clearMessages();
  const note = $("note-input").value;
  const button = $("submit-button");

  if (currentType() === "photo" && !selectedFile) {
    $("memory-error").textContent = "Please choose a photo first.";
    return;
  }
  if (currentType() === "video" && !$("video-input").value.trim()) {
    $("memory-error").textContent = "Please paste a link to the video.";
    return;
  }

  button.disabled = true;
  button.textContent = "Sharing…";
  try {
    if (currentType() === "photo") {
      $("progress").hidden = false;
      await addPhotoMemory(residentNumber, selectedFile, note, (p) => {
        $("progress-bar").style.width = `${Math.round(p * 100)}%`;
      });
    } else {
      await addVideoMemory(residentNumber, $("video-input").value, note);
    }
    resetMemoryForm();
    $("memory-success").hidden = false;
  } catch (err) {
    console.error(err);
    $("memory-error").textContent = friendlyError(err);
  } finally {
    button.disabled = false;
    button.textContent = "Share memory";
    $("progress").hidden = true;
    $("progress-bar").style.width = "0";
  }
});

function resetMemoryForm() {
  selectedFile = null;
  $("photo-input").value = "";
  const preview = $("photo-preview");
  if (preview.src) URL.revokeObjectURL(preview.src);
  preview.removeAttribute("src");
  preview.hidden = true;
  $("dropzone-text").textContent = "Choose a photo or drag it here";
  $("video-input").value = "";
  $("note-input").value = "";
  $("note-count").textContent = "0";
}

function clearMessages() {
  $("memory-error").textContent = "";
  $("memory-success").hidden = true;
}

function friendlyError(err) {
  if (err?.code === "storage/unauthorized" || err?.code === "permission-denied") {
    return "The upload was refused. The photo may be too large (max 10 MB).";
  }
  if (err?.name === "QuotaExceededError") {
    return "Demo storage in this browser is full. Set up Firebase to store more.";
  }
  return err?.message || "Something went wrong. Please try again.";
}

// ---------------------------------------------------------- Shared list

function renderList(memories) {
  const list = $("memory-list");
  list.replaceChildren();
  $("list-empty").hidden = memories.length > 0;

  for (const m of memories) {
    const li = document.createElement("li");
    const thumb = document.createElement("div");
    thumb.className = "thumb";

    if (m.type === "photo") {
      const img = document.createElement("img");
      img.src = m.url;
      img.alt = m.note || "Shared photo";
      img.loading = "lazy";
      thumb.append(img);
    } else if (m.videoProvider === "youtube") {
      const img = document.createElement("img");
      img.src = `https://img.youtube.com/vi/${encodeURIComponent(m.videoId)}/hqdefault.jpg`;
      img.alt = m.note || "Shared video";
      img.loading = "lazy";
      thumb.append(img, playBadge());
    } else {
      thumb.classList.add("video-placeholder");
      thumb.append(playBadge());
    }

    const meta = document.createElement("div");
    meta.className = "meta";
    const note = document.createElement("p");
    note.textContent = m.note || "No note";
    if (!m.note) note.className = "muted";
    const date = document.createElement("time");
    date.dateTime = m.createdAt.toISOString();
    date.textContent = m.createdAt.toLocaleDateString(undefined, {
      day: "numeric",
      month: "short",
      year: "numeric",
    });
    meta.append(note, date);

    li.append(thumb, meta);
    list.append(li);
  }
}

function playBadge() {
  const span = document.createElement("span");
  span.className = "play";
  span.setAttribute("aria-hidden", "true");
  span.textContent = "▶";
  return span;
}
