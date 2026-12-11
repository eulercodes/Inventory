function isEmbeddedImage(u) {
  return typeof u === "string" && /^data:image\//i.test(u);
}

function embeddedImageStats() {
  const seen = new Set();
  let bytes = 0;
  state.items.forEach(it => (it.images || []).forEach(u => {
    if (isEmbeddedImage(u) && !seen.has(u)) {
      seen.add(u);
      bytes += u.length;
    }
  }));
  return { count: seen.size, bytes: bytes };
}

function dataUrlToBlob(u) {
  const comma = u.indexOf(",");
  const meta = u.slice(5, comma);
  const mime = meta.split(";")[0] || "image/jpeg";
  const payload = u.slice(comma + 1);
  let bytes;
  if (/;base64/i.test(meta)) {
    const bin = atob(payload);
    bytes = new Uint8Array(bin.length);
    for (let k = 0; k < bin.length; k++) bytes[k] = bin.charCodeAt(k);
  } else {
    bytes = new TextEncoder().encode(decodeURIComponent(payload));
  }
  return { blob: new Blob([bytes], { type: mime }), mime: mime };
}

function imageExt(mime) {
  const m = String(mime).toLowerCase();
  if (m === "image/jpeg" || m === "image/jpg") return "jpg";
  if (m === "image/svg+xml") return "svg";
  const sub = m.split("/")[1] || "img";
  return sub.replace(/[^a-z0-9]/g, "") || "img";
}

function hashString(s) {
  let h1 = 5381, h2 = 52711;
  for (let k = 0; k < s.length; k++) {
    const c = s.charCodeAt(k);
    h1 = ((h1 * 33) ^ c) >>> 0;
    h2 = ((h2 * 33) ^ c) >>> 0;
  }
  return h1.toString(16).padStart(8, "0") + h2.toString(16).padStart(8, "0");
}

function canLoadImage(path) {
  return new Promise(resolve => {
    const im = new Image();
    const t = setTimeout(() => resolve(false), 4000);
    im.onload = () => { clearTimeout(t); resolve(true); };
    im.onerror = () => { clearTimeout(t); resolve(false); };
    im.src = path;
  });
}

async function removeCreatedFiles(dir, names) {
  if (!dir) return;
  for (const n of names) {
    try { await dir.removeEntry(n); } catch (e) {
      reportError("images-cleanup", e, "Some copied image files could not be removed. Check the images folder.");
    }
  }
}

async function moveImagesToFolder() {
  if (needsList()) return;
  if (!CAN_PICK_DIR) {
    showToast(BROWSER.name + " can't write to folders. Use a Chromium browser such as Chrome or Edge for this.", "info");
    return;
  }
  const stats = embeddedImageStats();
  if (!stats.count) { showToast("There are no embedded images to move.", "info"); return; }
  const mb = (stats.bytes / 1048576).toFixed(1);
  const ok = await showConfirm(
    "Move " + stats.count + (stats.count === 1 ? " embedded image" : " embedded images") + " (about " + mb +
    " MB) out of the JSON into separate files? Pick the folder that contains this page. An images folder is created inside it and the list keeps only short paths.",
    { okText: "Choose folder", cancelText: "Not now" });
  if (!ok) return;
  let root;
  try {
    root = await window.showDirectoryPicker({ id: "gear-images", mode: "readwrite" });
  } catch (e) {
    if (e.name !== "AbortError") showToast("Could not open that folder: " + e.message, "error");
    return;
  }
  const map = new Map();
  const created = [];
  let dir = null;
  try {
    dir = await root.getDirectoryHandle("images", { create: true });
    for (const it of state.items) {
      for (const u of (it.images || [])) {
        if (!isEmbeddedImage(u) || map.has(u)) continue;
        const conv = dataUrlToBlob(u);
        const name = asciiSlug(it.nameEn) + "-" + hashString(u) + "." + imageExt(conv.mime);
        let existed = true;
        try { await dir.getFileHandle(name); } catch (e) { existed = false; }
        const fh = await dir.getFileHandle(name, { create: true });
        const w = await fh.createWritable();
        await w.write(conv.blob);
        await w.close();
        if (!existed) created.push(name);
        map.set(u, "./images/" + name);
      }
    }
  } catch (e) {
    await removeCreatedFiles(dir, created);
    showToast("Could not write the images: " + e.message, "error");
    return;
  }
  const first = map.values().next().value;
  if (first && !(await canLoadImage(first))) {
    const keep = await showConfirm(
      "The images were saved, but this page can't load them from that folder. Choose the folder that contains this page and try again. Move them anyway?",
      { okText: "Move anyway", cancelText: "Keep embedded", locked: true });
    if (!keep) {
      await removeCreatedFiles(dir, created);
      return;
    }
  }
  const before = new Map();
  state.items.forEach(it => {
    if ((it.images || []).some(u => map.has(u))) {
      before.set(it.id, it.images.slice());
      it.images = it.images.map(u => map.get(u) || u);
    }
  });
  cardCache.clear();
  persist();
  render();
  showUndoAction(
    "Moved " + map.size + (map.size === 1 ? " image" : " images") + " into the images folder.",
    () => {
      state.items.forEach(it => {
        if (before.has(it.id)) it.images = before.get(it.id).slice();
      });
      cardCache.clear();
      persist();
      render();
    },
    "Images embedded again.", 12000);
}

function maybeOfferImageMove() {
  if (imageOfferShown || phase !== "ready" || !CAN_PICK_DIR) return;
  const stats = embeddedImageStats();
  if (stats.bytes < 1500000) return;
  imageOfferShown = true;
  buildActionToast(
    "Photos make up about " + (stats.bytes / 1048576).toFixed(1) + " MB of your list. Move them out into an images folder?",
    "Move", moveImagesToFolder, 12000);
}

document.getElementById("images-out-btn").addEventListener("click", moveImagesToFolder);
