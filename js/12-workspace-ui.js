const wsBg = document.getElementById("ws-bg");
const wsMoveBg = document.getElementById("ws-move-bg");
const migrateBg = document.getElementById("migrate-bg");
let wsEditingId = null;
let wsMoveIds = null;
let migrationBackup = null;

function workspaceLabel(ws) {
  return (ws.emoji ? ws.emoji + " " : "") + ws.name;
}

function renderSidebar() {
  const list = document.getElementById("ws-list");
  if (!list) return;
  const focused = document.activeElement;
  const focusKey = focused && list.contains(focused)
    ? (focused.dataset.ws ? "ws:" + focused.dataset.ws : (focused.dataset.wsEdit ? "edit:" + focused.dataset.wsEdit : ""))
    : "";
  list.innerHTML = workspaces.map(ws => {
    const items = workspaceItems(ws);
    const active = !overviewMode && ws.id === activeWorkspaceId;
    return '<li class="ws-row">' +
      '<button type="button" class="ws-link' + (active ? " active" : "") + '" data-ws="' + escapeAttr(ws.id) + '"' +
        (active ? ' aria-current="page"' : "") + ">" +
        '<span class="ws-mark" aria-hidden="true">' + escapeHtml(ws.emoji || (ws.name.trim()[0] || "W").toUpperCase()) + "</span>" +
        '<span class="ws-name">' + escapeHtml(ws.name) + "</span>" +
        '<span class="ws-count">' + items.length + "</span>" +
      "</button>" +
      '<button type="button" class="icon-btn ws-edit" data-ws-edit="' + escapeAttr(ws.id) + '" aria-label="Edit workspace ' + escapeAttr(ws.name) + '" title="Edit workspace">' + PENCIL_SVG + "</button>" +
      "</li>";
  }).join("");
  if (focusKey) {
    const sel = focusKey.startsWith("ws:") ? '[data-ws="' + focusKey.slice(3) + '"]' : '[data-ws-edit="' + focusKey.slice(5) + '"]';
    const again = list.querySelector(sel);
    if (again) again.focus({ preventScroll: true });
  }
  const ov = document.getElementById("ws-overview-btn");
  if (ov) {
    ov.classList.toggle("active", overviewMode);
    if (overviewMode) ov.setAttribute("aria-current", "page"); else ov.removeAttribute("aria-current");
  }
  const ws = activeWorkspace();
  const heading = document.getElementById("ws-title");
  if (heading) heading.textContent = overviewMode ? "Overview" : (ws ? workspaceLabel(ws) : "");
  document.body.classList.toggle("overview-mode", overviewMode);
  document.body.classList.toggle("lite-glass", document.querySelectorAll(".card").length > LITE_GLASS_CARDS);
  const sub = document.getElementById("ws-sub");
  if (sub) {
    const n = overviewMode ? workspaces.length : state.items.length;
    sub.textContent = overviewMode
      ? n + (n === 1 ? " workspace" : " workspaces")
      : n + (n === 1 ? " item" : " items") + " in " + state.sections.length + (state.sections.length === 1 ? " section" : " sections");
  }
}

let overviewQuery = "";

function searchAllWorkspaces(q) {
  const needle = q.toLowerCase();
  const hits = [];
  workspaces.forEach(ws => {
    workspaceItems(ws).forEach(i => {
      const hay = [i.nameEn, i.nameFa, i.category, ws.name].filter(Boolean).join(" ").toLowerCase();
      if (hay.indexOf(needle) >= 0) hits.push({ ws: ws, item: i });
    });
  });
  return hits;
}

function renderOverviewResults(wrap) {
  const box = wrap.querySelector("#ov-results");
  const layout = wrap.querySelector(".ov-layout");
  if (!overviewQuery) {
    box.hidden = true;
    box.innerHTML = "";
    layout.hidden = false;
    return;
  }
  const hits = searchAllWorkspaces(overviewQuery);
  layout.hidden = true;
  box.hidden = false;
  const shown = hits.slice(0, 60);
  box.innerHTML =
    '<h3>' + hits.length + (hits.length === 1 ? " result" : " results") + ' for "' + escapeHtml(overviewQuery) + '"</h3>' +
    (hits.length
      ? '<ul class="ov-hit-list">' + shown.map(h =>
          '<li><button type="button" class="ov-attn-row" data-ws="' + escapeAttr(h.ws.id) + '" data-item="' + escapeAttr(h.item.id) + '">' +
            ovThumb(h.item, 40) +
            '<span class="ov-attn-text"><span class="ov-attn-name">' + escapeHtml(h.item.nameEn) + "</span>" +
            '<span class="ov-attn-meta">' + escapeHtml(h.ws.name) + " · " + escapeHtml(h.item.category) + " · " + escapeHtml(formatPrice(lineTotal(h.item)) + " " + currency()) + "</span></span>" +
          "</button></li>").join("") + "</ul>" +
        (hits.length > shown.length ? '<p class="ov-more">Showing the first ' + shown.length + ". Narrow the search to see the rest.</p>" : "")
      : '<p class="ov-clear">Nothing matches. Try a different word.</p>');
}

function workspaceBreakdown(items) {
  const b = { buy: 0, owned: 0, repair: 0, replace: 0, off: 0 };
  items.forEach(i => {
    if (!i.enabled) b.off++;
    else if (!i.checked) b.buy++;
    else if (i.condition === "repair") b.repair++;
    else if (i.condition === "replace") b.replace++;
    else b.owned++;
  });
  return b;
}

function overviewAttention() {
  const rows = [];
  workspaces.forEach(ws => {
    const items = workspaceItems(ws);
    items.forEach(i => {
      if (!i.enabled) return;
      if (i.checked && i.condition === "replace") rows.push({ ws: ws, item: i, kind: "To replace", days: daysSince(i.conditionAt || i.acquiredAt), rank: 0 });
      else if (i.checked && i.condition === "repair") rows.push({ ws: ws, item: i, kind: "Needs repair", days: daysSince(i.conditionAt || i.acquiredAt), rank: 1 });
      else if (!i.checked) {
        const d = daysSince(i.addedAt);
        if (d >= REMINDER_DAYS) rows.push({ ws: ws, item: i, kind: "In To buy", days: d, rank: 2 });
      }
    });
  });
  rows.sort((a, b) => a.rank - b.rank || b.days - a.days);
  return rows;
}

function ovThumb(item, size) {
  const src = item.images && item.images[0];
  return src
    ? '<img class="ov-thumb" src="' + escapeAttr(src) + '" alt="" loading="lazy" width="' + size + '" height="' + size + '">'
    : '<span class="ov-thumb ov-thumb-empty" aria-hidden="true"></span>';
}

function renderOverview(container) {
  stashActiveWorkspace();
  const rows = workspaces.map(ws => {
    const items = workspaceItems(ws);
    return { ws: ws, items: items, o: computeOverview(items), b: workspaceBreakdown(items) };
  });
  const sum = (key) => rows.reduce((t, r) => t + r.o[key], 0);
  const money = (n) => formatPrice(n) + " " + currency();
  const paid = sum("paid");
  const topay = sum("topay");
  const grand = paid + topay;
  const ownedPct = grand > 0 ? Math.round(paid / grand * 100) : 0;
  const attention = overviewAttention();
  const itemTotal = rows.reduce((t, r) => t + r.items.length, 0);

  const hero =
    '<section class="ov-hero" aria-label="Totals for all workspaces">' +
      '<div class="ov-hero-main">' +
        '<span class="ov-eyebrow">Total value across ' + workspaces.length + (workspaces.length === 1 ? " workspace" : " workspaces") + "</span>" +
        '<span class="ov-big">' + escapeHtml(formatPrice(grand)) + ' <small>' + escapeHtml(currency()) + "</small></span>" +
        '<div class="ov-split" role="img" aria-label="Owned ' + ownedPct + ' percent, still to buy ' + (grand > 0 ? 100 - ownedPct : 0) + ' percent">' +
          '<span class="ov-split-owned" style="width:' + (grand > 0 ? ownedPct : 0) + '%"></span>' +
          '<span class="ov-split-buy" style="width:' + (grand > 0 ? 100 - ownedPct : 0) + '%"></span>' +
        "</div>" +
        '<ul class="ov-legend">' +
          '<li><i class="dot dot-owned"></i>Owned <strong>' + escapeHtml(money(paid)) + "</strong></li>" +
          '<li><i class="dot dot-buy"></i>To buy <strong>' + escapeHtml(money(topay)) + "</strong></li>" +
        "</ul>" +
      "</div>" +
      '<dl class="ov-tiles">' +
        '<div class="ov-tile"><dt>Workspaces</dt><dd>' + workspaces.length + "</dd></div>" +
        '<div class="ov-tile"><dt>Items</dt><dd>' + itemTotal + "</dd></div>" +
        '<div class="ov-tile' + (attention.length ? " warn" : "") + '"><dt>Need attention</dt><dd>' + attention.length + "</dd></div>" +
      "</dl>" +
    "</section>";

  const cards = rows.map(r => {
    const ws = r.ws;
    const total = r.o.paid + r.o.topay;
    const pct = total > 0 ? Math.round(r.o.paid / total * 100) : 0;
    const withImages = r.items.filter(i => i.images && i.images.length);
    const thumbs = withImages.slice(0, 4).map(i => ovThumb(i, 48)).join("");
    const more = r.items.length > 4 ? '<span class="ov-thumb ov-thumb-more">+' + (r.items.length - 4) + "</span>" : "";
    const attn = r.b.repair + r.b.replace;
    const chip = (n, label, tone) => n ? '<li class="ov-chip ' + tone + '"><strong>' + n + "</strong> " + label + "</li>" : "";
    return '<article class="ov-card' + (ws.id === activeWorkspaceId ? " current" : "") + '">' +
      '<header class="ov-head">' +
        '<span class="ws-mark ov-mark" aria-hidden="true">' + escapeHtml(ws.emoji || (ws.name.trim()[0] || "W").toUpperCase()) + "</span>" +
        '<div class="ov-titles">' +
          '<h3 class="ov-name"><button type="button" class="ov-open" data-ws="' + escapeAttr(ws.id) + '">' + escapeHtml(ws.name) + "</button></h3>" +
          '<p class="ov-meta">' + r.items.length + (r.items.length === 1 ? " item" : " items") + " · " + ws.sections.length + (ws.sections.length === 1 ? " section" : " sections") + "</p>" +
        "</div>" +
        (attn ? '<span class="ov-badge">' + attn + " need" + (attn === 1 ? "s" : "") + " attention</span>" : "") +
      "</header>" +
      (r.items.length
        ? '<div class="ov-thumbs" aria-hidden="true">' + (thumbs || '<span class="ov-thumb ov-thumb-empty"></span>') + more + "</div>"
        : '<p class="ov-empty">No items yet. Open this workspace to add the first one.</p>') +
      '<div class="ov-body">' +
        '<div class="ov-donut" role="img" aria-label="' + pct + ' percent of the value is owned" style="--p:' + pct + '"><span>' + pct + "%</span></div>" +
        '<dl class="ov-metrics">' +
          '<div><dt>Owned</dt><dd>' + escapeHtml(money(r.o.paid)) + "</dd></div>" +
          '<div><dt>To buy</dt><dd>' + escapeHtml(money(r.o.topay)) + "</dd></div>" +
          '<div><dt>Total</dt><dd>' + escapeHtml(money(total)) + "</dd></div>" +
        "</dl>" +
      "</div>" +
      '<ul class="ov-chips">' +
        chip(r.b.buy, "to buy", "tone-buy") + chip(r.b.owned, "owned", "tone-owned") +
        chip(r.b.repair, "repair", "tone-warn") + chip(r.b.replace, "replace", "tone-danger") + chip(r.b.off, "off", "tone-off") +
      "</ul>" +
    "</article>";
  }).join("");

  const shown = attention.slice(0, 6);
  const panel =
    '<aside class="ov-panel" aria-label="Needs attention">' +
      '<h3>Needs attention</h3>' +
      (shown.length
        ? '<ul class="ov-attn">' + shown.map(a =>
            '<li><button type="button" class="ov-attn-row" data-ws="' + escapeAttr(a.ws.id) + '" data-item="' + escapeAttr(a.item.id) + '">' +
              ovThumb(a.item, 40) +
              '<span class="ov-attn-text"><span class="ov-attn-name">' + escapeHtml(a.item.nameEn) + "</span>" +
              '<span class="ov-attn-meta">' + escapeHtml(a.ws.name) + " · " + escapeHtml(a.kind) + (a.days >= 0 && a.rank === 2 ? " " + a.days + " days" : "") + "</span></span>" +
            "</button></li>").join("") + "</ul>" +
          (attention.length > shown.length ? '<p class="ov-more">and ' + (attention.length - shown.length) + " more</p>" : "")
        : '<p class="ov-clear">Nothing needs attention. Everything is current.</p>') +
    "</aside>";

  const searchBar =
    '<div class="ov-searchbar"><label class="qf-search"><span class="sr-only">Search all workspaces</span>' +
      '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" aria-hidden="true"><circle cx="7" cy="7" r="4.5"/><path d="M10.5 10.5 14 14"/></svg>' +
      '<input type="search" id="ov-search" placeholder="Search every workspace" autocomplete="off" value="' + escapeAttr(overviewQuery) + '"></label></div>' +
    '<div class="ov-results" id="ov-results" aria-live="polite" hidden></div>';
  const wrap = document.createElement("section");
  wrap.className = "overview";
  wrap.innerHTML = hero + searchBar +
    '<div class="ov-layout">' +
      '<div class="ov-grid">' + cards +
        '<button type="button" class="ov-new" id="ov-new-ws"><span class="plus">+</span><span>New workspace</span></button>' +
      "</div>" + panel +
    "</div>";
  container.appendChild(wrap);
  const searchInput = wrap.querySelector("#ov-search");
  let searchTimer = 0;
  searchInput.addEventListener("input", () => {
    clearTimeout(searchTimer);
    searchTimer = setTimeout(() => { overviewQuery = searchInput.value.trim(); renderOverviewResults(wrap); }, 140);
  });
  searchInput.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && searchInput.value) {
      e.preventDefault();
      e.stopPropagation();
      searchInput.value = "";
      overviewQuery = "";
      renderOverviewResults(wrap);
    }
  });
  renderOverviewResults(wrap);
  wrap.addEventListener("click", (e) => {
    const row = e.target.closest("[data-ws]");
    if (row) {
      const itemId = row.dataset.item;
      showWorkspace(row.dataset.ws);
      if (itemId) {
        const target = document.querySelector('.card[data-id="' + itemId + '"]');
        if (target) target.scrollIntoView({ block: "center" });
      }
      return;
    }
    if (e.target.closest("#ov-new-ws")) openWorkspaceDialog(null);
  });
}

function openWorkspaceDialog(id) {
  wsEditingId = id;
  const ws = id ? workspaceById(id) : null;
  document.getElementById("ws-dialog-title").textContent = ws ? "Edit workspace" : "New workspace";
  document.getElementById("ws-name").value = ws ? ws.name : "";
  document.getElementById("ws-emoji").value = ws ? ws.emoji : "";
  document.getElementById("ws-error").textContent = "";
  document.getElementById("ws-delete").hidden = !ws || workspaces.length <= 1;
  document.getElementById("ws-duplicate").hidden = !ws;
  wsBg.classList.add("show");
  document.getElementById("ws-name").focus();
}

function closeWorkspaceDialog() {
  wsBg.classList.remove("show");
  wsEditingId = null;
}

function saveWorkspaceDialog() {
  const name = document.getElementById("ws-name").value;
  const emoji = document.getElementById("ws-emoji").value;
  const res = wsEditingId ? updateWorkspace(wsEditingId, name, emoji) : createWorkspace(name, emoji);
  if (res.error) { document.getElementById("ws-error").textContent = res.error; return; }
  closeWorkspaceDialog();
}

function openWorkspaceMove(idSet) {
  const others = workspaces.filter(w => w.id !== activeWorkspaceId);
  if (!others.length) { showToast("Create another workspace first.", "info"); return; }
  wsMoveIds = new Set(idSet);
  document.getElementById("ws-move-title").textContent =
    "Move " + wsMoveIds.size + (wsMoveIds.size === 1 ? " item" : " items") + " to…";
  document.getElementById("ws-move-list").innerHTML = others.map((w, n) =>
    '<label class="ws-move-row"><input type="radio" name="ws-move" value="' + escapeAttr(w.id) + '"' + (n === 0 ? " checked" : "") + ">" +
    '<span class="ws-mark" aria-hidden="true">' + escapeHtml(w.emoji || (w.name.trim()[0] || "W").toUpperCase()) + "</span>" +
    "<span>" + escapeHtml(w.name) + "</span></label>").join("");
  wsMoveBg.classList.add("show");
}

function closeWorkspaceMove() {
  wsMoveBg.classList.remove("show");
  wsMoveIds = null;
}

function openMigrationNotice(m) {
  migrationBackup = m.backupText || null;
  document.getElementById("migrate-body").innerHTML =
    "<p>This library was saved in an older format (version " + m.from + "). It was upgraded to version " + m.to +
    " automatically. " + m.items + (m.items === 1 ? " item was" : " items were") + " kept.</p>" +
    "<ul>" + m.steps.map(s => "<li>" + escapeHtml(s) + "</li>").join("") + "</ul>" +
    "<p>A backup of the original file is stored in this browser" + (migrationBackup ? ", and you can download it now." : ".") + "</p>";
  document.getElementById("migrate-download").hidden = !migrationBackup;
  migrateBg.dataset.from = String(m.from);
  migrateBg.classList.add("show");
}

function closeMigrationNotice() {
  migrateBg.classList.remove("show");
  migrationBackup = null;
}

document.getElementById("ws-list").addEventListener("click", (e) => {
  const edit = e.target.closest("[data-ws-edit]");
  if (edit) { openWorkspaceDialog(edit.dataset.wsEdit); return; }
  const link = e.target.closest("[data-ws]");
  if (link) { showWorkspace(link.dataset.ws); closeSidebar(); }
});
document.getElementById("ws-overview-btn").addEventListener("click", () => { showOverview(); closeSidebar(); });
document.getElementById("ws-add-btn").addEventListener("click", () => openWorkspaceDialog(null));
document.getElementById("ws-save").addEventListener("click", saveWorkspaceDialog);
document.getElementById("ws-cancel").addEventListener("click", closeWorkspaceDialog);
document.getElementById("ws-delete").addEventListener("click", async () => {
  const id = wsEditingId;
  closeWorkspaceDialog();
  if (id) await deleteWorkspace(id);
});
document.getElementById("ws-duplicate").addEventListener("click", () => {
  const id = wsEditingId;
  closeWorkspaceDialog();
  if (id) duplicateWorkspace(id);
});
wsBg.addEventListener("click", (e) => { if (e.target === wsBg) closeWorkspaceDialog(); });
document.getElementById("ws-name").addEventListener("keydown", (e) => {
  if (e.key === "Enter") { e.preventDefault(); saveWorkspaceDialog(); }
});

document.getElementById("ws-move-ok").addEventListener("click", () => {
  const picked = wsMoveBg.querySelector("input[name=ws-move]:checked");
  const ids = wsMoveIds;
  closeWorkspaceMove();
  if (picked && ids) moveItemsToWorkspace(ids, picked.value);
});
document.getElementById("ws-move-cancel").addEventListener("click", closeWorkspaceMove);
wsMoveBg.addEventListener("click", (e) => { if (e.target === wsMoveBg) closeWorkspaceMove(); });

document.getElementById("migrate-ok").addEventListener("click", closeMigrationNotice);
document.getElementById("migrate-download").addEventListener("click", () => {
  if (!migrationBackup) return;
  downloadBlob(new Blob([migrationBackup], { type: "application/json" }), "LIBRARY.backup-v" + migrateBg.dataset.from + ".json");
});

document.addEventListener("keydown", (e) => {
  if (e.key !== "Escape") return;
  if (wsBg.classList.contains("show")) { e.preventDefault(); closeWorkspaceDialog(); }
  else if (wsMoveBg.classList.contains("show")) { e.preventDefault(); closeWorkspaceMove(); }
  else if (migrateBg.classList.contains("show")) { e.preventDefault(); closeMigrationNotice(); }
  else if (document.body.classList.contains("sidebar-open")) closeSidebar();
});

function closeSidebar() { document.body.classList.remove("sidebar-open"); }
document.getElementById("sidebar-toggle").addEventListener("click", () => {
  document.body.classList.toggle("sidebar-open");
});
document.getElementById("sidebar-scrim").addEventListener("click", closeSidebar);
window.addEventListener("hashchange", applyHashRoute);

document.getElementById("bulk-ws-btn").addEventListener("click", () => {
  if (selectedIds.size) openWorkspaceMove(selectedIds);
});
