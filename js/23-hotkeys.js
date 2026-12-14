var HOTKEY_ACTIONS = [
  { id: "search", group: "Find and filter", label: "Search items", run: () => {
    const quick = document.getElementById("qf-search");
    if (quick && quick.offsetParent !== null) { quick.focus(); quick.select(); return; }
    openFilterModal();
    const on = document.getElementById("f-items-on");
    if (on && !on.checked) {
      on.checked = true;
      on.dispatchEvent(new Event("change", { bubbles: true }));
    }
    setTimeout(() => {
      const q = document.getElementById("f-q");
      if (q) { q.focus(); q.select(); }
    }, 0);
  } },
  { id: "filters", group: "Find and filter", label: "Open Filters & sorting", run: () => openFilterModal() },
  { id: "clearFilters", group: "Find and filter", label: "Clear all filters", run: () => clearFilters() },
  { id: "addItem", group: "Items and sections", label: "Add new item", run: () => openModalForAdd() },
  { id: "addSection", group: "Items and sections", label: "Add new section", run: () => openSectionModal(null) },
  { id: "cardEdit", group: "Card under the cursor or focus", label: "Edit card", run: () => hkCardClick(".action-link.edit") },
  { id: "cardDelete", group: "Card under the cursor or focus", label: "Delete card", run: () => hkCardClick(".action-link.del") },
  { id: "cardOwned", group: "Card under the cursor or focus", label: "Toggle To buy / Owned", run: () => hkCardClick(".own-chip") },
  { id: "cardEnable", group: "Card under the cursor or focus", label: "Switch card on / off", run: () => hkCardClick(".toggle-enable") },
  { id: "cardStatus", group: "Card under the cursor or focus", label: "Cycle condition or stock status", run: () => hkCardClick(".status-chip:not(.own-chip):not(.purchase-toggle)") },
  { id: "cardPriority", group: "Card under the cursor or focus", label: "Toggle needed now (star)", run: () => hkCardClick(".priority-btn, .pin-badge") },
  { id: "cardDetails", group: "Card under the cursor or focus", label: "Show card details", run: () => hkCardClick(".info-btn") },
  { id: "cardShop", group: "Card under the cursor or focus", label: "Open shop link", run: () => hkCardClick("a.action-link.shop") },
  { id: "cardQtyUp", group: "Card under the cursor or focus", label: "Increase quantity", run: () => hkCardClick(".qty-inc") },
  { id: "cardQtyDown", group: "Card under the cursor or focus", label: "Decrease quantity", run: () => hkCardClick(".qty-dec") },
  { id: "cardSelect", group: "Card under the cursor or focus", label: "Select / unselect card", run: () => {
    const c = hkTargetCard();
    if (!c) { showToast("Point at a card, or Tab to one, first.", "info"); return; }
    c.click();
  } },
  { id: "bulkToggle", group: "Selection", label: "Start / cancel selecting items", run: () => setBulkMode(!bulkMode) },
  { id: "bulkAll", group: "Selection", label: "Select every visible item", run: () => {
    if (!bulkMode) setBulkMode(true);
    document.querySelectorAll("#content .card").forEach(c => selectedIds.add(c.dataset.id));
    syncSelectionDom();
    updateBulkBar();
  } },
  { id: "bulkClear", group: "Selection", label: "Clear selection", run: () => { if (bulkMode) hkClickById("bulk-clear-btn"); } },
  { id: "bulkOwned", group: "Selection", label: "Mark selected as owned", run: () => { if (bulkMode) hkClickById("bulk-owned-btn"); } },
  { id: "bulkDelete", group: "Selection", label: "Delete selected", run: () => { if (bulkMode) hkClickById("bulk-delete-btn"); } },
  { id: "top", group: "Navigation", label: "Scroll to top", run: () => window.scrollTo({ top: 0, behavior: prefersReducedMotion() ? "auto" : "smooth" }) },
  { id: "bottom", group: "Navigation", label: "Scroll to bottom", run: () => window.scrollTo({ top: document.documentElement.scrollHeight, behavior: prefersReducedMotion() ? "auto" : "smooth" }) },
  { id: "nextSection", group: "Navigation", label: "Jump to next section", run: () => hkJumpSection(1) },
  { id: "prevSection", group: "Navigation", label: "Jump to previous section", run: () => hkJumpSection(-1) },
  { id: "firstCard", group: "Navigation", label: "Focus first card", run: () => {
    const c = document.querySelector("#content .card");
    if (c) c.focus();
  } },
  { id: "shopping", group: "View and files", label: "Open shopping list", run: () => hkClickById("buylist-btn") },
  { id: "collapseAll", group: "View and files", label: "Collapse / expand all sub sections", run: () => hkClickById("collapse-all-btn") },
  { id: "displaySettings", group: "View and files", label: "Open display settings", run: () => hkClickById("collapse-cfg-btn") },
  { id: "darkMode", group: "View and files", label: "Toggle dark mode", run: () => hkClickById("mode-toggle") },
  { id: "save", group: "View and files", label: "Save changes (download file)", run: () => {
    const b = document.getElementById("save-btn");
    if (b && !b.hidden) b.click();
    else showToast("There is nothing waiting to be saved.", "info");
  } },
  { id: "linkFile", group: "View and files", label: "Link or relink data file", run: () => hkClickById("link-json-btn") },
  { id: "help", group: "View and files", label: "Open tips & help", run: () => openHelpModal() },
  { id: "hotkeys", group: "View and files", label: "Open Hotkeys panel", run: () => openHotkeysModal() },
  { id: "undo", group: "History", label: "Undo last action", run: () => histUndo() },
  { id: "redo", group: "History", label: "Redo", run: () => histRedo() },
  { id: "history", group: "History", label: "Open action history", run: () => openHotkeysModal(true) }
];

var HOTKEY_BY_ID = {};
HOTKEY_ACTIONS.forEach(a => { HOTKEY_BY_ID[a.id] = a; });

var HOTKEY_STORE = "inventory.hotkeys.v1";
var hkNextId = 1;
var hkRecording = null;

var HK_NAMES = {
  ctrl: "Ctrl", alt: "Alt", shift: "Shift", meta: "Cmd", space: "Space", plus: "+",
  arrowup: "\u2191", arrowdown: "\u2193", arrowleft: "\u2190", arrowright: "\u2192",
  escape: "Esc", enter: "Enter", backspace: "Backspace", delete: "Del",
  pageup: "PgUp", pagedown: "PgDn", home: "Home", end: "End", tab: "Tab"
};

var HK_RESERVED = new Set([
  "ctrl+t", "ctrl+w", "ctrl+n", "ctrl+shift+t", "ctrl+shift+n", "ctrl+shift+w", "ctrl+tab", "ctrl+shift+tab",
  "ctrl+l", "ctrl+r", "ctrl+q", "ctrl+shift+q", "ctrl+f4", "alt+f4", "alt+tab", "alt+arrowleft", "alt+arrowright",
  "ctrl+pageup", "ctrl+pagedown", "f5", "f11", "f12",
  "meta+t", "meta+w", "meta+n", "meta+q", "meta+l", "meta+r", "meta+tab", "shift+meta+t", "shift+meta+n", "shift+meta+w"
]);

function hkDefaults() {
  return [
    { combo: "/", action: "search" },
    { combo: "n", action: "addItem" },
    { combo: "z", action: "undo" },
    { combo: "shift+z", action: "redo" }
  ];
}

function hkWrap(list) {
  return list.map(h => ({ id: hkNextId++, combo: h.combo, action: h.action }));
}

function hkLoad() {
  let raw = null;
  try { raw = localStorage.getItem(HOTKEY_STORE); } catch (e) { raw = null; }
  if (raw !== null) {
    try {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        return hkWrap(parsed.filter(h => h && typeof h.combo === "string" && HOTKEY_BY_ID[h.action]));
      }
    } catch (e) { reportError("hotkeys-load", e); }
  }
  return hkWrap(hkDefaults());
}

var hotkeys = hkLoad();

function hkSave() {
  try {
    localStorage.setItem(HOTKEY_STORE, JSON.stringify(hotkeys.map(h => ({ combo: h.combo, action: h.action }))));
  } catch (e) { reportError("hotkeys-save", e); }
}

function comboFromEvent(e) {
  const k = e.key;
  if (!k || ["Control", "Shift", "Alt", "Meta", "AltGraph", "CapsLock", "Dead", "Process", "Unidentified"].indexOf(k) >= 0) return "";
  const isChar = k.length === 1;
  let key = k === " " ? "space" : (k === "+" ? "plus" : k.toLowerCase());
  if (e.altKey && e.code) {
    if (/^Key[A-Z]$/.test(e.code)) key = e.code.slice(3).toLowerCase();
    else if (/^Digit[0-9]$/.test(e.code)) key = e.code.slice(5);
  }
  const mods = [];
  if (e.ctrlKey) mods.push("ctrl");
  if (e.altKey) mods.push("alt");
  if (e.shiftKey && (!isChar || /[a-z]/i.test(k) || k === " ")) mods.push("shift");
  if (e.metaKey) mods.push("meta");
  return mods.concat(key).join("+");
}

function hkPretty(combo) {
  return combo.split("+").map(part => HK_NAMES[part] || part.toUpperCase());
}

function hkKbd(combo) {
  const wrap = document.createElement("span");
  hkPretty(combo).forEach((name, n) => {
    if (n) wrap.appendChild(document.createTextNode(" + "));
    const k = document.createElement("kbd");
    k.className = "kbd-key";
    k.textContent = name;
    wrap.appendChild(k);
  });
  return wrap;
}

function hkProblem(combo) {
  const parts = combo.split("+");
  const key = parts[parts.length - 1];
  if (parts.length === 1 && ["tab", "escape", "enter", "space"].indexOf(key) >= 0) {
    return HK_NAMES[key] + " on its own is needed for moving around. Add Ctrl, Alt or Shift, or pick another key.";
  }
  if (HK_RESERVED.has(combo)) return "The browser keeps that combination for itself. Try another one.";
  return "";
}

function hkComboFor(actionId) {
  const h = hotkeys.find(x => x.action === actionId && x.combo);
  return h ? h.combo : "";
}

function hkRefreshHints() {
  const pairs = [["filters-btn", "search", "Filters, sorting and search"], ["fab-add-item-btn", "addItem", "Add new item"]];
  pairs.forEach(([id, action, base]) => {
    const el = document.getElementById(id);
    if (!el) return;
    const combo = hkComboFor(action);
    const text = combo ? hkPretty(combo).join("+") : "";
    el.setAttribute("title", base + (text ? " (shortcut: " + text + ")" : ""));
    if (text) el.setAttribute("aria-keyshortcuts", text);
    else el.removeAttribute("aria-keyshortcuts");
    delete el.dataset.tip;
  });
}

function hkMsg(text) {
  const el = document.getElementById("hk-msg");
  if (el) el.textContent = text || "";
}

function hkFocusRow(id) {
  const b = document.querySelector('#hk-list .hk-row[data-id="' + id + '"] .hk-key');
  if (b) b.focus();
}

function hkRenderRows() {
  const list = document.getElementById("hk-list");
  list.innerHTML = "";
  if (!hotkeys.length) {
    const empty = document.createElement("div");
    empty.className = "hk-empty";
    empty.textContent = "No hotkeys yet. Add one below.";
    list.appendChild(empty);
    return;
  }
  const groups = [];
  HOTKEY_ACTIONS.forEach(a => { if (groups.indexOf(a.group) < 0) groups.push(a.group); });
  hotkeys.forEach(h => {
    const row = document.createElement("div");
    row.className = "hk-row";
    row.dataset.id = h.id;
    const keyBtn = document.createElement("button");
    keyBtn.type = "button";
    keyBtn.className = "btn hk-key";
    keyBtn.setAttribute("aria-label", "Shortcut keys. Press to record a new combination.");
    if (hkRecording === h.id) {
      keyBtn.classList.add("recording");
      keyBtn.textContent = "Press keys… (Esc cancels)";
    } else if (h.combo) {
      keyBtn.appendChild(hkKbd(h.combo));
    } else {
      keyBtn.classList.add("unset");
      keyBtn.textContent = "Click to set keys";
    }
    keyBtn.addEventListener("click", () => {
      hkRecording = h.id;
      hkMsg("Press the key combination you want. Backspace clears it.");
      hkRenderRows();
      hkFocusRow(h.id);
    });
    const sel = document.createElement("select");
    sel.setAttribute("aria-label", "What this hotkey does");
    groups.forEach(g => {
      const og = document.createElement("optgroup");
      og.label = g;
      HOTKEY_ACTIONS.filter(a => a.group === g).forEach(a => {
        const o = document.createElement("option");
        o.value = a.id;
        o.textContent = a.label;
        og.appendChild(o);
      });
      sel.appendChild(og);
    });
    sel.value = h.action;
    sel.addEventListener("change", () => {
      h.action = sel.value;
      hkSave();
      hkRefreshHints();
    });
    const rm = document.createElement("button");
    rm.type = "button";
    rm.className = "btn hk-remove";
    rm.textContent = "\u00D7";
    rm.title = "Remove this hotkey";
    rm.setAttribute("aria-label", "Remove this hotkey");
    rm.addEventListener("click", () => {
      hotkeys = hotkeys.filter(x => x.id !== h.id);
      if (hkRecording === h.id) hkRecording = null;
      hkSave();
      hkRefreshHints();
      hkRenderRows();
      const add = document.getElementById("hk-add");
      if (add) add.focus();
    });
    row.appendChild(keyBtn);
    row.appendChild(sel);
    row.appendChild(rm);
    list.appendChild(row);
  });
}

function hkCapture(e) {
  if (hkRecording === null) return;
  e.preventDefault();
  e.stopPropagation();
  e.stopImmediatePropagation();
  if (e.repeat) return;
  const row = hotkeys.find(h => h.id === hkRecording);
  if (!row) { hkRecording = null; return; }
  if (e.key === "Escape") {
    hkRecording = null;
    hkMsg("");
    hkRenderRows();
    hkFocusRow(row.id);
    return;
  }
  const combo = comboFromEvent(e);
  if (!combo) return;
  if (combo === "backspace" || combo === "delete") {
    row.combo = "";
    hkRecording = null;
    hkMsg("Shortcut cleared.");
    hkSave();
    hkRefreshHints();
    hkRenderRows();
    hkFocusRow(row.id);
    return;
  }
  const problem = hkProblem(combo);
  if (problem) { hkMsg(problem); return; }
  const clash = hotkeys.find(h => h.id !== row.id && h.combo === combo);
  row.combo = combo;
  let note = "Saved.";
  if (clash) {
    clash.combo = "";
    note = hkPretty(combo).join(" + ") + " now runs \u201C" + HOTKEY_BY_ID[row.action].label + "\u201D. It was used by \u201C" + HOTKEY_BY_ID[clash.action].label + "\u201D, which now has no keys.";
  }
  hkRecording = null;
  hkMsg(note);
  hkSave();
  hkRefreshHints();
  hkRenderRows();
  hkFocusRow(row.id);
}
document.addEventListener("keydown", hkCapture, true);

function openHotkeysModal(toHistory) {
  hkRecording = null;
  hkMsg("");
  hkRenderRows();
  histRenderList();
  hkBg.classList.add("show");
  hkBg.firstElementChild.scrollTop = 0;
  if (toHistory === true) {
    const block = document.getElementById("hk-history-block");
    if (block) block.scrollIntoView({ block: "start" });
  }
  const first = toHistory === true ? document.getElementById("hist-undo") : (document.querySelector("#hk-list .hk-key") || document.getElementById("hk-add"));
  if (first) first.focus({ preventScroll: true });
}

function closeHotkeysModal() {
  hkRecording = null;
  const before = hotkeys.length;
  hotkeys = hotkeys.filter(h => h.combo);
  if (hotkeys.length !== before) hkSave();
  hkRefreshHints();
  hkBg.classList.remove("show");
}

document.getElementById("hotkeys-btn").addEventListener("click", () => openHotkeysModal());
document.getElementById("hk-close").addEventListener("click", closeHotkeysModal);
hkBg.addEventListener("click", (e) => { if (e.target === hkBg) closeHotkeysModal(); });
document.getElementById("hk-add").addEventListener("click", () => {
  const row = hkWrap([{ combo: "", action: "search" }])[0];
  hotkeys.push(row);
  hkRecording = row.id;
  hkMsg("Press the key combination you want. Esc cancels.");
  hkRenderRows();
  hkFocusRow(row.id);
});
document.getElementById("hk-reset").addEventListener("click", () => {
  hkRecording = null;
  hotkeys = hkWrap(hkDefaults());
  hkSave();
  hkRefreshHints();
  hkMsg("Back to the default shortcuts.");
  hkRenderRows();
});
document.getElementById("hist-undo").addEventListener("click", () => histUndo());
document.getElementById("hist-redo").addEventListener("click", () => histRedo());
document.getElementById("hist-clear").addEventListener("click", () => {
  histReset();
  showToast("History cleared.", "info");
});

function hkIsTyping(t) {
  if (!t || !t.tagName) return false;
  if (t.isContentEditable) return true;
  const tag = t.tagName;
  if (tag === "TEXTAREA" || tag === "SELECT") return true;
  if (tag === "INPUT") return !/^(checkbox|radio|button|submit|reset|range|file|color|image)$/i.test(t.type);
  return false;
}

document.addEventListener("keydown", (e) => {
  if (e.defaultPrevented || hkRecording !== null || e.isComposing || e.repeat) return;
  if (phase !== "ready") return;
  const combo = comboFromEvent(e);
  if (!combo) return;
  if (document.querySelector(".modal-bg.show")) return;
  const last = combo.split("+").pop();
  if (hkIsTyping(e.target) && !/^f\d+$/.test(last)) return;
  const hk = hotkeys.find(h => h.combo === combo);
  if (!hk) return;
  const action = HOTKEY_BY_ID[hk.action];
  if (!action) return;
  e.preventDefault();
  action.run();
});

(function formKeys() {
  const FOCUSABLE = 'a[href], button, input, select, textarea, summary, [tabindex]';

  function topModal() {
    const shown = Array.from(document.querySelectorAll(".modal-bg.show"));
    if (!shown.length) return null;
    let best = shown[0];
    let bestZ = parseInt(getComputedStyle(best).zIndex, 10) || 0;
    shown.forEach(m => {
      const z = parseInt(getComputedStyle(m).zIndex, 10) || 0;
      if (z >= bestZ) { best = m; bestZ = z; }
    });
    return best;
  }

  function focusables(root) {
    return Array.from(root.querySelectorAll(FOCUSABLE)).filter(el => {
      if (el.disabled || el.tabIndex < 0) return false;
      if (el.tagName === "INPUT" && el.type === "hidden") return false;
      if (el.closest("[hidden]")) return false;
      if (!el.getClientRects().length) return false;
      return getComputedStyle(el).visibility !== "hidden";
    });
  }

  document.addEventListener("keydown", (e) => {
    if (e.defaultPrevented || hkRecording !== null) return;
    const modal = topModal();
    if (!modal) return;
    if (e.key === "Tab" && !e.ctrlKey && !e.altKey && !e.metaKey) {
      const list = focusables(modal);
      if (!list.length) { e.preventDefault(); return; }
      const first = list[0];
      const last = list[list.length - 1];
      const active = document.activeElement;
      if (!modal.contains(active)) {
        e.preventDefault();
        (e.shiftKey ? last : first).focus();
      } else if (e.shiftKey && active === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && active === last) {
        e.preventDefault();
        first.focus();
      }
      return;
    }
    if (e.key === " " && !e.ctrlKey && !e.altKey && !e.metaKey) {
      const t = e.target;
      if (!t || !modal.contains(t) || !t.tagName) return;
      if (hkIsTyping(t)) return;
      if (/^(BUTTON|A|SUMMARY|INPUT)$/.test(t.tagName)) return;
      if (t.matches('[role="button"], [role="switch"], [role="checkbox"], [role="radio"], [role="option"], [tabindex]')) {
        e.preventDefault();
        t.click();
      }
      return;
    }
    if ((e.key === "Delete" || e.key === "Backspace") && e.target && e.target.classList && e.target.classList.contains("img-tile") && !e.target.classList.contains("img-tile-add")) {
      const rm = e.target.querySelector(".img-tile-remove");
      if (rm) {
        e.preventDefault();
        rm.click();
        const gallery = document.getElementById("m-img-gallery");
        const tiles = gallery ? gallery.querySelectorAll(".img-tile") : [];
        if (tiles.length) tiles[Math.min(Number(e.target.dataset.idx) || 0, tiles.length - 1)].focus();
      }
    }
  });

  const remembered = new Map();
  const obs = new MutationObserver((records) => {
    records.forEach(r => {
      const bg = r.target;
      const on = bg.classList.contains("show");
      const was = remembered.has(bg);
      if (on && !was) {
        const prev = document.activeElement;
        remembered.set(bg, prev && !bg.contains(prev) ? prev : null);
        setTimeout(() => {
          if (!bg.classList.contains("show") || bg.contains(document.activeElement)) return;
          const list = focusables(bg);
          if (list.length) list[0].focus({ preventScroll: true });
        }, 60);
      } else if (!on && was) {
        const prev = remembered.get(bg);
        remembered.delete(bg);
        if (prev && document.body.contains(prev) && (document.activeElement === document.body || !document.activeElement || bg.contains(document.activeElement))) {
          prev.focus({ preventScroll: true });
        }
      }
    });
  });
  document.querySelectorAll(".modal-bg").forEach(bg => obs.observe(bg, { attributes: true, attributeFilter: ["class"] }));
})();

const lightbox = {
  el: document.getElementById("lightbox"),
  img: document.getElementById("lb-img"),
  msg: document.getElementById("lb-msg"),
  count: document.getElementById("lb-count"),
  caption: document.getElementById("lb-caption"),
  prev: document.getElementById("lb-prev"),
  next: document.getElementById("lb-next"),
  close: document.getElementById("lb-close"),
  images: [],
  idx: 0,
  onChange: null,
  returnFocus: null,
  touchX: null
};

function lightboxOpen() {
  return lightbox.el.classList.contains("show");
}

function lightboxRender() {
  const total = lightbox.images.length;
  lightbox.msg.hidden = true;
  lightbox.img.style.display = "";
  lightbox.img.src = lightbox.images[lightbox.idx];
  lightbox.count.textContent = (lightbox.idx + 1) + " / " + total;
  lightbox.count.style.display = total > 1 ? "" : "none";
  lightbox.prev.style.display = total > 1 ? "" : "none";
  lightbox.next.style.display = total > 1 ? "" : "none";
}

function lightboxStep(delta) {
  const total = lightbox.images.length;
  if (total < 2) return;
  lightbox.idx = ((lightbox.idx + delta) % total + total) % total;
  lightboxRender();
  if (lightbox.onChange) lightbox.onChange(lightbox.idx);
}

function openLightbox(images, startIdx, title, onChange) {
  if (!images || !images.length) return;
  lightbox.images = images.slice();
  lightbox.idx = Math.min(Math.max(startIdx || 0, 0), images.length - 1);
  lightbox.onChange = onChange || null;
  lightbox.returnFocus = document.activeElement;
  lightbox.caption.textContent = title || "";
  lightbox.img.alt = title || "";
  lightboxRender();
  lightbox.el.classList.add("show");
  lightbox.close.focus({ preventScroll: true });
}

function closeLightbox() {
  if (!lightboxOpen()) return;
  lightbox.el.classList.remove("show");
  lightbox.img.removeAttribute("src");
  lightbox.onChange = null;
  const back = lightbox.returnFocus;
  lightbox.returnFocus = null;
  if (back && document.body.contains(back)) back.focus({ preventScroll: true });
}

lightbox.img.addEventListener("error", () => {
  lightbox.img.style.display = "none";
  lightbox.msg.hidden = false;
});
lightbox.close.addEventListener("click", closeLightbox);
lightbox.prev.addEventListener("click", (e) => { e.stopPropagation(); lightboxStep(-1); });
lightbox.next.addEventListener("click", (e) => { e.stopPropagation(); lightboxStep(1); });
lightbox.el.addEventListener("click", (e) => {
  if (e.target === lightbox.el) closeLightbox();
});
lightbox.el.addEventListener("touchstart", (e) => {
  lightbox.touchX = e.touches.length === 1 ? e.touches[0].clientX : null;
}, { passive: true });
lightbox.el.addEventListener("touchend", (e) => {
  if (lightbox.touchX === null) return;
  const dx = e.changedTouches[0].clientX - lightbox.touchX;
  lightbox.touchX = null;
  if (Math.abs(dx) > 50) lightboxStep(dx > 0 ? -1 : 1);
}, { passive: true });

document.addEventListener("keydown", (e) => {
  if (!lightboxOpen()) return;
  if (e.key === "Escape") {
    e.preventDefault();
    e.stopImmediatePropagation();
    closeLightbox();
    return;
  }
  if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
    e.preventDefault();
    e.stopImmediatePropagation();
    lightboxStep(e.key === "ArrowLeft" ? -1 : 1);
    return;
  }
  if (e.key === "Tab") {
    e.preventDefault();
    e.stopImmediatePropagation();
    const order = [lightbox.close];
    if (lightbox.images.length > 1) order.unshift(lightbox.prev), order.push(lightbox.next);
    const cur = order.indexOf(document.activeElement);
    const nxt = e.shiftKey ? (cur <= 0 ? order.length - 1 : cur - 1) : (cur + 1) % order.length;
    order[nxt].focus();
    return;
  }
  e.stopImmediatePropagation();
}, true);

HIST = { base: null, undo: [], redo: [], timer: 0, mute: false, toast: null };
if (phase === "ready") histReset();
hkRefreshHints();
