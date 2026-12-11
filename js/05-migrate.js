const BACKUP_PREFIX = "inventory.backup.v";
const BACKUP_MAX_CHARS = 3500000;

function detectLibraryVersion(raw) {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return 0;
  const v = Math.floor(Number(raw.version));
  return Number.isFinite(v) && v > 0 ? v : 0;
}

function cloneJson(value) {
  return JSON.parse(JSON.stringify(value));
}

function migrateOlderShape(raw) {
  let root = Array.isArray(raw) ? { items: raw } : (raw && typeof raw === "object" ? raw : { items: [] });
  if (!Array.isArray(root.items) && Array.isArray(root.sections)) {
    root = Object.assign({}, root, { categories: root.sections });
  }
  return Object.assign({}, root, { trimEmptySections: true });
}

function migrateToWorkspaces(root) {
  const out = Object.assign({}, root);
  const ws = {
    id: "ws-main",
    name: "Main",
    emoji: "",
    categories: Array.isArray(root.categories) ? root.categories : [],
    view: root.view,
    items: Array.isArray(root.items) ? root.items : [],
    trimEmptySections: !!root.trimEmptySections
  };
  delete out.items;
  delete out.categories;
  delete out.view;
  delete out.sections;
  delete out.trimEmptySections;
  out.workspaces = [ws];
  out.activeWorkspace = ws.id;
  out.version = 9;
  return out;
}

const MIGRATIONS = [
  { to: 8, label: "Converted the older file layout", run: migrateOlderShape },
  { to: 9, label: "Grouped your items into a workspace named Main", run: migrateToWorkspaces }
];

function migrateLibrary(raw) {
  const from = detectLibraryVersion(raw);
  if (from > FILE_VERSION) return { newer: true, from: from, to: FILE_VERSION, steps: [], data: raw };
  if (from === FILE_VERSION) return { newer: false, from: from, to: from, steps: [], data: raw };
  const steps = [];
  let data = raw && typeof raw === "object" ? cloneJson(raw) : { items: [] };
  let v = from;
  MIGRATIONS.forEach(m => {
    if (v < m.to) {
      data = m.run(data);
      steps.push(m.label);
      v = m.to;
    }
  });
  return { newer: false, from: from, to: v, steps: steps, data: data };
}

function backupBeforeMigration(raw, from) {
  let text = "";
  try { text = JSON.stringify(raw, null, 2); } catch (e) { return ""; }
  try {
    if (text.length <= BACKUP_MAX_CHARS) localStorage.setItem(BACKUP_PREFIX + from, text);
  } catch (e) {
    reportError("backup", e);
  }
  return text;
}
