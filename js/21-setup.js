const setupBg = document.getElementById("setup-bg");
const setupNameInput = document.getElementById("setup-name");
const setupCurrencyInput = document.getElementById("setup-currency");
const setupEmojiInput = document.getElementById("setup-emoji");

document.getElementById("emoji-row").innerHTML =
  EMOJI_CHOICES.map(e => '<button type="button" class="emoji-pick">' + e + '</button>').join("");
document.getElementById("emoji-row").addEventListener("click", (e) => {
  const b = e.target.closest(".emoji-pick");
  if (b) setupEmojiInput.value = b.textContent;
});
const themeRow = document.getElementById("theme-row");
let setupTheme = DEFAULT_THEME;
themeRow.innerHTML = THEMES.map(t =>
  '<button type="button" class="theme-pick" role="radio" data-theme="' + t.key + '">' +
    '<span class="theme-dots"><i></i><i></i><i></i></span>' +
    '<span class="theme-name">' + t.label + '</span>' +
  '</button>').join("");
function selectSetupTheme(key) {
  setupTheme = key;
  applyColorTheme(key);
  themeRow.querySelectorAll(".theme-pick").forEach(b => {
    const on = b.dataset.theme === key;
    b.classList.toggle("selected", on);
    b.setAttribute("aria-checked", String(on));
  });
}
themeRow.addEventListener("click", (e) => {
  const b = e.target.closest(".theme-pick");
  if (b) selectSetupTheme(b.dataset.theme);
});
let setupFresh = false;

function setupVisible() { return setupBg.classList.contains("show"); }

function setupDismissable() { return phase === "ready" && !!state.meta.title; }

function openSetup(step, opts) {
  opts = opts || {};
  setupFresh = !!opts.fresh;
  document.getElementById("setup-step-load").hidden = step !== "load";
  document.getElementById("setup-step-name").hidden = step !== "name";

  if (step === "load") {
    document.getElementById("setup-load-desc").textContent = CAN_LINK
      ? "Pick the file you already have. Every change is then saved straight back into it."
      : BROWSER.name + " can't link files, so the file is imported. Older files are upgraded and nothing is thrown away.";
    applyColorTheme(appTheme());
    const why = document.getElementById("setup-why");
    why.textContent = lastFetch ? loadReason() : "";
    const reconnectBtn = document.getElementById("setup-reconnect");
    reconnectBtn.hidden = !pendingHandle;
    if (pendingHandle) {
      document.getElementById("setup-reconnect-title").textContent = "Reconnect to " + pendingHandle.name;
    }
  } else {
    const hasTitle = !!state.meta.title;
    document.getElementById("setup-name-title").textContent = hasTitle ? "Rename this tracker" : "Name your tracker";
    setupNameInput.value = state.meta.title || "";
    setupEmojiInput.value = state.meta.emoji || "";
    setupCurrencyInput.value = currency();
    selectSetupTheme(appTheme());
    const back = document.getElementById("setup-back");
    back.textContent = setupFresh ? "Back" : "Cancel";
    back.hidden = !setupFresh && !hasTitle;
  }

  setupBg.classList.add("show");
  if (step === "name") { setupNameInput.focus(); setupNameInput.select(); }
}

function closeSetup() {
  setupBg.classList.remove("show");
  applyColorTheme(appTheme());
}

document.getElementById("setup-load").addEventListener("click", onLinkButton);
document.getElementById("setup-create").addEventListener("click", () => openSetup("name", { fresh: true }));
document.getElementById("setup-reconnect").addEventListener("click", reconnectPendingHandle);

document.getElementById("setup-back").addEventListener("click", () => {
  if (setupFresh && phase !== "ready") openSetup("load", {});
  else closeSetup();
});

document.getElementById("setup-done").addEventListener("click", () => {
  const title = cleanName(setupNameInput.value);
  if (!title) { showToast("Give your tracker a name", "error"); setupNameInput.focus(); return; }
  const cur = cleanName(setupCurrencyInput.value) || DEFAULT_CURRENCY;
  const emoji = cleanEmoji(setupEmojiInput.value);
  const theme = setupTheme;

  if (setupFresh && phase !== "ready") {
    const parsed = blankParsed();
    parsed.meta = { title: title, currency: cur, emoji: emoji || DEFAULT_EMOJI, theme: theme };
    applyParsed(parsed, "New list created; add sections and items, then save");
    persist();
  } else {
    state.meta.title = title;
    state.meta.currency = cur;
    state.meta.emoji = emoji;
    state.meta.theme = theme;
    persist();
    applyBranding();
    render();
  }
  closeSetup();
  showToast('Saved; "' + title + '" is stored in ' + JSON_FILENAME + '.', "success");
});

setupBg.addEventListener("keydown", (e) => {
  if (e.key === "Enter" && e.target.tagName === "INPUT") {
    e.preventDefault();
    document.getElementById("setup-done").click();
  }
});

(async function boot() {
  configureLinkButton();
  render();
  updateSyncBadge();
  const restored = CAN_LINK ? await tryRestoreLinkedFile() : null;
  if (restored && restored.granted) {
    fileHandle = restored.handle;
    await stampDisk();
  } else if (restored && !restored.granted) {
    pendingHandle = restored.handle;
  }
  const r = (restored && restored.granted) ? { ok: true, parsed: restored.parsed } : await tryFetchJSON();
  const auto = findAutosave(r.ok ? r.parsed.meta.title : "", !r.ok);

  if (r.ok && auto) {
    const when = new Date(auto.savedAt || Date.now()).toLocaleString();
    const useAuto = await showConfirm(
      "Found changes auto-saved at " + when + " that were never saved into " + JSON_FILENAME +
        ". Restore them, or keep " + JSON_FILENAME + " as it is?",
      { okText: "Restore autosave", cancelText: "Keep " + JSON_FILENAME, locked: true });
    if (useAuto) {
      applyParsed(auto.parsed, "Restored autosaved changes; link or Save changes to write them into " + JSON_FILENAME);
      activeAutosaveKey = auto.key;
      dirty = true;
      updateSyncBadge();
    } else {
      applyParsed(r.parsed, fileHandle ? "Reconnected to " + fileHandle.name : "Loaded " + JSON_FILENAME);
      clearAutosave(auto.key);
    }
  } else if (r.ok) {
    applyParsed(r.parsed, fileHandle ? "Reconnected to " + fileHandle.name : "Loaded " + JSON_FILENAME);
  } else if (auto) {
    applyParsed(auto.parsed, "Restored autosaved changes from this browser; link or Save changes to write them into " + JSON_FILENAME);
    activeAutosaveKey = auto.key;
    dirty = true;
    updateSyncBadge();
  } else {
    lastFetch = r;
    phase = "needs-file";
    render();
    updateSyncBadge();
    openSetup("load", {});
  }
  try {
    if (!localStorage.getItem(HELP_SEEN_KEY) && phase === "ready" && !setupVisible()) openHelpModal();
  } catch (e) {
    reportError("help-open", e);
  }
})();
(function () {
  const hdr = document.querySelector("header.top");
  let compact = false;
  function onScroll() {
    const y = window.scrollY || document.documentElement.scrollTop || 0;
    if (!compact && y > 140) compact = true;
    else if (compact && y < 40) compact = false;
    else return;
    hdr.classList.toggle("compact", compact);
  }
  window.addEventListener("scroll", onScroll, { passive: true });
  onScroll();
})();
