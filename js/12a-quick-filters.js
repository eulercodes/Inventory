const quickFilters = document.getElementById("quick-filters");
const QF_STATUS = [["tobuy", "To buy"], ["good", "Owned"], ["repair", "Needs repair"], ["replace", "To replace"]];
let qfSignature = "";
let qfTimer = 0;

function qfCommit() {
  view.items.on = true;
  persist();
  render();
}

function qfChip(attr, value, label, pressed, extra) {
  return '<button type="button" class="qf-chip' + (pressed ? " active" : "") + '" ' + attr + '="' + escapeAttr(value) + '" aria-pressed="' + (pressed ? "true" : "false") + '">' +
    escapeHtml(label) + (extra || "") + "</button>";
}

function qfCounts() {
  const counts = {};
  state.items.forEach(i => { counts[i.category] = (counts[i.category] || 0) + 1; });
  return counts;
}

function qfBuild() {
  const f = view.filters;
  const counts = qfCounts();
  const cats = state.sections.length > 1
    ? '<div class="qf-group" role="group" aria-label="Filter by section">' +
        qfChip("data-cat", "", "All sections", !f.categories.length) +
        state.sections.map(s => qfChip("data-cat", s, s, f.categories.indexOf(s) >= 0, ' <span class="qf-count">' + (counts[s] || 0) + "</span>")).join("") +
      "</div>"
    : "";
  const statuses =
    '<div class="qf-group" role="group" aria-label="Filter by status">' +
      QF_STATUS.map(p => qfChip("data-status", p[0], p[1], f.status.indexOf(p[0]) >= 0)).join("") +
      qfChip("data-hide-off", "1", "Hide switched off", !f.showDisabled) +
    "</div>";
  quickFilters.innerHTML =
    '<div class="qf-row">' +
      '<label class="qf-search"><span class="sr-only">Search items</span>' +
        '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" aria-hidden="true"><circle cx="7" cy="7" r="4.5"/><path d="M10.5 10.5 14 14"/></svg>' +
        '<input type="search" id="qf-search" placeholder="Search name, note or section" autocomplete="off" value="' + escapeAttr(f.q) + '">' +
      "</label>" +
      '<div class="seg" role="group" aria-label="Layout">' +
        '<button type="button" class="seg-btn" data-layout="sections" aria-pressed="false">By section</button>' +
        '<button type="button" class="seg-btn" data-layout="combined" aria-pressed="false">One list</button>' +
      "</div>" +
      '<button type="button" class="link-btn qf-clear" data-clear="1" hidden>Clear filters</button>' +
    "</div>" +
    '<div class="qf-chips">' + cats + statuses + "</div>";
}

function qfSync() {
  const f = view.filters;
  quickFilters.querySelectorAll("[data-cat]").forEach(b => {
    const v = b.dataset.cat;
    const on = v === "" ? !f.categories.length : f.categories.indexOf(v) >= 0;
    b.classList.toggle("active", on);
    b.setAttribute("aria-pressed", on ? "true" : "false");
  });
  quickFilters.querySelectorAll("[data-status]").forEach(b => {
    const on = f.status.indexOf(b.dataset.status) >= 0;
    b.classList.toggle("active", on);
    b.setAttribute("aria-pressed", on ? "true" : "false");
  });
  const off = quickFilters.querySelector("[data-hide-off]");
  if (off) {
    off.classList.toggle("active", !f.showDisabled);
    off.setAttribute("aria-pressed", !f.showDisabled ? "true" : "false");
  }
  quickFilters.querySelectorAll("[data-layout]").forEach(b => {
    const on = b.dataset.layout === view.layout;
    b.classList.toggle("active", on);
    b.setAttribute("aria-pressed", on ? "true" : "false");
  });
  const search = document.getElementById("qf-search");
  if (search && document.activeElement !== search && search.value !== f.q) search.value = f.q;
  quickFilters.querySelector(".qf-clear").hidden = !filtersActive();
}

function renderQuickFilters() {
  if (!quickFilters) return;
  if (phase !== "ready" || overviewMode || !state.sections.length) {
    quickFilters.hidden = true;
    quickFilters.innerHTML = "";
    qfSignature = "";
    return;
  }
  quickFilters.hidden = false;
  const counts = qfCounts();
  const signature = JSON.stringify([activeWorkspaceId, state.sections.map(s => [s, counts[s] || 0])]);
  if (signature !== qfSignature || !document.getElementById("qf-search")) {
    const key = document.activeElement && quickFilters.contains(document.activeElement)
      ? (document.activeElement.dataset.cat != null ? "cat:" + document.activeElement.dataset.cat
        : document.activeElement.dataset.status ? "status:" + document.activeElement.dataset.status : "")
      : "";
    qfBuild();
    qfSignature = signature;
    if (key) {
      const sel = key.startsWith("cat:") ? '[data-cat="' + key.slice(4) + '"]' : '[data-status="' + key.slice(7) + '"]';
      const again = quickFilters.querySelector(sel);
      if (again) again.focus({ preventScroll: true });
    }
  }
  qfSync();
}

function qfToggle(list, value) {
  const at = list.indexOf(value);
  if (at >= 0) list.splice(at, 1); else list.push(value);
}

quickFilters.addEventListener("click", (e) => {
  const b = e.target.closest("button");
  if (!b) return;
  if (b.dataset.layout) {
    if (view.layout === b.dataset.layout) return;
    view.layout = b.dataset.layout;
    cardCache.clear();
    persist();
    render();
    return;
  }
  if (b.dataset.cat != null) {
    if (b.dataset.cat === "") view.filters.categories = [];
    else qfToggle(view.filters.categories, b.dataset.cat);
    qfCommit();
  } else if (b.dataset.status) {
    qfToggle(view.filters.status, b.dataset.status);
    qfCommit();
  } else if (b.dataset.hideOff) {
    view.filters.showDisabled = !view.filters.showDisabled;
    qfCommit();
  } else if (b.dataset.clear) {
    clearFilters();
  }
});

quickFilters.addEventListener("input", (e) => {
  if (e.target.id !== "qf-search") return;
  clearTimeout(qfTimer);
  qfTimer = setTimeout(() => {
    view.filters.q = e.target.value.trim();
    qfCommit();
  }, 160);
});

quickFilters.addEventListener("keydown", (e) => {
  if (e.target.id === "qf-search" && e.key === "Escape" && e.target.value) {
    e.preventDefault();
    e.stopPropagation();
    e.target.value = "";
    view.filters.q = "";
    qfCommit();
  }
});
