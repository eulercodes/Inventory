function cleanName(s) { return String(s == null ? "" : s).replace(/\s+/g, " ").trim(); }
function nameKey(s) { return cleanName(s).toLowerCase(); }

function normalizeCount(raw) {
  const n = Math.round(Number(raw));
  if (!n || isNaN(n) || n < 1) return 1;
  return n;
}

function toBool(v, def) {
  if (typeof v === "boolean") return v;
  if (typeof v === "number") return v !== 0;
  if (typeof v === "string") {
    const s = v.trim().toLowerCase();
    if (["true", "1", "yes", "y", "on"].includes(s)) return true;
    if (["false", "0", "no", "n", "off", ""].includes(s)) return false;
  }
  return def;
}
function toNumber(v, def) {
  if (typeof v === "number" && !isNaN(v)) return v;
  if (typeof v === "string") {
    const n = parseFloat(v.replace(/[^\d.-]/g, ""));
    if (!isNaN(n)) return n;
  }
  return def;
}

function normalizeImages(arr, legacyImg) {
  const out = [];
  if (Array.isArray(arr)) {
    arr.forEach(v => {
      const s = String(v == null ? "" : v).trim();
      if (s && out.indexOf(s) === -1) out.push(s);
    });
  }
  const legacy = String(legacyImg == null ? "" : legacyImg).trim();
  if (legacy && out.indexOf(legacy) === -1) out.unshift(legacy);
  return out;
}

function normalizeProviders(arr, legacyShop, legacyPrice, legacyInStock) {
  const out = [];
  const legacyPriceNum = toNumber(legacyPrice, null);
  if (Array.isArray(arr)) {
    arr.forEach((p, idx) => {
      if (!p || typeof p !== "object") return;
      const url = String(p.url != null ? p.url : (p.link || "")).trim();
      if (!url) return;
      const hasOwnPrice = p.price != null && String(p.price).trim() !== "";
      const fallback = (idx === 0 && legacyPriceNum != null) ? legacyPriceNum : 0;
      out.push({
        id: (p.id != null && String(p.id).trim()) || ("prov-" + Date.now() + "-" + Math.random().toString(36).slice(2, 7)),
        url: url,
        price: Math.max(0, hasOwnPrice ? toNumber(p.price, fallback) : fallback),
        inStock: toBool(p.inStock, true)
      });
    });
  }
  if (!out.length) {
    const legacyUrl = String(legacyShop || "").trim();
    if (legacyUrl) {
      out.push({
        id: "prov-" + Date.now() + "-" + Math.random().toString(36).slice(2, 7),
        url: legacyUrl,
        price: Math.max(0, toNumber(legacyPrice, 0)),
        inStock: toBool(legacyInStock, true)
      });
    }
  }
  return out;
}

function normalizePaymentMethods(arr) {
  const out = [];
  const seen = new Set();
  if (Array.isArray(arr)) {
    arr.forEach(p => {
      if (!p || typeof p !== "object") return;
      const name = cleanName(p.name);
      if (!name) return;
      let id = (p.id != null && String(p.id).trim()) || ("pm-" + Date.now() + "-" + Math.random().toString(36).slice(2, 7));
      while (seen.has(id)) id = "pm-" + Date.now() + "-" + Math.random().toString(36).slice(2, 7);
      seen.add(id);
      out.push({
        id: id,
        name: name,
        logoUrl: String(p.logoUrl != null ? p.logoUrl : (p.logo || p.icon || "")).trim()
      });
    });
  }
  return out;
}

function pmKey(v) { return String(v == null ? "" : v).toLowerCase().replace(/\s+/g, ""); }
function primaryOf(it) {
  const p = it.providers || [];
  return p.find(x => x.id === it.primaryProviderId) || p[0] || null;
}
function syncDerived(it) {
  const p = primaryOf(it);
  it.primaryProviderId = p ? p.id : null;
  it.images = it.images || [];
  it.img = it.images[0] || "";
  if (p) {
    it.price = p.price;
    it.shop = p.url;
    it.inStock = p.inStock !== false;
  } else {
    it.shop = "";
  }
}
function reconcileLifecycle(it) {
  if (!it.checked) { it.acquiredAt = ""; it.condition = ""; it.conditionAt = ""; return; }
  if (!it.condition) it.conditionAt = "";
  else if (!it.conditionAt) it.conditionAt = it.acquiredAt || it.addedAt || today();
}
function defaultPurchase() { return { cash: true, bnpl: [] }; }
function purchaseOf(item) { return item.purchase || defaultPurchase(); }
function setOwned(item, owned, opts) {
  const o = opts || {};
  if (!owned) {
    item.checked = false;
    item.acquiredAt = "";
    item.condition = "";
    item.conditionAt = "";
    return;
  }
  item.checked = true;
  if (!item.acquiredAt) item.acquiredAt = o.acquiredAt || today();
  const cond = o.condition !== undefined ? o.condition : (item.condition || "good");
  if (!cond) {
    item.condition = "";
    item.conditionAt = "";
    return;
  }
  if (item.condition !== cond || !item.conditionAt) item.conditionAt = today();
  item.condition = cond;
}
function dupKey(it) { return it.category + "|" + String(it.nameEn || "").toLowerCase().replace(/[^a-z0-9\u0600-\u06ff]+/g, ""); }
function validateItems(items, methodNames) {
  const ids = new Set();
  const fixes = [];
  items.forEach(it => {
    while (ids.has(it.id)) { it.id = "item-" + Date.now() + "-" + Math.random().toString(36).slice(2, 7); fixes.push("id"); }
    ids.add(it.id);
    const pids = new Set();
    (it.providers || []).forEach(p => {
      while (pids.has(p.id)) { p.id = "prov-" + Date.now() + "-" + Math.random().toString(36).slice(2, 7); fixes.push("provider id"); }
      pids.add(p.id);
      const r = Math.round(p.price);
      if (r !== p.price) { p.price = r; fixes.push("price"); }
    });
    if (methodNames.has(pmKey(it.nameFa))) { it.nameFa = ""; fixes.push("nameFa"); }
    if (it.enabled && !it.purchase.cash && !it.purchase.bnpl.length) { it.purchase.cash = true; fixes.push("payment"); }
  });
  return fixes;
}

function normalizePurchase(raw, methodIds) {
  const p = (raw && typeof raw === "object") ? raw : {};
  const ids = Array.isArray(methodIds) ? methodIds : [];
  const bnplRaw = Array.isArray(p.bnpl) ? p.bnpl : [];
  const bnpl = [];
  bnplRaw.forEach(v => {
    const id = String(v == null ? "" : v).trim();
    if (id && ids.indexOf(id) >= 0 && bnpl.indexOf(id) === -1) bnpl.push(id);
  });
  return { cash: bnpl.length ? false : toBool(p.cash, true), bnpl: bnpl };
}

function normalizeItems(arr, paymentMethodIds, methodNames) {
  methodNames = methodNames || new Set();
  if (!Array.isArray(arr)) return [];
  const out = [];
  arr.forEach((d, idx) => {
    if (!d || typeof d !== "object") { out.skipped = (out.skipped || 0) + 1; return; }
    try {
      const checked = toBool(d.checked != null ? d.checked : d.acquired, false);
      const acquiredAt = normalizeDate(d.acquiredAt != null ? d.acquiredAt : d.acquiredDate);
      const condition = normalizeCondition(d.condition != null ? d.condition : d.status);
      const images = normalizeImages(d.images, d.img);
      const providers = normalizeProviders(d.providers, d.shop, d.price, d.inStock);
      const purchase = normalizePurchase(d.purchase, paymentMethodIds);
      out.push({
        id: (d.id != null && String(d.id).trim()) || ("item-" + Date.now() + "-" + Math.random().toString(36).slice(2, 7)),
        category: cleanName(d.category) || DEFAULT_SECTION,
        nameEn: cleanName(d.nameEn != null ? d.nameEn : (d.name || "")),
        nameFa: (function () {
          const fa = cleanName(d.nameFa);
          const en = cleanName(d.nameEn != null ? d.nameEn : d.name);
          return (methodNames.has(pmKey(fa)) || fa.toLowerCase() === en.toLowerCase()) ? "" : fa;
        })(),
        price: providers.length ? providers[0].price : Math.max(0, toNumber(d.price, 0)),
        count: normalizeCount(d.count),
        images: images,
        img: images[0] || "",
        providers: providers,
        shop: providers.length ? providers[0].url : String(d.shop || "").trim(),
        checked: checked,
        enabled: toBool(d.enabled, true),
        acquiredAt: acquiredAt,
        condition: condition,
        primaryProviderId: d.primaryProviderId != null ? String(d.primaryProviderId) : null,
        order: toNumber(d.order, idx),
        pinned: toBool(d.pinned, false),
        inStock: providers.length ? providers[0].inStock : toBool(d.inStock, true),
        addedAt: normalizeDate(d.addedAt),
        conditionAt: normalizeDate(d.conditionAt),
        purchase: purchase,
        extraCosts: normalizeExtraCosts(d.extraCosts).concat(costFieldsAsExtras(d)),
        discount: normalizeDiscount(d.discount),
        specs: normalizeSpecs(d.specs),
        extra: collectExtra(d, KNOWN_ITEM_KEYS)
      });
      const it = out[out.length - 1];
      syncDerived(it);
      reconcileLifecycle(it);
    } catch (e) {
      out.skipped = (out.skipped || 0) + 1;
      reportError("normalize-item", e);
    }
  });
  validateItems(out, methodNames);
  return out;
}

const SPEC_BUILTIN_KINDS = ["weight", "dimsUnpacked", "dimsPacked"];
const SPEC_SHAPES = ["box", "cylinder"];

function blankSpecs() {
  return {
    weight: "", dimsUnpacked: "", dimsPacked: "",
    dimsPackedShape: "box",
    dimsPackedDims: { height: "", diameter: "" },
    custom: [],
    order: SPEC_BUILTIN_KINDS.slice()
  };
}

function dimsPackedTextFromShape(shape, dims, fallbackText) {
  const n = (x) => { const v = parseFloat(x); return isFinite(v) && v > 0 ? v : null; };
  if (shape === "cylinder") {
    const h = n(dims.height), d = n(dims.diameter);
    return (h == null || d == null) ? "" : ("\u00d8" + d + " x " + h + " cm");
  }
  return fallbackText;
}

function normalizeSpecOrder(rawOrder, customIds) {
  const seen = new Set();
  const out = [];
  const rest = new Set(customIds);
  if (Array.isArray(rawOrder)) {
    rawOrder.forEach(id => {
      const key = String(id || "");
      if (!key || seen.has(key)) return;
      if (SPEC_BUILTIN_KINDS.indexOf(key) >= 0 || rest.has(key)) {
        out.push(key);
        seen.add(key);
        rest.delete(key);
      }
    });
  }
  SPEC_BUILTIN_KINDS.forEach(k => { if (!seen.has(k)) { out.unshift(k); seen.add(k); } });
  customIds.forEach(id => { if (!seen.has(id)) { out.push(id); seen.add(id); } });
  return out;
}

function normalizeSpecs(raw) {
  const out = blankSpecs();
  if (raw == null || raw === "") return out;
  if (raw && typeof raw === "object" && !Array.isArray(raw)) {
    raw = Object.assign({}, raw);
    if (typeof raw.weightKg === "number" && !raw.weight) raw.weight = raw.weightKg + " kg";
    if (raw.packed && typeof raw.packed === "object" && !raw.dimsPacked) raw.dimsPacked = raw.packed.l + " x " + raw.packed.w + " x " + raw.packed.h + " cm";
  }
  if (typeof raw === "string" || typeof raw === "number") {
    const text = String(raw).trim();
    if (text) out.custom.push({ id: "spec-" + Date.now() + "-" + Math.random().toString(36).slice(2, 7), label: "Notes", value: text });
    out.order = normalizeSpecOrder(out.order, out.custom.map(f => f.id));
    return out;
  }
  if (typeof raw !== "object" || Array.isArray(raw)) return out;
  const str = (v) => (v == null || typeof v === "object") ? "" : String(v).trim();
  out.weight = str(raw.weight);
  out.dimsUnpacked = str(raw.dimsUnpacked);
  out.dimsPacked = str(raw.dimsPacked);
  out.dimsPackedShape = SPEC_SHAPES.indexOf(raw.dimsPackedShape) >= 0 ? raw.dimsPackedShape : "box";
  const rawDims = (raw.dimsPackedDims && typeof raw.dimsPackedDims === "object") ? raw.dimsPackedDims : {};
  out.dimsPackedDims = { height: str(rawDims.height), diameter: str(rawDims.diameter) };
  if (out.dimsPackedShape !== "box") {
    const derived = dimsPackedTextFromShape(out.dimsPackedShape, out.dimsPackedDims, out.dimsPacked);
    if (derived) out.dimsPacked = derived;
  }
  let list = raw.custom;
  if (list && typeof list === "object" && !Array.isArray(list)) {
    list = Object.keys(list).map(k => ({ label: k, value: list[k] }));
  }
  if (Array.isArray(list)) {
    list.forEach(f => {
      if (!f || typeof f !== "object") return;
      const label = cleanName(f.label);
      const value = str(f.value);
      if (!label && !value) return;
      out.custom.push({
        id: (f.id != null && String(f.id).trim()) || ("spec-" + Date.now() + "-" + Math.random().toString(36).slice(2, 7)),
        label: label,
        value: value
      });
    });
  }
  out.order = normalizeSpecOrder(raw.order, out.custom.map(f => f.id));
  return out;
}

function specsHasContent(specs) {
  if (!specs) return false;
  return !!(specs.weight || specs.dimsUnpacked || specs.dimsPacked || (specs.custom && specs.custom.length));
}

function reconcileSections(preferred, items) {
  const canon = new Map();
  const sections = [];
  const add = (raw) => {
    const name = cleanName(raw);
    if (!name) return;
    const k = name.toLowerCase();
    if (!canon.has(k)) { canon.set(k, name); sections.push(name); }
  };
  (preferred || []).forEach(add);
  items.forEach(i => { i.category = cleanName(i.category) || DEFAULT_SECTION; add(i.category); });
  items.forEach(i => { i.category = canon.get(nameKey(i.category)); });
  return sections;
}

function sectionsFromData(data, items) {
  const listed = Array.isArray(data && data.categories)
    ? data.categories.filter(x => typeof x === "string") : [];
  if (data && data.version >= FILE_VERSION) return reconcileSections(listed, items);

  const used = new Set(items.map(i => nameKey(i.category)));
  return reconcileSections(listed.filter(n => used.has(nameKey(n))), items);
}

function cleanWorkspaceId(raw) {
  const id = String(raw == null ? "" : raw).trim().replace(/[^\w-]/g, "").slice(0, 48);
  return id || newWorkspaceId();
}

function parseWorkspaceData(w, paymentMethodIds, methodNames, fallbackName) {
  const items = normalizeItems(w.items, paymentMethodIds, methodNames);
  const listed = Array.isArray(w.categories) ? w.categories.filter(x => typeof x === "string") : [];
  let sections;
  if (w.trimEmptySections) {
    const used = new Set(items.map(i => nameKey(i.category)));
    sections = reconcileSections(listed.filter(x => used.has(nameKey(x))), items);
  } else {
    sections = reconcileSections(listed, items);
  }
  renumberAll(items, sections);
  return {
    id: cleanWorkspaceId(w.id),
    name: cleanName(w.name) || fallbackName,
    emoji: cleanEmoji(w.emoji || ""),
    items: items,
    sections: sections,
    view: parseView(w.view),
    extra: collectExtra(w, KNOWN_WS_KEYS),
    skipped: items.skipped || 0
  };
}

function parseLibrary(data) {
  const mig = migrateLibrary(data);
  if (mig.newer) {
    throw new Error("this file was saved by a newer version of Inventory (format " + mig.from +
      ", this app reads up to " + FILE_VERSION + "). Update the app to open it");
  }
  const root = mig.data && typeof mig.data === "object" && !Array.isArray(mig.data) ? mig.data : {};
  const paymentMethods = normalizePaymentMethods(root.paymentMethods);
  const paymentMethodIds = paymentMethods.map(p => p.id);
  const methodNames = new Set(paymentMethods.map(p => pmKey(p.name)));
  const rawList = Array.isArray(root.workspaces) ? root.workspaces.filter(w => w && typeof w === "object") : [];
  const list = rawList.length ? rawList : [{ name: "Main", items: [], categories: [] }];
  const seen = new Set();
  const parsedWs = list.map((w, idx) => {
    const p = parseWorkspaceData(w, paymentMethodIds, methodNames, idx === 0 ? "Main" : "Workspace " + (idx + 1));
    while (seen.has(p.id)) p.id = newWorkspaceId();
    seen.add(p.id);
    return p;
  });
  const active = parsedWs.find(w => w.id === String(root.activeWorkspace || "")) || parsedWs[0];
  const meta = {
    title: cleanName(root.title || root.appName || (typeof root.name === "string" ? root.name : "")),
    currency: cleanName(root.currency),
    emoji: cleanEmoji(root.emoji || root.icon || ""),
    theme: normalizeTheme(root.theme),
    mode: root.mode === "dark" ? "dark" : (root.mode === "light" ? "light" : "")
  };
  const itemCount = parsedWs.reduce((sum, w) => sum + w.items.length, 0);
  let migration = null;
  if (mig.steps.length && (itemCount > 0 || mig.from > 0)) {
    migration = {
      from: mig.from,
      to: mig.to,
      steps: mig.steps.slice(),
      items: itemCount,
      backupText: backupBeforeMigration(data, mig.from)
    };
  }
  return {
    items: active.items,
    sections: active.sections,
    view: active.view,
    workspaces: parsedWs,
    activeId: active.id,
    meta: meta,
    extra: collectExtra(root, KNOWN_ROOT_KEYS),
    paymentMethods: paymentMethods,
    skipped: parsedWs.reduce((sum, w) => sum + w.skipped, 0),
    upgraded: !!migration,
    migration: migration
  };
}

function renumberAll(items, sections) {
  const secs = sections || state.sections || [];
  const ci = c => { const k = secs.indexOf(c); return k < 0 ? secs.length : k; };
  items.slice().sort((x, y) =>
    ci(x.category) - ci(y.category) ||
    (x.order || 0) - (y.order || 0) ||
    String(x.id).localeCompare(String(y.id))
  ).forEach((i, n) => { i.order = n; });
}

function renumberSection() {
  renumberAll(state.items, state.sections);
}

function nextOrder() {
  let max = -1;
  state.items.forEach(i => { if ((i.order || 0) > max) max = i.order || 0; });
  return max + 1;
}

function parseLibraryText(text) {
  const trimmed = String(text == null ? "" : text).trim();
  if (!trimmed) return blankParsed();
  let data;
  try {
    data = JSON.parse(trimmed);
  } catch (e) {
    throw new Error("not valid JSON (" + e.message + ")");
  }
  return parseLibrary(data);
}
