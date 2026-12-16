const CAL_SVG =
  '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" aria-hidden="true">' +
  '<rect x="2" y="3.5" width="12" height="10.5" rx="2"/><path d="M2 6.8h12M5.5 2v3M10.5 2v3"/></svg>';

function cardMetaInner(item) {
  if (!item.checked) {
    return '<span class="acq-date pending">' + CAL_SVG + 'Not acquired yet</span>';
  }
  const date = item.acquiredAt
    ? '<span class="acq-date" title="Acquired on ' + escapeAttr(prettyDate(item.acquiredAt)) + '">' +
        CAL_SVG + escapeHtml(prettyDate(item.acquiredAt)) + '</span>'
    : '<span class="acq-date pending">' + CAL_SVG + 'Date not recorded</span>';
  return date;
}

function cardStatusRowHtml(item) {
  return purchaseToggleHtml(item) + (item.checked ? statusChipHtml(item) : stockChipHtml(item));
}

function cardFlagsHtml(item) {
  const flags = [];
  const pu = purchaseOf(item);
  if (!item.enabled) flags.push({ label: "Switched off", html: '<span class="flag flag-off">Switched off</span>' });
  if (item.checked && item.condition === "repair") flags.push({ label: "Needs repair", html: '<span class="flag flag-warning">' + FLAG_WARN_SVG + 'Needs repair</span>' });
  if (item.checked && item.condition === "replace") flags.push({ label: "To replace", html: '<span class="flag flag-danger">' + FLAG_WARN_SVG + 'To replace</span>' });
  if (!item.checked && item.inStock === false) flags.push({ label: "Out of stock", html: '<span class="flag flag-warning">' + FLAG_WARN_SVG + 'Out of stock</span>' });
  if (!item.checked && !(Number(item.price) > 0)) flags.push({ label: "No price", html: '<span class="flag flag-warning">' + FLAG_WARN_SVG + 'No price</span>' });
  if ((pu.bnpl || []).length) flags.push({ label: "Instalments", html: '<span class="flag flag-info">Instalments</span>' });
  const limit = view.layout === "combined" ? 1 : 2;
  const shown = flags.slice(0, limit).map(f => f.html);
  const hidden = flags.slice(limit);
  if (view.layout === "combined") shown.unshift('<span class="flag flag-cat" title="Section">' + escapeHtml(item.category) + "</span>");
  if (hidden.length) {
    const names = hidden.map(f => f.label).join(", ");
    shown.push('<span class="flag flag-more" role="img" title="' + escapeAttr(names) + '" aria-label="' + hidden.length + ' more: ' + escapeAttr(names) + '">+' + hidden.length + '</span>');
  }
  return shown.join("");
}

const STATUS_ICON_PATHS = {
  good: '<circle cx="8" cy="8" r="6"/><path d="M5.2 8.2l1.9 1.9 3.7-3.9"/>',
  owned: '<circle cx="8" cy="8" r="6"/><path d="M5.2 8.2l1.9 1.9 3.7-3.9"/>',
  instock: '<circle cx="8" cy="8" r="6"/><path d="M5.2 8.2l1.9 1.9 3.7-3.9"/>',
  repair: '<path d="M8 2.2L14.2 13H1.8z"/><path d="M8 6.6v3M8 11.6v.1"/>',
  replace: '<path d="M13 8a5 5 0 1 1-1.5-3.6"/><path d="M13 2.5v3h-3"/>',
  tobuy: '<path d="M1.8 2.5h2l1.5 7.5h6.4l1.3-5H4.4"/><circle cx="6.3" cy="13" r=".9"/><circle cx="11" cy="13" r=".9"/>',
  outstock: '<circle cx="8" cy="8" r="6"/><path d="M5.8 5.8l4.4 4.4M10.2 5.8l-4.4 4.4"/>',
  off: '<path d="M8 2v5.5"/><path d="M4.6 4.4a5 5 0 1 0 6.8 0"/>'
};

function statusIconHtml(key) {
  return '<svg class="sicon" viewBox="0 0 16 16" aria-hidden="true">' + (STATUS_ICON_PATHS[key] || "") + '</svg>';
}

function statusChipHtml(item) {
  const key = item.condition || "good";
  return '<button type="button" class="status-chip ' + key + '" ' +
    'title="Condition; click to change">' +
    statusIconHtml(key) + escapeHtml(conditionLabel(key)) + '</button>';
}

function ownChipState(item) {
  const owned = !!item.checked;
  const action = "Click to mark as " + (owned ? "to buy" : "owned");
  if (!item.enabled) {
    return { cls: "off", label: "Off", title: "Switched off (" + (owned ? "owned" : "to buy") + "). " + action };
  }
  return { cls: owned ? "owned" : "tobuy", label: owned ? "Owned" : "To buy", title: action };
}

function ownChipHtml(item) {
  const s = ownChipState(item);
  return '<button type="button" class="status-chip own-chip ' + s.cls + '" title="' + escapeAttr(s.title) + '">' +
    statusIconHtml(s.cls) + s.label + '</button>';
}

function stockChipHtml(item) {
  const inStock = item.inStock !== false;
  return '<button type="button" class="status-chip ' + (inStock ? "instock" : "tobuy") + '" ' +
    'title="Click to mark ' + (inStock ? "out of stock" : "in stock") + '">' +
    statusIconHtml(inStock ? "instock" : "outstock") + (inStock ? "In stock" : "Out of stock") + '</button>';
}

function purchaseToggleHtml(item) {
  const pu = purchaseOf(item);
  const hasBnpl = (pu.bnpl || []).length > 0;
  const isCash = pu.cash !== false || !hasBnpl;
  const label = isCash ? "Cash" : "BNPL";
  return '<button type="button" class="status-chip purchase-toggle ' + (isCash ? "cash" : "bnpl") + '" ' +
    'title="Click to switch payment method">' +
    '<span class="dot"></span>' + escapeHtml(label) + '</button>';
}

function purchaseRowInnerHtml(item, expanded) {
  const pu = purchaseOf(item);
  const hasBnpl = (pu.bnpl || []).length > 0;
  const isCash = pu.cash !== false || !hasBnpl;
  if (isCash) return "";
  const tags = [];
  (pu.bnpl || []).forEach(id => {
    const m = paymentMethodById(id);
    if (!m) return;
    tags.push('<span class="purchase-tag" title="' + escapeAttr(m.name) + '">' +
      (m.logoUrl ? '<img src="' + escapeAttr(m.logoUrl) + '" alt="" referrerpolicy="no-referrer" onerror="this.remove();">' : "") +
      escapeHtml(m.name) + '</span>');
  });
  if (tags.length > 2) {
    if (expanded) {
      return tags.join("") +
        '<button type="button" class="purchase-expand-toggle" data-action="collapse">Show less</button>';
    }
    return tags[0] +
      '<button type="button" class="purchase-expand-toggle" data-action="expand">+' + (tags.length - 1) + ' more</button>';
  }
  return tags.join("");
}

function purchaseRowHtml(item, expanded) {
  return '<div class="purchase-row">' + purchaseRowInnerHtml(item, expanded) + '</div>';
}

const PENCIL_SVG =
  '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
  '<path d="M11.2 2.3a1.6 1.6 0 0 1 2.3 2.3L5.4 12.7l-3.1.8.8-3.1z"/></svg>';

function loadReason() {
  const r = lastFetch || {};
  switch (r.reason) {
    case "file":    return "Browsers don't let a page that was opened straight from a folder read the file next to it on its own.";
    case "missing": return JSON_FILENAME + " wasn't found next to this page.";
    case "invalid": return JSON_FILENAME + " couldn't be read (" + r.detail + ").";
    default:        return "The page couldn't load " + JSON_FILENAME + " automatically.";
  }
}

function loadScreenHtml() {
  const why = loadReason();
  const how = CAN_LINK
    ? "Pick " + JSON_FILENAME + " once and every change you make is saved straight back to it."
    : BROWSER.name + " can't link files, so load " + JSON_FILENAME + " with Import. Use Save changes to download an updated copy when you're done.";
  return '<h2>Load your list</h2>' +
    '<p>' + escapeHtml(why) + '</p>' +
    '<p>' + escapeHtml(how) + '</p>' +
    (pendingHandle
      ? '<p>' + escapeHtml("This browser still remembers " + pendingHandle.name + "; one click restores access without picking it again.") + '</p>'
      : '') +
    '<div class="row">' +
      (pendingHandle
        ? '<button type="button" class="btn primary" id="load-reconnect">Reconnect to ' + escapeHtml(pendingHandle.name) + '</button>'
        : '') +
      '<button type="button" class="btn' + (pendingHandle ? '' : ' primary') + '" id="load-primary">' +
        (CAN_LINK ? "Link " : "Import ") + JSON_FILENAME + '</button>' +
      '<button type="button" class="btn" id="load-empty">Create a new list</button>' +
    '</div>';
}

function render() {
  const container = document.getElementById("content");
  container.innerHTML = "";
  addCardObserver.disconnect();
  emptyGridObserver.disconnect();
  const editBtn = document.getElementById("title-edit-btn");
  if (editBtn) editBtn.hidden = phase !== "ready";

  renderSidebar();
  if (phase === "ready" && overviewMode) {
    renderOverview(container);
    updateTotals();
    return;
  }
  if (phase !== "ready") {
    const box = document.createElement("div");
    box.className = "empty-state";
    if (phase === "loading") {
      box.innerHTML = "<h2>Loading " + JSON_FILENAME + "…</h2>";
    } else {
      box.innerHTML = loadScreenHtml();
      box.querySelector("#load-primary").addEventListener("click", onLinkButton);
      box.querySelector("#load-empty").addEventListener("click", () => openSetup("name", { fresh: true }));
      const reconnectBtn = box.querySelector("#load-reconnect");
      if (reconnectBtn) reconnectBtn.addEventListener("click", reconnectPendingHandle);
    }
    container.appendChild(box);
    updateTotals();
    return;
  }

  const layout = computeLayout();
  renderQuickFilters();
  if (!state.items.length && state.sections.length) {
    const hint = document.createElement("div");
    hint.className = "ob-hint";
    hint.innerHTML = '<strong>Next: add your first item.</strong> Use the Add item tile below, the + button, or press N.';
    container.appendChild(hint);
  }

  if (!state.sections.length) {
    const empty = document.createElement("div");
    empty.className = "empty-state onboarding";
    empty.innerHTML =
      '<h2>Start your first list</h2>' +
      '<p class="ob-lead">Three quick steps. You can change everything later.</p>' +
      '<ol class="ob-steps">' +
        '<li class="current"><span class="ob-num" aria-hidden="true">1</span><span><strong>Create a section</strong><span class="ob-text">Sections group items, for example Camping, Kitchen or Tools.</span></span></li>' +
        '<li><span class="ob-num" aria-hidden="true">2</span><span><strong>Add your first item</strong><span class="ob-text">Only a name is needed. Price, photos and shops can come later.</span></span></li>' +
        '<li><span class="ob-num" aria-hidden="true">3</span><span><strong>Mark it as owned</strong><span class="ob-text">Use the To buy chip on a card when you have it. Totals update for you.</span></span></li>' +
      '</ol>' +
      '<div class="row"><button type="button" class="btn primary" id="ob-add-section">+ Add a section</button></div>' +
      '<p class="ob-more">Already have a file? Open the + menu and choose Import JSON. Tips are under Tips &amp; help.</p>';
    empty.querySelector("#ob-add-section").addEventListener("click", () => openSectionModal(null));
    container.appendChild(empty);
    updateTotals();
    updateFilterBar();
    return;
  }

  const nothingShown = !layout.length || (layout.length === 1 && layout[0].combined && !layout[0].items.length && filtersActive());
  if (nothingShown) {
    const empty = document.createElement("div");
    empty.className = "empty-state";
    empty.innerHTML =
      '<h2>Nothing matches the filters</h2>' +
      '<p>No item matches the current search and filters. Clear them to get your items back.</p>' +
      '<div class="row"><button type="button" class="btn primary">Clear filters</button></div>';
    empty.querySelector("button").addEventListener("click", clearFilters);
    container.appendChild(empty);
  } else {
    layout.forEach(entry => container.appendChild(buildSection(entry)));
  }

  container.appendChild(buildAddSectionPanel());
  pruneCardCache();
  updateTotals();
  updateFilterBar();
  updateCollapseAllButton();
}

function buildCombinedHeader(section, entry) {
  section.dataset.combined = "1";
  section.innerHTML =
    '<div class="category-header">' +
      '<h2>All items</h2>' +
      '<span class="category-meta">' + combinedMetaHtml(entry.hidden) + '</span>' +
    '</div>';
}

function buildSection(entry) {
  const name = entry.name;
  const section = document.createElement("section");
  section.className = "category";
  section.dataset.section = name;
  section.dataset.hidden = String(entry.hidden || 0);
  const colorIdx = Math.max(0, state.sections.indexOf(name)) % 6;
  section.style.setProperty("--sec", "var(--c" + (colorIdx + 1) + ")");
  if (entry.combined) buildCombinedHeader(section, entry);
  else section.innerHTML =
    '<div class="category-header">' +
      '<button type="button" class="drag-handle section-handle" title="Drag to move this section." aria-label="Move section ' +
        escapeAttr(name) + '">' + GRIP_SVG + '</button>' +
      '<h2>' + escapeHtml(name) + '</h2>' +
      (isSectionPinned(name)
        ? '<button type="button" class="pin-badge section-pin" title="Placed by hand. Click to let sorting move it again." aria-label="Release section">' + PIN_SVG + '</button>'
        : '') +
      '<button type="button" class="pill-btn pill-icon section-edit" title="Rename or delete this section" aria-label="Edit section ' +
        escapeAttr(name) + '">' + PENCIL_SVG + '</button>' +
      '<span class="category-meta">' + sectionMetaHtml(name, entry.hidden) + '</span>' +
    '</div>';

  if (!entry.combined) {
    section.querySelector(".section-edit").addEventListener("click", () => openSectionModal(name));
    const secHandle = section.querySelector(".section-handle");
    secHandle.addEventListener("pointerdown", (e) => startDrag(e, section, { kind: "section", name: name }));
    const spin = section.querySelector(".pin-badge");
    if (spin) spin.addEventListener("click", () => {
      view.pinnedSections = view.pinnedSections.filter(n => n !== name);
      persist();
      render();
    });
  }

  let groups = entry.groups.slice();
  let addIdx = -1;
  if (grouping) {
    addIdx = groups.findIndex(g => g.key === "tobuy");
    if (addIdx === -1) {
      const def = GROUPS.find(g => g.key === "tobuy");
      groups = [{ key: def.key, label: def.label, color: def.color, items: [] }].concat(groups);
      addIdx = 0;
    }
  } else if (groups.length) {
    addIdx = 0;
  }

  groups.forEach((g, gi) => {
    const grid = document.createElement("div");
    grid.className = "grid" + (g.label ? " sub-group" : "");
    grid.dataset.section = name;
    grid.dataset.group = g.key;
    g.items.forEach(item => grid.appendChild(buildCard(item)));
    const emptyHint = (!g.items.length && g.key !== "off") ? makeEmptyHint(entry, g) : null;
    if (gi === addIdx) {
      grid.appendChild(buildAddCard(name));
      trackAddCardHeight(grid);
    }

    if (g.key === "off") {
      const wrap = buildDeckWrap(grid, g.items);
      wrap.dataset.section = name;
      wrap.dataset.group = g.key;
      section.appendChild(wrap);
    } else if (g.label) {
      const block = document.createElement("div");
      block.className = "sub-block open";
      block.dataset.section = name;
      block.dataset.group = g.key;

      const head = document.createElement("button");
      head.type = "button";
      head.className = "sub-head sub-toggle";
      head.style.setProperty("--sub", g.color);
      head.setAttribute("aria-expanded", "true");
      head.innerHTML = '<span class="sub-dot"></span>' + escapeHtml(g.label) +
        '<span class="sub-count">' + g.items.length + '</span><span class="sub-line"></span>' +
        CHEV_SVG.replace('class="chev"', 'class="sub-chev"');
      head.addEventListener("click", () => toggleSubBlock(block));

      block.appendChild(head);
      if (emptyHint) block.appendChild(emptyHint);
      block.appendChild(grid);
      section.appendChild(block);
    } else {
      if (emptyHint) section.appendChild(emptyHint);
      section.appendChild(grid);
    }
  });

  return section;
}

const STATUS_EMPTY_HINTS = {
  tobuy: "Things you still need to buy will show up here.",
  good: "Items you own and that work well will show up here.",
  repair: "Items that need fixing will show up here.",
  replace: "Items that are worn out and due for replacing will show up here.",
  off: "Items you keep on the list but leave out of the totals will show up here."
};

function makeEmptyHint(entry, group) {
  const el = document.createElement("div");
  el.className = "section-empty";
  let text;
  if (entry.hidden > 0 && !entry.items.length) {
    text = entry.hidden + (entry.hidden === 1 ? " item is" : " items are") + " hidden by the current filters.";
  } else if (group.key !== "all" && STATUS_EMPTY_HINTS[group.key]) {
    text = STATUS_EMPTY_HINTS[group.key];
  } else {
    text = "Nothing in this section yet. Add what belongs to \u201C" + entry.name + "\u201D, then mark each item To buy or Owned.";
  }
  el.textContent = text;
  return el;
}

function buildDeckWrap(grid, items) {
  const wrap = document.createElement("div");
  wrap.className = "deck-wrap";
  wrap.tabIndex = 0;

  const names = items.slice(0, 3).map(i => i.nameEn || "Unnamed").join(", ") +
    (items.length > 3 ? ", +" + (items.length - 3) + " more" : "");

  const face = document.createElement("button");
  face.type = "button";
  face.className = "deck-face";
  face.setAttribute("aria-expanded", "false");
  face.title = "Switched off; click to expand";
  face.innerHTML =
    '<span class="deck-fan" aria-hidden="true"><i></i><i></i><i></i></span>' +
    '<span class="deck-info">' +
      '<span class="deck-names">' + escapeHtml(names) + '</span>' +
      '<div class="deck-hint">Click to expand</div>' +
    '</span>' +
    CHEV_SVG.replace('class="chev"', 'class="deck-chev"');

  const hintEl = face.querySelector(".deck-hint");
  face.addEventListener("click", () => {
    const open = wrap.classList.toggle("open");
    face.setAttribute("aria-expanded", String(open));
    face.title = open ? "Switched off; click to collapse" : "Switched off; click to expand";
    hintEl.textContent = open ? "Click to collapse" : "Click to expand";
    updateCollapseAllButton();
  });

  wrap.appendChild(face);
  wrap.appendChild(grid);
  return wrap;
}

function toggleSubBlock(block) {
  const open = block.classList.toggle("open");
  block.querySelector(".sub-toggle").setAttribute("aria-expanded", String(open));
  updateCollapseAllButton();
}

function allSubBlocks() {
  return Array.from(document.querySelectorAll("#content .sub-block, #content .deck-wrap"));
}

function updateCollapseAllButton() {
  const btn = document.getElementById("collapse-all-btn");
  if (!btn) return;
  const blocks = allSubBlocks();
  const anyOpen = blocks.some(b => b.classList.contains("open"));
  btn.textContent = anyOpen ? "Collapse all" : "Expand all";
}

document.getElementById("collapse-all-btn").addEventListener("click", () => {
  const blocks = allSubBlocks();
  const anyOpen = blocks.some(b => b.classList.contains("open"));
  if (anyOpen) {
    blocks.forEach(b => {
      b.classList.remove("open");
      const t = b.querySelector(".sub-toggle, .deck-face");
      if (t) t.setAttribute("aria-expanded", "false");
      if (b.classList.contains("deck-wrap")) {
        const face = b.querySelector(".deck-face");
        const hint = b.querySelector(".deck-hint");
        if (face) face.title = "Switched off; click to expand";
        if (hint) hint.textContent = "Click to expand";
      }
    });
  } else {
    blocks.forEach(b => {
      const key = b.dataset.group;
      const shouldOpen = view.collapse.groups.indexOf(key) >= 0;
      b.classList.toggle("open", shouldOpen);
      const t = b.querySelector(".sub-toggle, .deck-face");
      if (t) t.setAttribute("aria-expanded", String(shouldOpen));
      if (b.classList.contains("deck-wrap")) {
        const face = b.querySelector(".deck-face");
        const hint = b.querySelector(".deck-hint");
        if (face) face.title = shouldOpen ? "Switched off; click to collapse" : "Switched off; click to expand";
        if (hint) hint.textContent = shouldOpen ? "Click to collapse" : "Click to expand";
      }
    });
  }
  updateCollapseAllButton();
});

function buildCollapseConfigOptions() {
  const html = GROUPS.map(g =>
    '<label class="check"><input type="checkbox" data-collapse-group="' + g.key + '"' +
    (view.collapse.groups.indexOf(g.key) >= 0 ? " checked" : "") + '> ' + escapeHtml(g.label) + '</label>'
  ).join("");
  document.getElementById("collapse-cfg-options").innerHTML = html;
}

document.getElementById("collapse-cfg-options").addEventListener("change", (e) => {
  if (!e.target.matches("input[data-collapse-group]")) return;
  const on = Array.from(document.querySelectorAll("#collapse-cfg-options input[data-collapse-group]:checked"))
    .map(cb => cb.dataset.collapseGroup);
  view.collapse.groups = GROUPS.map(g => g.key).filter(k => on.indexOf(k) >= 0);
  persist();
});
document.getElementById("collapse-cfg-all").addEventListener("click", () => {
  view.collapse.groups = GROUPS.map(g => g.key);
  persist();
  buildCollapseConfigOptions();
});

const addCardObserver = new ResizeObserver((entries) => {
  entries.forEach((en) => {
    const card = en.target;
    if (!card.isConnected) { addCardObserver.unobserve(card); return; }
    const add = card.parentElement && card.parentElement.querySelector(":scope > .add-card");
    if (add) add.style.minHeight = card.offsetHeight + "px";
  });
});

const emptyGridObserver = new ResizeObserver((entries) => {
  entries.forEach((en) => {
    const grid = en.target;
    if (!grid.isConnected) { emptyGridObserver.unobserve(grid); return; }
    const width = String(Math.round(en.contentRect.width));
    if (width === "0" || width === grid.dataset.measuredWidth) return;
    grid.dataset.measuredWidth = width;
    matchBlankCardHeight(grid);
  });
});

const blankHeightCache = new Map();

function matchBlankCardHeight(grid) {
  const add = grid.querySelector(":scope > .add-card");
  if (!add) return;
  const hKey = grid.dataset.measuredWidth + "|" + currency() + "|" + document.body.classList.contains("bulk-mode");
  const known = blankHeightCache.get(hKey);
  if (known) { add.style.minHeight = known + "px"; return; }
  const sample = buildCardFresh({
    id: "sample", category: "", nameEn: "Sample", nameFa: "", price: 0, count: 1, img: "", shop: "",
    checked: false, enabled: true, acquiredAt: "", condition: "", order: 0, pinned: false, inStock: true,
    addedAt: "", conditionAt: "", extraCosts: [], specs: blankSpecs(), extra: {}
  });
  sample.style.visibility = "hidden";
  grid.insertBefore(sample, grid.firstChild);
  const height = sample.offsetHeight;
  sample.remove();
  if (height) {
    blankHeightCache.set(hKey, height);
    add.style.minHeight = height + "px";
  }
}

function trackAddCardHeight(grid) {
  const cards = grid.querySelectorAll(":scope > .card");
  if (cards.length) addCardObserver.observe(cards[cards.length - 1]);
  else emptyGridObserver.observe(grid);
}

function buildAddCard(sectionName) {
  const btn = document.createElement("button");
  btn.type = "button";
  btn.className = "add-card";
  const target = sectionName || (view.filters.categories.length === 1 ? view.filters.categories[0] : defaultSectionName());
  btn.title = 'Add an item to "' + target + '"';
  btn.innerHTML = '<span class="plus">+</span><span>Add item</span>';
  btn.addEventListener("click", () => openModalForAdd(target));
  return btn;
}

function buildAddSectionPanel() {
  const btn = document.createElement("button");
  btn.type = "button";
  btn.className = "add-section-panel";
  btn.innerHTML = '<span class="plus">+</span><span>Add New Section</span>';
  btn.addEventListener("click", () => openSectionModal(null));
  return btn;
}

const VALUE_ITEM_SORTS = ["price", "total", "qty", "extra"];

function layoutDependsOnValues() {
  return (view.items.on && (VALUE_ITEM_SORTS.indexOf(view.items.sort) >= 0 || filtersActive())) ||
    (view.sections.on && view.sections.sort === "total");
}

let relayoutTimer = null;
function scheduleRelayout() {
  if (!layoutDependsOnValues()) return;
  clearTimeout(relayoutTimer);
  relayoutTimer = setTimeout(() => { if (phase === "ready" && !drag) render(); }, 700);
}

function highlightSection(name, scroll) {
  const el = findSectionEl(name);
  if (!el) return;
  if (scroll) el.scrollIntoView({ behavior: prefersReducedMotion() ? "auto" : "smooth", block: "start" });
  el.classList.remove("flash");
  void el.offsetWidth;
  el.classList.add("flash");
  setTimeout(() => el.classList.remove("flash"), 1700);
}
