function defaultMeta() { return { title: "", currency: "", emoji: "", theme: "", mode: "" }; }

function defaultView() {
  return {
    items:    { on: true, sort: "total", dir: "desc" },
    sections: { on: true, sort: "total", dir: "desc" },
    filters:  { q: "", min: null, max: null, status: [], categories: [], showDisabled: true },
    layout: "sections",
    pinnedSections: [],
    stats: { visible: STAT_DEFAULT_VISIBLE.slice(), volumeBasis: "packed" },
    buylist: { cols: BL_DEFAULT_COLS.slice(), link: "full" },
    collapse: { groups: GROUPS.map(g => g.key) }
  };
}

const ITEM_SORTS = {
  name:   (a, b) => cleanName(a.nameEn).toLowerCase().localeCompare(cleanName(b.nameEn).toLowerCase()),
  price:  (a, b) => (Number(a.price) || 0) - (Number(b.price) || 0),
  total:  (a, b) => lineTotal(a) - lineTotal(b),
  qty:    (a, b) => normalizeCount(a.count) - normalizeCount(b.count),
  date:   (a, b) => String(a.acquiredAt || "").localeCompare(String(b.acquiredAt || "")),
  status: (a, b) => statusRank(a) - statusRank(b),
  extra:  (a, b) => extraCostsTotal(a) - extraCostsTotal(b)
};
const ITEM_SORT_KEYS = ["manual"].concat(Object.keys(ITEM_SORTS));
const ITEM_SORT_LABELS = { manual: "manual order", name: "name", price: "unit price",
  total: "line total", qty: "quantity", date: "date acquired", status: "status", extra: "extra costs" };

const SECTION_SORTS = {
  name:      (a, b) => a.name.toLowerCase().localeCompare(b.name.toLowerCase()),
  count:     (a, b) => a.stats.count - b.stats.count,
  total:     (a, b) => a.stats.total - b.stats.total,
  attention: (a, b) => a.stats.attention - b.stats.attention
};
const SECTION_SORT_KEYS = ["manual"].concat(Object.keys(SECTION_SORTS));
const SECTION_SORT_LABELS = { manual: "manual order", name: "name", count: "item count",
  total: "total value", attention: "needs attention" };

function parseView(raw) {
  const v = defaultView();
  if (!raw || typeof raw !== "object") return v;
  const pick = (val, allowed, def) => allowed.indexOf(String(val)) >= 0 ? String(val) : def;
  ["items", "sections"].forEach(scope => {
    const r = raw[scope];
    if (!r || typeof r !== "object") return;
    v[scope].on = toBool(r.on, true);
    v[scope].sort = pick(r.sort, scope === "items" ? ITEM_SORT_KEYS : SECTION_SORT_KEYS, v[scope].sort);
    v[scope].dir = pick(r.dir, ["asc", "desc"], "desc");
  });
  const f = raw.filters;
  if (f && typeof f === "object") {
    v.filters.q = String(f.q == null ? "" : f.q).trim();
    v.filters.min = (f.min == null || f.min === "") ? null : Math.max(0, toNumber(f.min, 0));
    v.filters.max = (f.max == null || f.max === "") ? null : Math.max(0, toNumber(f.max, 0));
    v.filters.status = Array.isArray(f.status)
      ? f.status.map(x => String(x)).filter(x => STATUS_KEYS.indexOf(x) >= 0) : [];
    v.filters.categories = Array.isArray(f.categories) ? f.categories.filter(x => typeof x === "string").map(cleanName).filter(Boolean) : [];
    v.filters.showDisabled = toBool(f.showDisabled, true);
  }
  v.layout = pick(raw.layout, ["sections", "combined"], "sections");
  v.pinnedSections = Array.isArray(raw.pinnedSections)
    ? raw.pinnedSections.filter(x => typeof x === "string").map(cleanName).filter(Boolean) : [];
  const st = raw.stats;
  if (st && typeof st === "object") {
    if (Array.isArray(st.visible)) v.stats.visible = STAT_KEYS.filter(k => st.visible.indexOf(k) >= 0);
    v.stats.volumeBasis = pick(st.volumeBasis, ["packed", "unpacked"], "packed");
  }
  const bl = raw.buylist;
  if (bl && typeof bl === "object") {
    if (Array.isArray(bl.cols)) v.buylist.cols = BL_KEYS.filter(k => bl.cols.indexOf(k) >= 0);
    v.buylist.link = pick(bl.link, ["full", "domain"], "full");
  }
  const cl = raw.collapse;
  if (cl && typeof cl === "object" && Array.isArray(cl.groups)) {
    const allKeys = GROUPS.map(g => g.key);
    v.collapse.groups = allKeys.filter(k => cl.groups.indexOf(k) >= 0);
  }
  return v;
}

function blankParsed() {
  const ws = blankWorkspace("Main", "");
  return {
    items: ws.items, sections: ws.sections, meta: defaultMeta(), view: ws.view, extra: {},
    paymentMethods: [], upgraded: false, migration: null, workspaces: [ws], activeId: ws.id
  };
}

let state = { items: [], sections: [], meta: defaultMeta(), extra: {}, paymentMethods: [] };
let view = defaultView();
let workspaces = [];
let activeWorkspaceId = "";
let overviewMode = false;
let initialWorkspaceId = "";

let grouping = true;
let phase = "loading";
let lastFetch = null;
let fileHandle = null;
let pendingHandle = null;
let dirty = false;
let cleanNote = "";
