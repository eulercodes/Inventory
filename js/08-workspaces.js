function newWorkspaceId() {
  return "ws-" + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
}

function freshItemId() {
  return "item-" + Date.now() + "-" + Math.random().toString(36).slice(2, 7);
}

function blankWorkspace(name, emoji) {
  return {
    id: newWorkspaceId(),
    name: cleanName(name) || "Workspace",
    emoji: cleanEmoji(emoji || ""),
    items: [],
    sections: [],
    view: defaultView(),
    extra: {}
  };
}

function workspaceById(id) {
  return workspaces.find(w => w.id === id) || null;
}

function activeWorkspace() {
  return workspaceById(activeWorkspaceId) || workspaces[0] || null;
}

function stashActiveWorkspace() {
  const ws = activeWorkspace();
  if (!ws) return;
  ws.items = state.items;
  ws.sections = state.sections;
  ws.view = view;
}

function workspaceItems(ws) {
  return ws.id === activeWorkspaceId ? state.items : ws.items;
}

function workspaceNameTaken(name, exceptId) {
  const key = nameKey(name);
  return workspaces.some(w => w.id !== exceptId && nameKey(w.name) === key);
}

function resetWorkingCaches() {
  cardCache.clear();
  metricCache.clear();
  histReset();
}

function showWorkspace(id, opts) {
  const target = workspaceById(id);
  if (!target) return false;
  opts = opts || {};
  histFlush();
  if (bulkMode) setBulkMode(false);
  stashActiveWorkspace();
  overviewMode = false;
  activeWorkspaceId = target.id;
  state.items = target.items;
  state.sections = target.sections;
  view = target.view;
  selectedIds.clear();
  resetWorkingCaches();
  render();
  if (!opts.silent) setWorkspaceHash(target.id);
  return true;
}

function showOverview(opts) {
  opts = opts || {};
  histFlush();
  if (bulkMode) setBulkMode(false);
  stashActiveWorkspace();
  overviewMode = true;
  render();
  if (!opts.silent) setWorkspaceHash("overview");
}

function setWorkspaceHash(key) {
  try {
    const next = "#/" + key;
    if (location.hash !== next) history.pushState(null, "", next);
  } catch (e) {
    reportError("hash", e);
  }
}

function applyHashRoute() {
  const key = decodeURIComponent((location.hash || "").replace(/^#\/?/, ""));
  if (phase !== "ready") return;
  if (!key) {
    if (workspaceById(initialWorkspaceId) && (overviewMode || activeWorkspaceId !== initialWorkspaceId)) showWorkspace(initialWorkspaceId, { silent: true });
    return;
  }
  if (key === "overview") { showOverview({ silent: true }); return; }
  const ws = workspaceById(key);
  if (ws) showWorkspace(ws.id, { silent: true });
}

function createWorkspace(name, emoji) {
  const clean = cleanName(name);
  if (!clean) return { error: "Give the workspace a name." };
  if (workspaceNameTaken(clean)) return { error: "A workspace with that name already exists." };
  histFlush();
  stashActiveWorkspace();
  const ws = blankWorkspace(clean, emoji);
  ws.view = parseView(serializeView(activeWorkspace().view, activeWorkspace().sections));
  ws.view.filters = defaultView().filters;
  ws.view.pinnedSections = [];
  workspaces.push(ws);
  showWorkspace(ws.id);
  persist();
  showToast("Created workspace " + ws.name + ".", "success");
  return { ws: ws };
}

function updateWorkspace(id, name, emoji) {
  const ws = workspaceById(id);
  if (!ws) return { error: "That workspace no longer exists." };
  const clean = cleanName(name);
  if (!clean) return { error: "Give the workspace a name." };
  if (workspaceNameTaken(clean, id)) return { error: "A workspace with that name already exists." };
  ws.name = clean;
  ws.emoji = cleanEmoji(emoji || "");
  persist();
  renderSidebar();
  return { ws: ws };
}

function duplicateWorkspace(id) {
  const src = workspaceById(id);
  if (!src) return null;
  if (id === activeWorkspaceId) stashActiveWorkspace();
  const ids = state.paymentMethods.map(p => p.id);
  const names = new Set(state.paymentMethods.map(p => pmKey(p.name)));
  const copy = parseWorkspaceData(JSON.parse(JSON.stringify(serializeWorkspace(src))), ids, names, src.name + " copy");
  copy.id = newWorkspaceId();
  let label = src.name + " copy";
  let n = 2;
  while (workspaceNameTaken(label)) label = src.name + " copy " + n++;
  copy.name = label;
  copy.items.forEach(i => { i.id = freshItemId(); });
  workspaces.splice(workspaces.indexOf(src) + 1, 0, copy);
  persist();
  showWorkspace(copy.id);
  showToast("Duplicated into " + copy.name + ".", "success");
  return copy;
}

async function deleteWorkspace(id) {
  const ws = workspaceById(id);
  if (!ws || workspaces.length <= 1) return false;
  const count = workspaceItems(ws).length;
  const ok = await showConfirm(
    'Delete workspace "' + ws.name + '"' + (count ? " and its " + count + (count === 1 ? " item" : " items") : "") + "? This cannot be undone.",
    { danger: true, okText: "Delete" });
  if (!ok) return false;
  histFlush();
  stashActiveWorkspace();
  const idx = workspaces.indexOf(ws);
  workspaces.splice(idx, 1);
  const next = workspaces[Math.min(idx, workspaces.length - 1)];
  activeWorkspaceId = next.id;
  state.items = next.items;
  state.sections = next.sections;
  view = next.view;
  overviewMode = false;
  selectedIds.clear();
  resetWorkingCaches();
  persist();
  render();
  setWorkspaceHash(next.id);
  showToast("Deleted workspace " + ws.name + ".", "success");
  return true;
}

function moveItemsToWorkspace(idSet, targetId) {
  const target = workspaceById(targetId);
  if (!target || target.id === activeWorkspaceId || !idSet.size) return 0;
  histFlush();
  const moving = state.items.filter(i => idSet.has(i.id));
  if (!moving.length) return 0;
  const taken = new Set(target.items.map(i => i.id));
  const record = [];
  const addedSections = [];
  let order = -1;
  target.items.forEach(i => { if ((i.order || 0) > order) order = i.order || 0; });
  moving.forEach(i => {
    const before = { item: i, id: i.id, category: i.category, order: i.order };
    if (taken.has(i.id)) i.id = freshItemId();
    taken.add(i.id);
    const canon = target.sections.find(s => nameKey(s) === nameKey(i.category));
    if (canon) i.category = canon;
    else { target.sections.push(i.category); addedSections.push(i.category); }
    i.order = ++order;
    record.push(before);
  });
  state.items = state.items.filter(i => !idSet.has(i.id) && moving.indexOf(i) < 0);
  target.items.push.apply(target.items, moving);
  selectedIds.clear();
  resetWorkingCaches();
  persist();
  render();
  updateBulkBar();
  const n = moving.length;
  showUndoAction("Moved " + n + (n === 1 ? " item" : " items") + " to " + target.name + ".", () => {
    target.items = target.items.filter(i => moving.indexOf(i) < 0);
    record.forEach(r => { r.item.id = r.id; r.item.category = r.category; r.item.order = r.order; state.items.push(r.item); });
    addedSections.forEach(name => {
      if (!target.items.some(i => i.category === name)) target.sections = target.sections.filter(s => s !== name);
    });
    resetWorkingCaches();
    persist();
    render();
    updateBulkBar();
  });
  return n;
}
