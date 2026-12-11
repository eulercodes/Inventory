let drag = null;

function startDrag(e, el, info) {
  if (drag || phase !== "ready") return;
  if (e.button != null && e.button !== 0) return;
  e.preventDefault();

  const rect = el.getBoundingClientRect();
  const ph = document.createElement("div");
  ph.className = "drop-placeholder";
  ph.style.height = rect.height + "px";
  el.parentNode.insertBefore(ph, el);

  el.style.width = rect.width + "px";
  el.style.height = rect.height + "px";
  el.style.left = rect.left + "px";
  el.style.top = rect.top + "px";
  el.classList.add("dragging");
  document.body.appendChild(el);
  document.body.classList.add("dragging-now");

  drag = { pointerId: e.pointerId, el: el, ph: ph, info: info, startX: e.clientX, startY: e.clientY, hot: null, moved: false, raf: 0, ex: e.clientX, ey: e.clientY };
  if (info.kind === "item" && grouping) addDropZones();

  if (e.pointerId != null) {
    try { document.body.setPointerCapture(e.pointerId); } catch (err) { reportError("drag-capture", err); }
  }
  window.addEventListener("pointermove", onDragMove, { passive: false });
  window.addEventListener("pointerup", endDrag);
  window.addEventListener("pointercancel", endDrag);
  onDragMove(e);
}

function setHot(el) {
  if (drag.hot === el) return;
  if (drag.hot) drag.hot.classList.remove("hot");
  drag.hot = el;
  if (el) el.classList.add("hot");
}

function insertionPoint(cont, x, y) {
  const kids = Array.from(cont.children).filter(c => c.classList.contains("card"));
  for (let i = 0; i < kids.length; i++) {
    const r = kids[i].getBoundingClientRect();
    if (y < r.top) return kids[i];
    if (y <= r.bottom && x < r.left + r.width / 2) return kids[i];
  }
  return cont.querySelector(":scope > .add-card");
}

function edgeScroll(y) {
  const margin = 80;
  const h = window.innerHeight;
  if (y < margin) window.scrollBy(0, -Math.ceil((margin - y) / 5));
  else if (y > h - margin) window.scrollBy(0, Math.ceil((y - (h - margin)) / 5));
}

function onDragMove(e) {
  if (!drag) return;
  if (e.cancelable) e.preventDefault();
  drag.ex = e.clientX;
  drag.ey = e.clientY;
  const ddx = e.clientX - drag.startX, ddy = e.clientY - drag.startY;
  if (Math.abs(ddx) > 4 || Math.abs(ddy) > 4) drag.moved = true;
  drag.el.style.transform = "translate(" + ddx + "px," + ddy + "px)";
  if (!drag.raf) drag.raf = requestAnimationFrame(() => processDrag(false));
}

function processDrag(skipScroll) {
  if (!drag) return;
  drag.raf = 0;
  const x = drag.ex, y = drag.ey;
  if (!skipScroll) edgeScroll(y);
  const under = document.elementFromPoint(x, y);
  if (!under) return;

  if (drag.info.kind === "item") {
    const raw = under.closest(".grid, .empty-drop, .deck-wrap");
    if (!raw) return;
    if (raw.classList.contains("deck-wrap")) {
      setHot(raw);
      const inner = raw.querySelector(".grid");
      if (inner && (drag.ph.parentNode !== inner || drag.ph.nextSibling)) inner.appendChild(drag.ph);
      return;
    }
    setHot(raw);
    if (raw.classList.contains("empty-drop")) {
      if (drag.ph.parentNode !== raw || drag.ph.nextSibling) raw.appendChild(drag.ph);
    } else {
      const ref = insertionPoint(raw, x, y);
      if (drag.ph.parentNode !== raw || drag.ph.nextSibling !== ref) raw.insertBefore(drag.ph, ref);
    }
  } else {
    const sec = under.closest("#content > .category");
    const content = document.getElementById("content");
    if (sec) {
      const r = sec.getBoundingClientRect();
      const ref = y < r.top + r.height / 2 ? sec : sec.nextElementSibling;
      if (ref !== drag.ph && (drag.ph.parentNode !== content || drag.ph.nextSibling !== ref)) content.insertBefore(drag.ph, ref);
    }
  }
}

function endDrag() {
  if (!drag) return;
  if (drag.raf) {
    cancelAnimationFrame(drag.raf);
    processDrag(true);
  }
  window.removeEventListener("pointermove", onDragMove);
  window.removeEventListener("pointerup", endDrag);
  window.removeEventListener("pointercancel", endDrag);
  const d = drag;
  drag = null;
  if (d.pointerId != null) {
    try { document.body.releasePointerCapture(d.pointerId); } catch (err) { reportError("drag-release", err); }
  }
  document.body.classList.remove("dragging-now");
  if (d.hot) d.hot.classList.remove("hot");

  const cont = d.ph.parentNode;
  let moved = null;

  if (cont && d.moved) {
    if (d.info.kind === "item") {
      let next = d.ph.nextElementSibling;
      while (next && !next.classList.contains("card")) next = next.nextElementSibling;
      moved = commitItemDrop(d.info.item, cont.dataset.section, cont.dataset.group,
                             next ? next.dataset.id : null);
    } else {
      let next = d.ph.nextElementSibling;
      while (next && !next.classList.contains("category")) next = next.nextElementSibling;
      commitSectionDrop(d.info.name, next ? next.dataset.section : null);
    }
  }
  d.ph.remove();
  d.el.remove();
  if (d.info.kind === "item") cardCache.delete(d.info.item.id);
  removeDropZones();
  render();
  if (moved) flashCard(moved);
}

function revealCard(id) {
  requestAnimationFrame(() => {
    const el = document.querySelector('.card[data-id="' + CSS.escape(id) + '"]');
    if (!el) return;
    el.scrollIntoView({ behavior: prefersReducedMotion() ? "auto" : "smooth", block: "center" });
    flashCard(id);
  });
}

function flashCard(id) {
  const el = document.querySelector('.card[data-id="' + id + '"]');
  if (!el) return;
  el.classList.add("just-moved");
  setTimeout(() => el.classList.remove("just-moved"), 1500);
}

function addDropZones() {
  document.querySelectorAll("#content > .category").forEach(sec => {
    const name = sec.dataset.section;
    const have = Array.from(sec.querySelectorAll(".grid")).map(g => g.dataset.group);
    GROUPS.forEach(g => {
      if (have.indexOf(g.key) >= 0) return;
      const zone = document.createElement("div");
      zone.className = "empty-drop";
      zone.dataset.section = name;
      zone.dataset.group = g.key;
      zone.textContent = "Drop here: " + g.label + (STATUS_EMPTY_HINTS[g.key] ? " \u00B7 " + STATUS_EMPTY_HINTS[g.key].replace(/ will show up here\.$/, ".") : "");
      sec.appendChild(zone);
    });
  });
}

function removeDropZones() {
  document.querySelectorAll(".empty-drop").forEach(z => z.remove());
}

function applyGroupToItem(item, key) {
  if (key === "off") {
    if (!item.enabled) return "";
    item.enabled = false;
    return "switched off";
  }
  let note = "";
  if (!item.enabled) { item.enabled = true; note = "switched on, "; }
  if (key === "tobuy") {
    if (!item.checked) return note ? note + "still to buy" : "";
    setOwned(item, false);
    return note + "moved back to To buy";
  }
  setOwned(item, true, { condition: key });
  return note + "marked as " + groupLabel(key).toLowerCase();
}

function reorderManual(item, sectionName, beforeId) {
  const list = state.items
    .filter(i => i.category === sectionName && i.id !== item.id)
    .sort((a, b) => (a.order || 0) - (b.order || 0));
  let idx = beforeId ? list.findIndex(i => i.id === beforeId) : -1;
  if (idx < 0) idx = list.length;
  list.splice(idx, 0, item);
  list.forEach((i, n) => { i.order = n; });
  renumberAll(state.items, state.sections);
}

function commitItemDrop(item, sectionName, groupKey, beforeId) {
  const notes = [];
  if (groupKey && groupKey !== "all" && groupKey !== groupOf(item)) {
    const n = applyGroupToItem(item, groupKey);
    if (n) notes.push(n);
  }
  const from = item.category;
  if (sectionName && sectionName !== from && state.sections.indexOf(sectionName) >= 0) {
    item.category = sectionName;
    notes.push("moved to " + sectionName);
  }
  reorderManual(item, item.category, beforeId);
  if (from !== item.category) renumberSection(from);
  item.pinned = true;
  persist();
  if (notes.length) showToast(item.nameEn + ": " + notes.join(", ") + ".", "info");
  return item.id;
}

function commitSectionDrop(name, beforeName) {
  const rest = state.sections.filter(n => n !== name);
  let idx = beforeName ? rest.indexOf(beforeName) : -1;
  if (idx < 0) idx = rest.length;
  rest.splice(idx, 0, name);
  state.sections = rest;
  if (!isSectionPinned(name)) view.pinnedSections.push(name);
  persist();
}
