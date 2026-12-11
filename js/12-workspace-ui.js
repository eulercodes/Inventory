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
  const ov = document.getElementById("ws-overview-btn");
  if (ov) {
    ov.classList.toggle("active", overviewMode);
    if (overviewMode) ov.setAttribute("aria-current", "page"); else ov.removeAttribute("aria-current");
  }
  const ws = activeWorkspace();
  const heading = document.getElementById("ws-title");
  if (heading) heading.textContent = overviewMode ? "Overview" : (ws ? workspaceLabel(ws) : "");
  document.body.classList.toggle("overview-mode", overviewMode);
  const sub = document.getElementById("ws-sub");
  if (sub) {
    const n = overviewMode ? workspaces.length : state.items.length;
    sub.textContent = overviewMode
      ? n + (n === 1 ? " workspace" : " workspaces")
      : n + (n === 1 ? " item" : " items") + " in " + state.sections.length + (state.sections.length === 1 ? " section" : " sections");
  }
}

function renderOverview(container) {
  stashActiveWorkspace();
  const rows = workspaces.map(ws => ({ ws: ws, o: computeOverview(workspaceItems(ws)) }));
  const sum = (key) => rows.reduce((t, r) => t + r.o[key], 0);
  const fmt = (n) => formatPrice(n) + " " + currency();
  const wrap = document.createElement("section");
  wrap.className = "overview";
  wrap.innerHTML =
    '<div class="ov-summary">' +
      [["Workspaces", String(workspaces.length)], ["Items", String(sum("items"))], ["Owned", fmt(sum("paid"))],
       ["To buy", fmt(sum("topay"))], ["Total", fmt(sum("paid") + sum("topay"))], ["Need attention", String(sum("attention"))]]
        .map(p => '<div class="ov-kpi"><span class="ov-label">' + p[0] + '</span><span class="ov-value">' + escapeHtml(p[1]) + "</span></div>").join("") +
    "</div>" +
    '<div class="ov-grid">' +
      rows.map(r => {
        const ws = r.ws;
        return '<article class="ov-card">' +
          '<button type="button" class="ov-open" data-ws="' + escapeAttr(ws.id) + '">' +
            '<span class="ws-mark ov-mark" aria-hidden="true">' + escapeHtml(ws.emoji || (ws.name.trim()[0] || "W").toUpperCase()) + "</span>" +
            '<span class="ov-name">' + escapeHtml(ws.name) + "</span>" +
            '<span class="ov-meta">' + workspaceItems(ws).length + " items · " + ws.sections.length + " sections</span>" +
          "</button>" +
          '<dl class="ov-stats">' +
            '<div><dt>Owned</dt><dd>' + escapeHtml(fmt(r.o.paid)) + "</dd></div>" +
            '<div><dt>To buy</dt><dd>' + escapeHtml(fmt(r.o.topay)) + "</dd></div>" +
            '<div><dt>Attention</dt><dd class="' + (r.o.attention ? "warn" : "") + '">' + r.o.attention + "</dd></div>" +
          "</dl>" +
        "</article>";
      }).join("") +
      '<button type="button" class="ov-new" id="ov-new-ws"><span class="plus">+</span><span>New workspace</span></button>' +
    "</div>";
  container.appendChild(wrap);
  wrap.addEventListener("click", (e) => {
    const open = e.target.closest("[data-ws]");
    if (open) { showWorkspace(open.dataset.ws); return; }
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
