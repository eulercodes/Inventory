const DOTS_SVG = '<svg viewBox="0 0 16 16" fill="currentColor" aria-hidden="true"><circle cx="3.5" cy="8" r="1.4"/><circle cx="8" cy="8" r="1.4"/><circle cx="12.5" cy="8" r="1.4"/></svg>';
const FLAG_WARN_SVG = '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M8 2.2 14.2 13H1.8z"/><path d="M8 6.5v3.2M8 11.6v.1"/></svg>';
const GRIP_SVG =
  '<svg viewBox="0 0 16 16" fill="currentColor" aria-hidden="true">' +
  '<circle cx="6" cy="3.4" r="1.35"/><circle cx="10" cy="3.4" r="1.35"/>' +
  '<circle cx="6" cy="8" r="1.35"/><circle cx="10" cy="8" r="1.35"/>' +
  '<circle cx="6" cy="12.6" r="1.35"/><circle cx="10" cy="12.6" r="1.35"/></svg>';
const INFO_SVG =
  '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
  '<circle cx="12" cy="12" r="9"/><path d="M12 11v5"/><circle cx="12" cy="7.8" r="0.6" fill="currentColor"/></svg>';
const CHEV_SVG =
  '<svg class="chev" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="2" ' +
  'stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 3.5l5 4.5-5 4.5"/></svg>';
const PIN_SVG =
  '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round" aria-hidden="true">' +
  '<path d="M6 1.9h4l-.7 3.5 2.4 2.3H4.3l2.4-2.3z"/><path d="M8 7.7v6.4"/></svg>';
const STAR_SVG =
  '<svg viewBox="0 0 16 16" stroke="currentColor" stroke-width="1.3" stroke-linejoin="round" aria-hidden="true">' +
  '<path d="M8 1.6l1.9 3.9 4.3.6-3.1 3 .7 4.3L8 11.4l-3.8 2 .7-4.3-3.1-3 4.3-.6z"/></svg>';

let bulkMode = false;
let selectedIds = new Set();

function updateBulkBar() {
  const bar = document.getElementById("bulk-bar");
  if (!bar) return;
  if (!bulkMode) { bar.hidden = true; bar.style.display = "none"; return; }
  bar.hidden = false;
  bar.style.display = "";
  document.getElementById("bulk-count").textContent =
    selectedIds.size + (selectedIds.size === 1 ? " item selected" : " items selected");
  const moveSel = document.getElementById("bulk-move-select");
  const prevVal = moveSel.value;
  moveSel.innerHTML = '<option value="">Move to…</option>' +
    state.sections.map(s => '<option value="' + escapeAttr(s) + '">' + escapeHtml(s) + '</option>').join("");
  moveSel.value = prevVal;
  const hasSel = selectedIds.size > 0;
  document.getElementById("bulk-delete-btn").disabled = !hasSel;
  document.getElementById("bulk-owned-btn").disabled = !hasSel;
  const wsBtn = document.getElementById("bulk-ws-btn");
  wsBtn.disabled = !hasSel;
  wsBtn.hidden = workspaces.length < 2;
  moveSel.disabled = !hasSel;
  document.getElementById("bulk-status-select").disabled = !hasSel;
}

function syncSelectionDom() {
  document.querySelectorAll(".card").forEach(c => {
    const on = bulkMode && selectedIds.has(c.dataset.id);
    c.classList.toggle("selected", on);
    const cb = c.querySelector(".bulk-check");
    if (cb) cb.checked = on;
  });
}

function setBulkMode(on) {
  bulkMode = on;
  if (!on) selectedIds.clear();
  document.body.classList.toggle("bulk-mode", bulkMode);
  syncSelectionDom();
  const btn = document.getElementById("bulk-toggle-btn");
  btn.textContent = bulkMode ? "Cancel select" : "Select items";
  btn.classList.toggle("primary", bulkMode);
  updateBulkBar();
  render();
}

document.getElementById("bulk-toggle-btn").addEventListener("click", () => setBulkMode(!bulkMode));

document.getElementById("bulk-move-select").addEventListener("change", (e) => {
  const dest = e.target.value;
  e.target.value = "";
  if (!dest || !selectedIds.size) return;
  let moved = 0;
  selectedIds.forEach(id => {
    const it = state.items.find(i => i.id === id);
    if (it && it.category !== dest) {
      it.category = dest;
      it.order = nextOrder(dest);
      moved++;
    }
  });
  if (moved) {
    persist();
    showToast("Moved " + moved + (moved === 1 ? " item" : " items") + " to " + dest + ".", "success");
  }
  render();
  updateBulkBar();
});

document.getElementById("bulk-status-select").addEventListener("change", (e) => {
  const key = e.target.value;
  e.target.value = "";
  if (!key || !selectedIds.size) return;
  let changed = 0;
  const snaps = [];
  selectedIds.forEach(id => {
    const it = state.items.find(i => i.id === id);
    if (!it) return;
    const before = snapStatus(it);
    if (applyGroupToItem(it, key)) {
      changed++;
      snaps.push(before);
    }
  });
  if (changed) {
    persist();
    showUndoAction("Updated status for " + changed + (changed === 1 ? " item" : " items") + ".", () => {
      snaps.forEach(s => restoreStatus(s));
      persist();
      render();
      updateBulkBar();
    });
  }
  render();
  updateBulkBar();
});

document.getElementById("bulk-owned-btn").addEventListener("click", () => {
  if (!selectedIds.size) return;
  const snaps = [];
  selectedIds.forEach(id => {
    const it = state.items.find(i => i.id === id);
    if (!it || it.checked) return;
    snaps.push(snapStatus(it));
    setOwned(it, true);
  });
  if (!snaps.length) {
    showToast("The selected items are already owned.", "info");
    return;
  }
  const n = snaps.length;
  persist();
  showUndoAction("Marked " + n + (n === 1 ? " item" : " items") + " as owned.", () => {
    snaps.forEach(s => restoreStatus(s));
    persist();
    render();
    updateBulkBar();
  });
  render();
  updateBulkBar();
});

document.getElementById("bulk-cancel-btn").addEventListener("click", () => setBulkMode(false));

document.getElementById("bulk-clear-btn").addEventListener("click", () => {
  selectedIds.clear();
  syncSelectionDom();
  render();
  syncSelectionDom();
  updateBulkBar();
});

document.getElementById("bulk-delete-btn").addEventListener("click", async () => {
  if (!selectedIds.size) return;
  const count = selectedIds.size;
  const ok = await showConfirm("Delete " + count + (count === 1 ? " selected item" : " selected items") + "?", { danger: true, okText: "Delete" });
  if (!ok) return;
  const removed = state.items.filter(i => selectedIds.has(i.id));
  state.items = state.items.filter(i => !selectedIds.has(i.id));
  selectedIds.clear();
  persist();
  render();
  updateBulkBar();
  showUndoToast(count + (count === 1 ? " item deleted." : " items deleted."), removed);
});

function buildActionToast(message, label, onClick, life) {
  const stack = document.getElementById("toast-stack");
  const el = document.createElement("div");
  el.className = "toast info undo-toast";
  el.setAttribute("role", "status");
  const span = document.createElement("span");
  span.textContent = message;
  const btn = document.createElement("button");
  btn.type = "button";
  btn.className = "toast-undo-btn";
  btn.textContent = label;
  el.appendChild(span);
  el.appendChild(btn);
  stack.appendChild(el);
  requestAnimationFrame(() => el.classList.add("show"));
  let done = false;
  let timer = null;
  function finish() {
    if (done) return;
    done = true;
    clearTimeout(timer);
    el.classList.remove("show");
    setTimeout(() => el.remove(), 300);
  }
  timer = setTimeout(finish, life || 6500);
  btn.addEventListener("click", () => {
    if (done) return;
    finish();
    onClick();
  });
  return { dismiss: finish, alive: () => !done };
}

function showUndoAction(message, undoFn, doneMessage, life) {
  return buildActionToast(message, "Undo", () => {
    undoFn();
    showToast(doneMessage || "Undone.", "success");
  }, life);
}

function showUndoToast(message, removedItems, removedSection) {
  return showUndoAction(message, () => {
    if (removedSection && state.sections.indexOf(removedSection) < 0) state.sections.push(removedSection);
    (removedItems || []).forEach(it => state.items.push(it));
    persist();
    render();
    updateBulkBar();
  }, "Restored.");
}

function snapStatus(it) {
  return {
    id: it.id,
    checked: !!it.checked,
    acquiredAt: it.acquiredAt || "",
    condition: it.condition || "",
    conditionAt: it.conditionAt || "",
    enabled: !!it.enabled,
    inStock: it.inStock,
    providerStock: (it.providers || []).map(p => p.inStock),
    purchase: JSON.parse(JSON.stringify(purchaseOf(it)))
  };
}

function restoreStatus(snap) {
  const it = state.items.find(i => i.id === snap.id);
  if (!it) return false;
  it.checked = snap.checked;
  it.acquiredAt = snap.acquiredAt;
  it.condition = snap.condition;
  it.conditionAt = snap.conditionAt;
  it.enabled = snap.enabled;
  it.inStock = snap.inStock;
  (it.providers || []).forEach((p, n) => {
    if (n < snap.providerStock.length) p.inStock = snap.providerStock[n];
  });
  it.purchase = JSON.parse(JSON.stringify(snap.purchase));
  return true;
}

let statusUndo = null;
function offerStatusUndo(item, before, message) {
  let snap = before;
  if (statusUndo && statusUndo.id === item.id && statusUndo.toast.alive()) {
    snap = statusUndo.snap;
    statusUndo.toast.dismiss();
  }
  const toast = showUndoAction(message, () => {
    if (restoreStatus(snap)) {
      persist();
      render();
      updateBulkBar();
    }
  });
  statusUndo = { id: item.id, snap: snap, toast: toast };
}

function statusPhrase(item) {
  return '"' + item.nameEn + '" is now ' + groupLabel(groupOf(item)).toLowerCase() + ".";
}

function daysSince(dateKey) {
  if (!dateKey) return -1;
  const parts = dateKey.split("-");
  const d = new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]));
  if (isNaN(d.getTime())) return -1;
  return Math.floor((new Date() - d) / 86400000);
}

function computeReminders(items) {
  const out = [];
  (items || state.items).forEach(i => {
    if (!i.enabled) return;
    if (!i.checked) {
      const d = daysSince(i.addedAt);
      if (d >= REMINDER_DAYS) out.push({ item: i, kind: "To buy", days: d });
    } else if (i.condition === "repair") {
      const d = daysSince(i.conditionAt || i.acquiredAt);
      if (d >= REMINDER_DAYS) out.push({ item: i, kind: "Needs repair", days: d });
    }
  });
  out.sort((a, b) => b.days - a.days);
  return out;
}

function updateRemindersBadge() {
  const badge = document.getElementById("reminders-count");
  if (!badge) return;
  const n = phase === "ready" ? computeReminders().length : 0;
  badge.textContent = n;
  badge.hidden = n === 0;
  fabAddBtn.classList.toggle("has-alert", n > 0);
}

function openRemindersModal() {
  const list = computeReminders();
  const host = document.getElementById("reminders-list");
  document.getElementById("reminders-sub").textContent = list.length
    ? "Items sitting for " + REMINDER_DAYS + "+ days without a change."
    : "Nothing has been sitting for " + REMINDER_DAYS + "+ days. Nice and current.";
  host.innerHTML = list.map(r =>
    '<div class="reminder-row" data-id="' + escapeAttr(r.item.id) + '">' +
      '<div class="reminder-info">' +
        '<span class="reminder-name">' + escapeHtml(r.item.nameEn) + '</span>' +
        '<span class="reminder-meta">' + escapeHtml(r.kind) + ' · ' + escapeHtml(r.item.category) +
          ' · ' + r.days + ' days</span>' +
      '</div>' +
      '<button type="button" class="btn reminder-show-btn">Show</button>' +
    '</div>').join("");
  host.querySelectorAll(".reminder-show-btn").forEach(btn => {
    btn.addEventListener("click", () => {
      const row = btn.closest(".reminder-row");
      const item = state.items.find(i => i.id === row.dataset.id);
      closeRemindersModal();
      if (item) highlightSection(item.category, true);
    });
  });
  document.getElementById("reminders-bg").classList.add("show");
}
function closeRemindersModal() { document.getElementById("reminders-bg").classList.remove("show"); }

document.getElementById("reminders-btn").addEventListener("click", openRemindersModal);
document.getElementById("reminders-close-btn").addEventListener("click", closeRemindersModal);
document.getElementById("reminders-bg").addEventListener("click", (e) => {
  if (e.target === document.getElementById("reminders-bg")) closeRemindersModal();
});

const HELP_SEEN_KEY = "gearTracker.tipsSeen.v1";
function openHelpModal() { document.getElementById("help-bg").classList.add("show"); }
function closeHelpModal() {
  document.getElementById("help-bg").classList.remove("show");
  try { localStorage.setItem(HELP_SEEN_KEY, "1"); } catch (e) { reportError("help-flag", e); }
}
document.getElementById("help-btn").addEventListener("click", openHelpModal);
document.getElementById("help-close-btn").addEventListener("click", closeHelpModal);
document.getElementById("help-bg").addEventListener("click", (e) => {
  if (e.target === document.getElementById("help-bg")) closeHelpModal();
});
