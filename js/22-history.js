var HIST = null;
var HIST_LIMIT = 200;
var hkBg = document.getElementById("hotkeys-bg");

function histSnap() {
  const items = new Map();
  state.items.forEach(i => items.set(i.id, JSON.stringify(i)));
  const m = state.meta || {};
  return {
    items: items,
    order: state.items.map(i => i.id),
    sections: JSON.stringify(state.sections || []),
    pm: JSON.stringify(state.paymentMethods || []),
    meta: JSON.stringify({ title: m.title || "", currency: m.currency || "", emoji: m.emoji || "" })
  };
}

function histParse(j) {
  try { return JSON.parse(j); } catch (e) { return {}; }
}

function histChangedKeys(c) {
  const a = histParse(c.before);
  const b = histParse(c.after);
  const keys = [];
  new Set(Object.keys(a).concat(Object.keys(b))).forEach(k => {
    if (JSON.stringify(a[k]) !== JSON.stringify(b[k])) keys.push(k);
  });
  return keys;
}

function histDescribeEdit(c) {
  const b = histParse(c.after);
  const K = histChangedKeys(c);
  const has = k => K.indexOf(k) >= 0;
  const n = '"' + (b.nameEn || "Item") + '"';
  if (has("checked")) return "Marked " + n + (b.checked ? " as owned" : " as to buy");
  if (has("enabled")) return "Switched " + n + (b.enabled ? " on" : " off");
  if (has("category")) return "Moved " + n + " to " + b.category;
  if (has("condition")) return "Set " + n + " to " + (b.condition || "no condition");
  if (has("primaryProviderId")) return "Changed provider of " + n;
  if (has("inStock")) return "Marked " + n + (b.inStock === false ? " out of stock" : " in stock");
  if (has("nameEn") || has("nameFa")) return "Renamed " + n;
  if (has("price")) return "Changed price of " + n;
  if (has("count")) return "Changed quantity of " + n;
  if (has("providers")) return "Edited providers of " + n;
  if (has("purchase")) return "Changed payment method of " + n;
  if (has("extraCosts")) return "Changed extra costs of " + n;
  if (has("discount")) return "Changed discount of " + n;
  if (has("images") || has("img")) return "Changed images of " + n;
  if (has("specs")) return "Changed details of " + n;
  if (has("pinned") && !has("order")) return (b.pinned ? "Marked " + n + " as needed now" : "Unmarked " + n);
  if (has("order") || has("pinned")) return "Reordered " + n;
  return "Edited " + n;
}

function histMultiLabel(list) {
  const sets = list.map(histChangedKeys);
  const all = k => sets.every(K => K.indexOf(k) >= 0);
  const n = list.length;
  if (all("checked")) return "Changed owned status of " + n + " items";
  if (all("category")) return "Moved " + n + " items";
  if (all("enabled")) return "Switched " + n + " items";
  if (sets.every(K => K.every(k => k === "order" || k === "pinned"))) return "Reordered items";
  return "Changed " + n + " items";
}

function histLabel(entry) {
  const added = [];
  const removed = [];
  let edited = [];
  entry.changes.forEach(c => {
    if (c.before === null) added.push(histParse(c.after).nameEn || "Item");
    else if (c.after === null) removed.push(histParse(c.before).nameEn || "Item");
    else edited.push(c);
  });
  const parts = [];
  let secPart = "";
  let secRemovedCount = 0;
  if (entry.sections) {
    const a = histParse(entry.sections[0]);
    const b = histParse(entry.sections[1]);
    const gone = a.filter(x => b.indexOf(x) < 0);
    const fresh = b.filter(x => a.indexOf(x) < 0);
    if (gone.length === 1 && fresh.length === 1) secPart = 'Renamed section "' + gone[0] + '" to "' + fresh[0] + '"';
    else if (fresh.length && !gone.length) secPart = fresh.length === 1 ? 'Added section "' + fresh[0] + '"' : "Added " + fresh.length + " sections";
    else if (gone.length && !fresh.length) {
      secPart = gone.length === 1 ? 'Deleted section "' + gone[0] + '"' : "Deleted " + gone.length + " sections";
      secRemovedCount = removed.length;
    } else secPart = "Reordered sections";
    if (edited.length && edited.every(c => histChangedKeys(c).indexOf("category") >= 0)) edited = [];
  }
  if (secPart) parts.push(secPart + (secRemovedCount ? " with " + secRemovedCount + (secRemovedCount === 1 ? " item" : " items") : ""));
  if (added.length) parts.push(added.length === 1 ? 'Added "' + added[0] + '"' : "Added " + added.length + " items");
  if (removed.length && !secRemovedCount) parts.push(removed.length === 1 ? 'Deleted "' + removed[0] + '"' : "Deleted " + removed.length + " items");
  if (edited.length === 1) parts.push(histDescribeEdit(edited[0]));
  else if (edited.length > 1) parts.push(histMultiLabel(edited));
  if (entry.pm) parts.push("Payment methods changed");
  if (entry.meta) parts.push("Tracker details changed");
  if (!parts.length) parts.push("Reordered items");
  return parts.join(", ");
}

function histIsEmpty(e) {
  return !e.changes.length &&
    e.orderBefore.join("\u0001") === e.orderAfter.join("\u0001") &&
    !(e.sections && e.sections[0] !== e.sections[1]) &&
    !(e.pm && e.pm[0] !== e.pm[1]) &&
    !(e.meta && e.meta[0] !== e.meta[1]);
}

function histMergeable(e) {
  return !e.sections && !e.pm && !e.meta && e.changes.every(c => c.before !== null && c.after !== null);
}

function histMerge(last, entry) {
  const map = new Map(last.changes.map(c => [c.id, c]));
  entry.changes.forEach(c => {
    const prev = map.get(c.id);
    if (prev) prev.after = c.after;
    else {
      const copy = { id: c.id, before: c.before, after: c.after };
      last.changes.push(copy);
      map.set(c.id, copy);
    }
  });
  last.changes = last.changes.filter(c => c.before !== c.after);
  last.orderAfter = entry.orderAfter;
  last.time = entry.time;
  last.label = histLabel(last);
}

function histSchedule() {
  if (!HIST || HIST.mute || phase !== "ready") return;
  clearTimeout(HIST.timer);
  HIST.timer = setTimeout(histCommit, 300);
}

function histCommit() {
  if (!HIST) return;
  clearTimeout(HIST.timer);
  HIST.timer = 0;
  if (phase !== "ready") return;
  const now = histSnap();
  const base = HIST.base;
  const changes = [];
  now.items.forEach((json, id) => {
    const b = base.items.get(id);
    if (b !== json) changes.push({ id: id, before: b === undefined ? null : b, after: json });
  });
  base.items.forEach((json, id) => {
    if (!now.items.has(id)) changes.push({ id: id, before: json, after: null });
  });
  const secChanged = base.sections !== now.sections;
  const pmChanged = base.pm !== now.pm;
  const metaChanged = base.meta !== now.meta && !!histParse(base.meta).title;
  const orderChanged =
    base.order.filter(id => now.items.has(id)).join("\u0001") !== now.order.filter(id => base.items.has(id)).join("\u0001");
  HIST.base = now;
  if (!changes.length && !secChanged && !pmChanged && !metaChanged && !orderChanged) return;
  const entry = {
    time: Date.now(),
    changes: changes,
    orderBefore: base.order,
    orderAfter: now.order,
    sections: secChanged ? [base.sections, now.sections] : null,
    pm: pmChanged ? [base.pm, now.pm] : null,
    meta: metaChanged ? [base.meta, now.meta] : null
  };
  entry.label = histLabel(entry);
  const last = HIST.undo[HIST.undo.length - 1];
  HIST.redo.length = 0;
  if (last && histMergeable(last) && histMergeable(entry) && last.label === entry.label && entry.time - last.time < 1500) {
    histMerge(last, entry);
    if (histIsEmpty(last)) HIST.undo.pop();
  } else {
    HIST.undo.push(entry);
    if (HIST.undo.length > HIST_LIMIT) HIST.undo.shift();
  }
  histRefreshUI();
}

function histReset() {
  if (!HIST) return;
  clearTimeout(HIST.timer);
  HIST.timer = 0;
  HIST.base = histSnap();
  HIST.undo = [];
  HIST.redo = [];
  histRefreshUI();
}

function histApplyEntry(entry, dir) {
  const undo = dir === "undo";
  entry.changes.forEach(c => {
    const target = undo ? c.before : c.after;
    const at = state.items.findIndex(i => i.id === c.id);
    if (target === null) {
      if (at >= 0) state.items.splice(at, 1);
      selectedIds.delete(c.id);
    } else {
      const obj = JSON.parse(target);
      if (at >= 0) state.items[at] = obj;
      else state.items.push(obj);
    }
  });
  const order = undo ? entry.orderBefore : entry.orderAfter;
  const pos = new Map(order.map((id, n) => [id, n]));
  state.items.sort((a, b) => (pos.has(a.id) ? pos.get(a.id) : 1e9) - (pos.has(b.id) ? pos.get(b.id) : 1e9));
  if (entry.sections) state.sections = JSON.parse(entry.sections[undo ? 0 : 1]);
  if (entry.pm) state.paymentMethods = JSON.parse(entry.pm[undo ? 0 : 1]);
  if (entry.meta) {
    Object.assign(state.meta, JSON.parse(entry.meta[undo ? 0 : 1]));
    applyBranding();
  }
}

function histStep(dir) {
  const from = dir === "undo" ? HIST.undo : HIST.redo;
  const to = dir === "undo" ? HIST.redo : HIST.undo;
  const entry = from.pop();
  if (!entry) return null;
  histApplyEntry(entry, dir);
  to.push(entry);
  return entry;
}

function histFinish() {
  HIST.mute = true;
  try { persist(); } finally { HIST.mute = false; }
  HIST.base = histSnap();
  cardCache.clear();
  metricCache.clear();
  render();
  updateBulkBar();
  histRefreshUI();
}

function histFlush() {
  if (HIST && HIST.timer) histCommit();
}

function histToast(message, label, fn) {
  if (HIST.toast && HIST.toast.alive()) HIST.toast.dismiss();
  HIST.toast = buildActionToast(message, label, fn);
}

function histUndo() {
  if (!HIST || phase !== "ready") return;
  histFlush();
  const entry = histStep("undo");
  if (!entry) { showToast("Nothing to undo.", "info"); return; }
  histFinish();
  histToast("Undid: " + entry.label, "Redo", histRedo);
}

function histRedo() {
  if (!HIST || phase !== "ready") return;
  histFlush();
  const entry = histStep("redo");
  if (!entry) { showToast("Nothing to redo.", "info"); return; }
  histFinish();
  histToast("Redid: " + entry.label, "Undo", histUndo);
}

function histUndoTo(index) {
  histFlush();
  let last = null;
  while (HIST.undo.length > index) {
    const e = histStep("undo");
    if (!e) break;
    last = e;
  }
  if (!last) return;
  histFinish();
  showToast("Went back to before: " + last.label, "success");
}

function histRedoTo(index) {
  histFlush();
  let last = null;
  while (HIST.redo.length > index) {
    const e = histStep("redo");
    if (!e) break;
    last = e;
  }
  if (!last) return;
  histFinish();
  showToast("Restored up to: " + last.label, "success");
}

function histTimeText(t) {
  return new Date(t).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", second: "2-digit" });
}

function histRenderList() {
  const list = document.getElementById("hist-list");
  if (!list || !HIST) return;
  histFlush();
  list.innerHTML = "";
  const chron = HIST.undo.map((e, i) => ({ e: e, applied: true, idx: i }))
    .concat(HIST.redo.slice().reverse().map((e, k) => ({ e: e, applied: false, idx: HIST.redo.length - 1 - k })));
  chron.reverse().forEach(row => {
    const li = document.createElement("li");
    li.className = "hist-row" + (row.applied ? "" : " undone");
    const time = document.createElement("span");
    time.className = "hist-time";
    time.textContent = histTimeText(row.e.time);
    const label = document.createElement("span");
    label.className = "hist-label";
    label.textContent = row.e.label;
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "btn";
    btn.textContent = row.applied ? "Go back before this" : "Redo to here";
    btn.addEventListener("click", () => {
      if (row.applied) histUndoTo(row.idx);
      else histRedoTo(row.idx);
    });
    li.appendChild(time);
    li.appendChild(label);
    li.appendChild(btn);
    list.appendChild(li);
  });
  document.getElementById("hist-undo").disabled = !HIST.undo.length;
  document.getElementById("hist-redo").disabled = !HIST.redo.length;
  document.getElementById("hist-clear").disabled = !HIST.undo.length && !HIST.redo.length;
}

function histRefreshUI() {
  if (hkBg && hkBg.classList.contains("show")) histRenderList();
}

var hoverCardEl = null;
document.addEventListener("mouseover", (e) => {
  const c = e.target && e.target.closest ? e.target.closest(".card") : null;
  if (c) hoverCardEl = c;
});

function hkTargetCard() {
  const a = document.activeElement;
  let c = a && a.closest ? a.closest(".card") : null;
  if (!c && hoverCardEl && document.body.contains(hoverCardEl) && hoverCardEl.matches(":hover")) c = hoverCardEl;
  return c;
}

function hkCardClick(selector, whatFor) {
  const c = hkTargetCard();
  if (!c) { showToast("Point at a card, or Tab to one, first.", "info"); return; }
  const el = c.querySelector(selector);
  if (!el) { showToast("That isn't available on this card" + (whatFor ? " (" + whatFor + ")" : "") + ".", "info"); return; }
  el.click();
}

function hkClickById(id) {
  const el = document.getElementById(id);
  if (el && !el.hidden) el.click();
}

function hkJumpSection(dir) {
  const secs = Array.from(document.querySelectorAll("#content > .category"));
  let target = null;
  if (dir > 0) target = secs.find(x => x.getBoundingClientRect().top > 80) || null;
  else {
    for (let i = secs.length - 1; i >= 0; i--) {
      if (secs[i].getBoundingClientRect().top < -10) { target = secs[i]; break; }
    }
  }
  if (target) target.scrollIntoView({ behavior: prefersReducedMotion() ? "auto" : "smooth", block: "start" });
}
