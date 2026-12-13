const AUTOSAVE_PREFIX = "gearTracker.autosave.v2:";
const AUTOSAVE_INDEX = "gearTracker.autosave.index.v2";
const LEGACY_AUTOSAVE_KEY = "gearTracker.autosave.v1";
const AUTOSAVE_DELAY = 400;

let activeAutosaveKey = "";
let autosaveWarned = false;
let persistTimer = null;
let persistPending = false;
let rev = 0;
let lastSave = null;
let writeFailed = false;
let lastKnownModified = 0;
let diskPrompt = null;
let diskCheckAt = 0;
let imageOfferShown = false;

function slugKey(s) {
  return String(s == null ? "" : s).toLowerCase().trim().replace(/[^\p{L}\p{N}]+/gu, "-").replace(/^-+|-+$/g, "").slice(0, 60);
}

function asciiSlug(s) {
  return String(s == null ? "" : s).normalize("NFKD").replace(/[^A-Za-z0-9]+/g, "-").replace(/^-+|-+$/g, "").toLowerCase().slice(0, 40) || "item";
}

function autosaveKeyFor(title, file) {
  const t = slugKey(title) || "untitled";
  const f = slugKey(file);
  return AUTOSAVE_PREFIX + t + (f ? "@" + f : "");
}

function currentAutosaveKey() {
  return autosaveKeyFor(state.meta && state.meta.title, fileHandle ? fileHandle.name : "");
}

function readAutosaveIndex() {
  try {
    const raw = localStorage.getItem(AUTOSAVE_INDEX);
    const arr = raw ? JSON.parse(raw) : [];
    return Array.isArray(arr) ? arr.filter(e => e && typeof e.key === "string") : [];
  } catch (e) {
    reportError("autosave-index-read", e);
    return [];
  }
}

function writeAutosaveIndex(list) {
  try {
    if (list.length) localStorage.setItem(AUTOSAVE_INDEX, JSON.stringify(list));
    else localStorage.removeItem(AUTOSAVE_INDEX);
  } catch (e) {
    reportError("autosave-index", e);
  }
}

function saveAutosave() {
  const key = currentAutosaveKey();
  const title = (state.meta && state.meta.title) || "";
  try {
    const now = Date.now();
    localStorage.setItem(key, JSON.stringify({ savedAt: now, data: serializeForFile() }));
    if (activeAutosaveKey && activeAutosaveKey !== key) {
      try { localStorage.removeItem(activeAutosaveKey); } catch (e) { reportError("autosave-old-key", e); }
    }
    const list = readAutosaveIndex().filter(e => e.key !== key && e.key !== activeAutosaveKey);
    list.push({ key: key, t: slugKey(title), title: title, savedAt: now });
    writeAutosaveIndex(list);
    activeAutosaveKey = key;
    autosaveWarned = false;
    if (!fileHandle) markSaved("browser", now);
    return true;
  } catch (e) {
    if (!autosaveWarned) {
      autosaveWarned = true;
      showToast("Browser autosave failed (storage full or blocked, often because of images). Move the images to a folder from the quick menu, link the file, or use Save changes so nothing is lost.", "error");
    }
    return false;
  }
}

function clearAutosave(extraKey) {
  const keys = new Set([activeAutosaveKey, currentAutosaveKey(), extraKey].filter(Boolean));
  keys.forEach(k => { try { localStorage.removeItem(k); } catch (e) { reportError("autosave-clear", e); } });
  writeAutosaveIndex(readAutosaveIndex().filter(e => !keys.has(e.key)));
  activeAutosaveKey = "";
}

function readAutosaveEntry(entry) {
  let raw;
  try { raw = localStorage.getItem(entry.key); } catch (e) {
    reportError("autosave-read", e, "Could not read the browser autosave, so an unsaved copy may exist that was not offered.");
    return null;
  }
  if (!raw) return null;
  try {
    const wrap = JSON.parse(raw);
    if (!wrap || typeof wrap !== "object") return null;
    return { key: entry.key, parsed: parseLibrary(wrap.data), savedAt: Number(wrap.savedAt) || 0 };
  } catch (e) {
    reportError("autosave-parse", e, "A browser autosave was found but is damaged and was ignored.");
    return null;
  }
}

function findAutosave(title, matchAny) {
  const t = slugKey(title);
  const list = readAutosaveIndex()
    .filter(e => matchAny || e.t === t)
    .sort((a, b) => (b.savedAt || 0) - (a.savedAt || 0));
  for (const e of list) {
    const found = readAutosaveEntry(e);
    if (found) return found;
  }
  const legacy = readAutosaveEntry({ key: LEGACY_AUTOSAVE_KEY });
  if (legacy) {
    const lt = slugKey(legacy.parsed.meta && legacy.parsed.meta.title);
    if (matchAny || !lt || lt === t) return legacy;
  }
  return null;
}

const HANDLE_DB_NAME = "gearTracker.handles";
const HANDLE_STORE = "handles";
const HANDLE_KEY = "linkedFile";

function openHandleDB() {
  return new Promise((resolve, reject) => {
    if (!("indexedDB" in window)) { reject(new Error("no indexedDB")); return; }
    const req = indexedDB.open(HANDLE_DB_NAME, 1);
    req.onupgradeneeded = () => { req.result.createObjectStore(HANDLE_STORE); };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function idbSetHandle(handle) {
  try {
    const db = await openHandleDB();
    await new Promise((resolve, reject) => {
      const tx = db.transaction(HANDLE_STORE, "readwrite");
      tx.objectStore(HANDLE_STORE).put(handle, HANDLE_KEY);
      tx.oncomplete = resolve;
      tx.onerror = () => reject(tx.error);
    });
  } catch (e) {
    reportError("handle-store", e, "Could not remember the linked file for next time. You will need to link it again after a reload.");
  }
}

async function idbGetHandle() {
  try {
    const db = await openHandleDB();
    return await new Promise((resolve, reject) => {
      const tx = db.transaction(HANDLE_STORE, "readonly");
      const req = tx.objectStore(HANDLE_STORE).get(HANDLE_KEY);
      req.onsuccess = () => resolve(req.result || null);
      req.onerror = () => reject(req.error);
    });
  } catch (e) {
    reportError("handle-read", e);
    return null;
  }
}

async function tryRestoreLinkedFile() {
  let handle;
  try { handle = await idbGetHandle(); } catch (e) {
    reportError("handle-restore", e);
    return null;
  }
  if (!handle) return null;
  try {
    const perm = await handle.queryPermission({ mode: "readwrite" });
    if (perm !== "granted") return { handle: handle, granted: false };
    const parsed = parseLibraryText(await (await handle.getFile()).text());
    return { handle: handle, granted: true, parsed: parsed };
  } catch (e) {
    reportError("handle-restore-read", e, "The last linked file could not be reopened: " + e.message);
    return null;
  }
}

async function confirmKeepMine(handle) {
  if (phase === "ready" && dirty && state.items.length) {
    return showConfirm(
      "You have unsaved changes. Save them into " + handle.name + ", or replace them with what's in that file?",
      { okText: "Save my changes", cancelText: "Use the file", locked: true });
  }
  return false;
}

async function commitLink(handle, parsed, keepMine, message) {
  muteSyncToast = true;
  try {
    fileHandle = handle;
    pendingHandle = null;
    idbSetHandle(handle);
    await stampDisk();
    if (keepMine) {
      dirty = true;
      render();
      const ok = await writeToLinkedFile();
      if (ok) { dirty = false; clearAutosave(); }
      updateSyncBadge();
    } else {
      clearAutosave();
      applyParsed(parsed, message);
    }
  } finally {
    muteSyncToast = false;
  }
  showToast("Linked " + handle.name + "; changes now save automatically.", "success");
}

async function reconnectPendingHandle() {
  if (!pendingHandle) return;
  const handle = pendingHandle;
  let granted = false;
  try {
    granted = (await handle.queryPermission({ mode: "readwrite" })) === "granted" ||
              (await handle.requestPermission({ mode: "readwrite" })) === "granted";
  } catch (e) { granted = false; }
  if (!granted) {
    pendingHandle = null;
    updateSyncBadge();
    showToast("Permission to " + handle.name + " wasn't granted; use Link " + JSON_FILENAME + " to pick it again.", "error");
    return;
  }
  let parsed;
  try {
    parsed = parseLibraryText(await (await handle.getFile()).text());
  } catch (e) {
    showToast("Could not read " + handle.name + ": " + e.message, "error");
    return;
  }
  const keepMine = await confirmKeepMine(handle);
  await commitLink(handle, parsed, keepMine, "Reconnected to " + handle.name);
  closeSetup();
}

async function tryFetchJSON() {
  if (location.protocol === "file:") return { ok: false, reason: "file", detail: "opened from disk" };
  try {
    const res = await fetch(JSON_PATH, { cache: "no-store" });
    if (!res.ok) return { ok: false, reason: "missing", detail: "HTTP " + res.status };
    try {
      return { ok: true, parsed: parseLibraryText(await res.text()) };
    } catch (e) {
      return { ok: false, reason: "invalid", detail: e.message };
    }
  } catch (e) {
    return { ok: false, reason: location.protocol === "file:" ? "file" : "blocked", detail: e.message };
  }
}

function applyParsed(parsed, note) {
  cancelPersist();
  lastSave = null;
  writeFailed = false;
  const inherited = state.meta || defaultMeta();
  if (parsed.meta) {
    if (!parsed.meta.title) parsed.meta.title = inherited.title || "";
    if (!parsed.meta.currency) parsed.meta.currency = inherited.currency || "";
    if (!parsed.meta.emoji) parsed.meta.emoji = inherited.emoji || "";
    if (!parsed.meta.theme) parsed.meta.theme = inherited.theme || "";
    if (!parsed.meta.mode) parsed.meta.mode = inherited.mode || "";
  }
  view = parsed.view || defaultView();
  state = {
    items: parsed.items,
    sections: parsed.sections,
    meta: parsed.meta || defaultMeta(),
    extra: parsed.extra || {},
    paymentMethods: parsed.paymentMethods || []
  };
  workspaces = parsed.workspaces && parsed.workspaces.length ? parsed.workspaces : [blankWorkspace("Main", "")];
  activeWorkspaceId = parsed.activeId || workspaces[0].id;
  initialWorkspaceId = activeWorkspaceId;
  overviewMode = false;
  phase = "ready";
  dirty = false;
  cleanNote = note || "";
  histReset();
  cardCache.clear();
  metricCache.clear();
  applyBranding();
  render();
  if (location.hash && !parsed.fromHistory) applyHashRoute();
  updateSyncBadge();

  if (parsed.skipped) {
    showToast(parsed.skipped + (parsed.skipped === 1 ? " entry in the file" : " entries in the file") +
      " could not be read and " + (parsed.skipped === 1 ? "was" : "were") +
      " left out. Saving from here would drop " + (parsed.skipped === 1 ? "it" : "them") +
      ", so nothing was written back automatically.", "error");
  } else if (parsed.migration) {
    persist();
    openMigrationNotice(parsed.migration);
  }
  if (state.meta.title) closeSetup();
  else openSetup("name", { fresh: false });
}

function appTitle() { return state.meta.title || DEFAULT_TITLE; }
function appEmoji() { return state.meta.emoji || ""; }
function appTheme() { return state.meta.theme || DEFAULT_THEME; }
function applyColorTheme(key) {
  document.documentElement.dataset.theme = THEME_KEYS.includes(key) ? key : DEFAULT_THEME;
}
function currency()  { return state.meta.currency || DEFAULT_CURRENCY; }
function appMode()   { return state.meta.mode === "dark" ? "dark" : "light"; }

function setFaviconEmoji(emoji) {
  const old = document.getElementById("favicon");
  const link = document.createElement("link");
  link.rel = "icon";
  link.id = "favicon";
  link.href = "data:,";
  if (emoji) {
    try {
      const c = document.createElement("canvas");
      c.width = 64; c.height = 64;
      const ctx = c.getContext("2d");
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.font = "50px 'Apple Color Emoji','Segoe UI Emoji','Noto Color Emoji',sans-serif";
      ctx.fillText(emoji, 32, 35);
      link.type = "image/png";
      link.href = c.toDataURL("image/png");
    } catch (err) {
      const svg = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">' +
        '<text x="50" y="50" font-size="80" text-anchor="middle" dominant-baseline="central">' +
        escapeHtml(emoji) + '</text></svg>';
      link.type = "image/svg+xml";
      link.href = "data:image/svg+xml," + encodeURIComponent(svg);
    }
  }
  if (old) old.replaceWith(link); else document.head.appendChild(link);
}

function applyBranding() {
  const editBtn = document.getElementById("title-edit-btn");
  if (editBtn) editBtn.hidden = phase !== "ready";
  const t = appTitle();
  document.title = t;
  const titleEl = document.getElementById("app-title");
  if (titleEl) titleEl.textContent = t;
  const mark = document.getElementById("logo-mark");
  if (mark) mark.textContent = state.meta.emoji || (t.trim()[0] || "I");
  setFaviconEmoji(state.meta.emoji);
  applyColorTheme(appTheme());
  applyMode(appMode());
  document.querySelectorAll(".cur-label, .price-unit").forEach(el => { el.textContent = currency(); });
}

async function readLinkedFile() {
  const file = await fileHandle.getFile();
  return parseLibraryText(await file.text());
}

let activeWrite = null;
let queuedWrite = null;

function writeToLinkedFile() {
  if (!activeWrite) {
    activeWrite = doWriteLinkedFile().finally(() => { activeWrite = null; });
    return activeWrite;
  }
  if (!queuedWrite) {
    queuedWrite = activeWrite.then(() => {
      queuedWrite = null;
      return writeToLinkedFile();
    });
  }
  return queuedWrite;
}

async function stampDisk() {
  if (!fileHandle) return;
  try { lastKnownModified = (await fileHandle.getFile()).lastModified; } catch (e) {
    lastKnownModified = 0;
    reportError("disk-stamp", e, "Could not read the file's modified time, so outside changes to it will not be detected.");
  }
}

function waitForConfirmFree() {
  const bg = document.getElementById("confirm-bg");
  return new Promise(resolve => {
    (function poll() {
      if (!bg.classList.contains("show")) resolve();
      else setTimeout(poll, 250);
    })();
  });
}

function resolveDiskChange() {
  if (diskPrompt) return diskPrompt;
  const handle = fileHandle;
  diskPrompt = (async () => {
    await waitForConfirmFree();
    const wasDirty = dirty;
    const name = handle.name;
    const choice = await showConfirm(
      wasDirty
        ? name + " was changed outside this page and you have unsaved edits. Overwrite the file with your version, or load the file and discard your edits?"
        : name + " was changed outside this page. Load the new version, or keep what is on screen?",
      { okText: wasDirty ? "Overwrite file" : "Load new version", cancelText: wasDirty ? "Load file" : "Keep mine", locked: true });
    const useDisk = wasDirty ? !choice : choice;
    if (!useDisk) {
      await stampDisk();
      return "mine";
    }
    try {
      const parsed = await readLinkedFile();
      applyParsed(parsed, "Reloaded " + name + " after it changed on disk");
      await stampDisk();
      clearAutosave();
      showToast("Loaded the latest " + name + ".", "info");
      return "disk";
    } catch (e) {
      showToast("Could not read " + name + ": " + e.message, "error");
      return "failed";
    }
  })().finally(() => { diskPrompt = null; });
  return diskPrompt;
}

async function doWriteLinkedFile() {
  if (!fileHandle) return false;
  try {
    const perm = await fileHandle.queryPermission({ mode: "readwrite" });
    if (perm !== "granted") {
      const req = await fileHandle.requestPermission({ mode: "readwrite" });
      if (req !== "granted") throw new Error("Permission denied");
    }
    if (lastKnownModified) {
      const current = (await fileHandle.getFile()).lastModified;
      if (current !== lastKnownModified) {
        const outcome = await resolveDiskChange();
        if (outcome !== "mine") return false;
      }
    }
    const writable = await fileHandle.createWritable();
    await writable.write(JSON.stringify(serializeForFile(), null, 2));
    await writable.close();
    await stampDisk();
    writeFailed = false;
    markSaved("file", Date.now());
    return true;
  } catch (e) {
    console.warn("write failed", e);
    writeFailed = true;
    renderSaveStamp();
    setSync("error", "Write failed: " + e.message);
    return false;
  }
}

async function checkDiskOnFocus() {
  if (!fileHandle || phase !== "ready" || !lastKnownModified || activeWrite || diskPrompt) return;
  if (document.querySelector(".modal-bg.show")) return;
  const now = Date.now();
  if (now - diskCheckAt < 1500) return;
  diskCheckAt = now;
  let current;
  try { current = (await fileHandle.getFile()).lastModified; } catch (e) {
    reportError("disk-check", e, "The linked file can no longer be read: " + e.message);
    return;
  }
  if (current !== lastKnownModified) await resolveDiskChange();
}

function cancelPersist() {
  clearTimeout(persistTimer);
  persistTimer = null;
  persistPending = false;
}

async function flushPersist() {
  clearTimeout(persistTimer);
  persistTimer = null;
  if (!persistPending) return;
  persistPending = false;
  const myRev = rev;
  try {
    if (fileHandle) {
      const ok = await writeToLinkedFile();
      if (ok) {
        if (rev === myRev) { dirty = false; clearAutosave(); }
        updateSyncBadge();
      } else if (phase === "ready" && dirty) {
        saveAutosave();
      }
    } else {
      saveAutosave();
    }
    renderSaveStamp();
    maybeOfferImageMove();
  } catch (e) {
    console.warn("save failed", e);
  }
}

function persist() {
  state.items.forEach(i => { syncDerived(i); reconcileLifecycle(i); });
  histSchedule();
  dirty = true;
  rev++;
  persistPending = true;
  updateSyncBadge();
  clearTimeout(persistTimer);
  persistTimer = setTimeout(flushPersist, AUTOSAVE_DELAY);
}

function markSaved(kind, at) {
  lastSave = { kind: kind, at: at || Date.now(), name: fileHandle ? fileHandle.name : "" };
  renderSaveStamp();
}

function relTime(at) {
  const s = Math.max(0, Math.round((Date.now() - at) / 1000));
  if (s < 10) return "just now";
  if (s < 60) return s + " s ago";
  if (s < 3600) return Math.floor(s / 60) + " min ago";
  return new Date(at).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
}

function renderSaveStamp() {
  const el = document.getElementById("save-stamp");
  if (!el) return;
  if (phase !== "ready") { el.hidden = true; return; }
  let text = "";
  let cls = "save-stamp";
  if (writeFailed && dirty) {
    text = "Save failed; will retry on the next change";
    cls += " err";
  } else if (fileHandle && dirty) {
    text = "Saving…";
    cls += " dirty";
  } else if (!fileHandle && dirty) {
    text = "Not saved to a file";
    if (lastSave && lastSave.kind === "browser") text += " · browser copy " + relTime(lastSave.at);
    cls += " dirty";
  } else if (lastSave) {
    if (lastSave.kind === "file") text = "Last saved " + relTime(lastSave.at) + " to " + (lastSave.name || "file");
    else if (lastSave.kind === "download") text = "Last downloaded " + relTime(lastSave.at);
    else text = "Last saved in browser " + relTime(lastSave.at);
  }
  el.className = cls;
  el.textContent = text;
  el.title = lastSave ? new Date(lastSave.at).toLocaleString() : "";
  el.hidden = !text;
}

let lastSyncMessage = null;
let muteSyncToast = false;
function setSync(cls, text, quiet) {
  if (!quiet && !muteSyncToast && text && text !== lastSyncMessage) {
    showToast(text, cls === "error" ? "error" : (cls === "dirty" ? "info" : "success"));
  }
  lastSyncMessage = text;
}

let lastBadgeKey = "";
function updateSyncBadge() {
  renderSaveStamp();
  const badgeKey = phase + "|" + dirty + "|" + (fileHandle ? fileHandle.name : "") + "|" + (pendingHandle ? "p" : "") + "|" + cleanNote + "|" + lastSyncMessage + "|" + muteSyncToast;
  if (badgeKey === lastBadgeKey) return;
  lastBadgeKey = badgeKey;
  const saveBtn = document.getElementById("save-btn");
  saveBtn.hidden = !(phase === "ready" && !fileHandle && dirty);
  configureLinkButton();

  if (phase !== "ready") {
    setSync("dirty", phase === "loading" ? "Loading " + JSON_FILENAME + "…" : "No file loaded yet", true);
  } else if (fileHandle) {
    if (dirty) setSync("dirty", "Saving to " + fileHandle.name + "…");
    else setSync("linked", "✓ Synced with " + fileHandle.name);
  } else if (dirty) {
    setSync("dirty", CAN_LINK
      ? "Unsaved changes; link " + JSON_FILENAME + " to auto-save, or use Save changes"
      : "Unsaved changes; use Save changes to download the updated " + JSON_FILENAME);
  } else {
    setSync("", cleanNote || ("Loaded " + JSON_FILENAME));
  }
}

function configureLinkButton() {
  const btn = document.getElementById("link-json-btn");
  if (CAN_LINK) {
    if (fileHandle) {
      btn.textContent = "✓ Linked: " + fileHandle.name;
      btn.classList.add("linked");
      btn.title = "Changes save automatically to " + fileHandle.name + ". Click to link a different file.";
    } else if (pendingHandle) {
      btn.textContent = "Reconnect " + pendingHandle.name;
      btn.classList.remove("linked");
      btn.title = "The browser asks for permission again after a reload. One click restores automatic saving to " + pendingHandle.name + ".";
    } else {
      btn.textContent = "Link " + JSON_FILENAME;
      btn.classList.remove("linked");
      btn.title = "Link " + JSON_FILENAME + " so every change saves automatically";
    }
  } else {
    btn.textContent = "Import " + JSON_FILENAME;
    btn.classList.remove("linked");
    btn.title = BROWSER.name + " can't link files, so this button imports the file instead. Use Save changes to download your updates.";
  }
}

function exportJson() {
  if (phase !== "ready") { showToast("Nothing to export yet; load your list first.", "info"); return; }
  const blob = new Blob([JSON.stringify(serializeForFile(), null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = JSON_FILENAME;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  if (!fileHandle) {
    dirty = false;
    cleanNote = "Downloaded " + JSON_FILENAME + "; replace the old file in your folder with it";
    updateSyncBadge();
  }
  clearAutosave();
  markSaved("download");
}

window.addEventListener("beforeunload", (e) => {
  if (dirty) {
    if (phase === "ready") saveAutosave();
    e.preventDefault(); e.returnValue = "";
  }
});

window.addEventListener("focus", checkDiskOnFocus);
document.addEventListener("visibilitychange", () => {
  if (document.visibilityState === "visible") checkDiskOnFocus();
  else if (persistPending) flushPersist();
});
setInterval(renderSaveStamp, 15000);
