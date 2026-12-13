const sectionBg = document.getElementById("section-bg");
const sectionInput = document.getElementById("s-name");
const sectionDeleteBtn = document.getElementById("s-delete");
let editingSection = null;

function openSectionModal(name) {
  if (needsList()) return;
  editingSection = name;
  document.getElementById("section-title").textContent = name ? "Edit Section" : "Add New Section";
  document.getElementById("s-hint").textContent = name
    ? "Renaming updates every item in this section."
    : "Sections group your items. Items can be added to it afterwards.";
  sectionInput.value = name || "";
  sectionDeleteBtn.style.display = name ? "" : "none";
  sectionBg.classList.add("show");
  sectionInput.focus();
  sectionInput.select();
}

function closeSectionModal() { editingSection = null; sectionBg.classList.remove("show"); }

document.getElementById("s-cancel").addEventListener("click", closeSectionModal);
sectionBg.addEventListener("click", (e) => { if (e.target === sectionBg) closeSectionModal(); });

document.getElementById("s-save").addEventListener("click", () => {
  const name = cleanName(sectionInput.value);
  if (!name) { showToast("Section name is required", "error"); return; }
  const clash = state.sections.find(s => nameKey(s) === nameKey(name) && s !== editingSection);
  if (clash) { showToast('A section named "' + clash + '" already exists', "error"); return; }

  if (editingSection) {
    const old = editingSection;
    if (name !== old) {
      state.sections = state.sections.map(s => s === old ? name : s);
      state.items.forEach(i => { if (i.category === old) i.category = name; });
      persist();
    }
    closeSectionModal();
    render();
    highlightSection(name, false);
  } else {
    state.sections.push(name);
    persist();
    closeSectionModal();
    render();
    highlightSection(name, true);
  }
});

sectionDeleteBtn.addEventListener("click", async () => {
  const name = editingSection;
  if (!name) return;
  const count = state.items.filter(i => i.category === name).length;
  const msg = count
    ? 'Delete the section "' + name + '" and its ' + count + ' item' + (count !== 1 ? "s" : "") + "? This can't be undone."
    : 'Delete the empty section "' + name + '"?';
  const ok = await showConfirm(msg);
  if (!ok) return;
  const removedItems = state.items.filter(i => i.category === name);
  state.items = state.items.filter(i => i.category !== name);
  state.sections = state.sections.filter(s => s !== name);
  removedItems.forEach(i => selectedIds.delete(i.id));
  persist();
  closeSectionModal();
  render();
  showUndoToast('Section "' + name + '" deleted.', removedItems, name);
});

[modalBg, sectionBg, document.getElementById("filter-bg")].forEach(bg => {
  bg.addEventListener("keydown", (e) => {
    if (e.key === "Enter" && e.target.tagName === "INPUT") {
      e.preventDefault();
      bg.querySelector(".btn.primary").click();
    }
  });
});
document.addEventListener("keydown", (e) => {
  if (e.key !== "Escape") return;
  const confirmBg = document.getElementById("confirm-bg");
  if (confirmBg.classList.contains("show")) {
    if (!confirmBg.dataset.locked) { e.preventDefault(); document.getElementById("confirm-cancel").click(); }
    return;
  }
  const pinsBg = document.getElementById("pins-bg");
  if (pinsBg.classList.contains("show")) {
    e.preventDefault();
    document.getElementById("pins-none").click();
    return;
  }
  if (filterBg.classList.contains("show")) {
    e.preventDefault();
    closeFilterModal();
    return;
  }
  if (setupVisible()) {
    if (setupDismissable()) { e.preventDefault(); closeSetup(); }
    return;
  }
  const stack = [["hotkeys-bg", "hk-close"], ["settings-bg", "settings-close"], ["buylist-bg", "bl-close"], ["specs-view-bg", "specs-view-close"], ["section-bg", "s-cancel"], ["modal-bg", "m-cancel"], ["help-bg", "help-close-btn"], ["reminders-bg", "reminders-close-btn"], ["provider-choice-bg", "provider-choice-cancel"]];
  for (const [bg, btn] of stack) {
    if (document.getElementById(bg).classList.contains("show")) {
      e.preventDefault();
      document.getElementById(btn).click();
      return;
    }
  }
  closeFabMenu();
});

const importInput = document.getElementById("import-json-file");

function onLinkButton() {
  if (CAN_LINK) linkFile(); else importInput.click();
}

async function linkFile() {
  let handle;
  try {
    [handle] = await window.showOpenFilePicker({
      id: "gear-library",
      multiple: false,
      types: [{ description: "Gear JSON", accept: { "application/json": [".json"] } }]
    });
  } catch (e) {
    if (e.name === "AbortError") return;
    if (e.name === "SecurityError" || e.name === "NotAllowedError") {
      showToast("This page isn't allowed to open the file picker here; pick the file with Import instead.", "info");
      importInput.click();
      return;
    }
    showToast("Could not link file: " + e.message, "error");
    return;
  }

  let canWrite = false;
  try {
    canWrite = (await handle.queryPermission({ mode: "readwrite" })) === "granted" ||
               (await handle.requestPermission({ mode: "readwrite" })) === "granted";
  } catch (e) { canWrite = false; }

  let parsed;
  try {
    parsed = parseLibraryText(await (await handle.getFile()).text());
  } catch (e) {
    showToast("Could not read " + handle.name + ": " + e.message, "error");
    return;
  }

  const keepMine = await confirmKeepMine(handle);

  if (!canWrite) {
    if (!keepMine) applyParsed(parsed, "Loaded " + handle.name + " (read-only)");
    showToast("Write access was denied, so " + handle.name + " isn't linked. Use Save changes to download updates.", "error");
    return;
  }

  await commitLink(handle, parsed, keepMine);
}

importInput.addEventListener("change", async (e) => {
  const file = e.target.files && e.target.files[0];
  if (!file) return;
  try {
    const parsed = parseLibraryText(await file.text());
    if (phase === "ready" && (state.items.length || state.sections.length)) {
      const proceed = await showConfirm("Replace the current list with " + parsed.items.length + " items from " + file.name + "?", { danger: true, okText: "Replace" });
      if (!proceed) return;
    }
    clearAutosave();
    if (fileHandle) {
      applyParsed(parsed);
      persist();
    } else {
      applyParsed(parsed, "Imported " + file.name);
    }
    showToast("Imported " + parsed.items.length + " items from " + file.name, "success");
  } catch (err) {
    showToast("Could not import " + file.name + ": " + err.message, "error");
  } finally {
    e.target.value = "";
  }
});

async function reloadFromFile() {
  const msg = dirty
    ? "Discard your unsaved changes and reload the list from the file?"
    : "Reload the list from the file?";
  if (!(await showConfirm(msg))) return;
  clearAutosave();
  try {
    if (fileHandle) {
      applyParsed(await readLinkedFile());
      await stampDisk();
      lastSyncMessage = null;
      updateSyncBadge();
      showToast("Reloaded from " + fileHandle.name, "success");
      return;
    }
    const r = await tryFetchJSON();
    if (r.ok) {
      applyParsed(r.parsed, "Loaded " + JSON_FILENAME);
      showToast("Reloaded " + JSON_FILENAME, "success");
    } else {
      showToast("Can't re-read the file on its own here; use " + (CAN_LINK ? "Link" : "Import") + " " + JSON_FILENAME + " to pick it again.", "info");
    }
  } catch (e) {
    showToast("Could not reload: " + e.message, "error");
  }
}

document.getElementById("link-json-btn").addEventListener("click", () => {
  if (CAN_LINK && pendingHandle && !fileHandle) reconnectPendingHandle(); else onLinkButton();
});
document.getElementById("save-btn").addEventListener("click", exportJson);
document.getElementById("export-json-btn").addEventListener("click", exportJson);
document.getElementById("import-json-btn").addEventListener("click", () => importInput.click());
document.getElementById("reload-btn").addEventListener("click", reloadFromFile);
document.getElementById("rename-btn").addEventListener("click", () => {
  if (needsList()) return;
  openSetup("name", { fresh: false });
});
document.getElementById("title-edit-btn").addEventListener("click", () => {
  if (needsList()) return;
  openSetup("name", { fresh: false });
});

document.getElementById("reset-checks-btn").addEventListener("click", async () => {
  if (needsList()) return;
  const ok = await showConfirm("Mark every item as not acquired?", { danger: true, okText: "Reset all" });
  if (!ok) return;
  state.items.forEach(i => setOwned(i, false));
  persist();
  render();
});
