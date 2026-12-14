function baseTotal(item) {
  return (Number(item.price) || 0) * normalizeCount(item.count);
}
function preDiscountTotal(item) {
  return baseTotal(item) + extraCostsTotal(item);
}
function discountAmount(item) {
  const d = item.discount;
  if (!d || !(Number(d.value) > 0)) return 0;
  const pre = preDiscountTotal(item);
  let amt;
  if (d.type === "percent") amt = pre * (Math.min(100, Math.max(0, Number(d.value) || 0)) / 100);
  else amt = Math.max(0, Number(d.value) || 0);
  return Math.min(pre, Math.max(0, amt));
}
function lineTotal(item) {
  return Math.max(0, preDiscountTotal(item) - discountAmount(item));
}
function extraSumText(item) {
  const n = (item.extraCosts || []).length;
  if (!n) return "None";
  return "+" + formatPrice(extraCostsTotal(item)) + " (" + n + ")";
}
function discountSumText(item) {
  const d = item.discount;
  if (!d || !(Number(d.value) > 0)) return "None";
  const amt = discountAmount(item);
  if (d.type === "percent") return "-" + fmtNum(d.value, 2) + "% (" + formatPrice(amt) + ")";
  return "-" + formatPrice(amt);
}

function serializeView(v, sections) {
  return {
    items:    { on: !!v.items.on, sort: v.items.sort, dir: v.items.dir },
    sections: { on: !!v.sections.on, sort: v.sections.sort, dir: v.sections.dir },
    filters: {
      q: v.filters.q,
      min: v.filters.min,
      max: v.filters.max,
      status: v.filters.status.slice(),
      categories: v.filters.categories.filter(n => sections.indexOf(n) >= 0),
      showDisabled: !!v.filters.showDisabled
    },
    layout: v.layout,
    pinnedSections: v.pinnedSections.filter(n => sections.indexOf(n) >= 0),
    stats: { visible: v.stats.visible.slice(), volumeBasis: v.stats.volumeBasis },
    buylist: { cols: v.buylist.cols.slice(), link: v.buylist.link },
    collapse: { groups: v.collapse.groups.slice() }
  };
}

function serializeWorkspace(ws) {
  return Object.assign({}, ws.extra || {}, {
    id: ws.id,
    name: ws.name,
    emoji: ws.emoji || "",
    categories: ws.sections.slice(),
    view: serializeView(ws.view, ws.sections),
    items: ws.items.map(serializeItem)
  });
}

function serializeForFile() {
  stashActiveWorkspace();
  return Object.assign({}, state.extra || {}, {
    version: FILE_VERSION,
    title: state.meta.title || DEFAULT_TITLE,
    emoji: appEmoji(),
    theme: appTheme(),
    mode: appMode(),
    currency: currency(),
    paymentMethods: (state.paymentMethods || []).map(p => ({ id: p.id, name: p.name, logoUrl: p.logoUrl || "" })),
    activeWorkspace: activeWorkspaceId,
    workspaces: workspaces.map(serializeWorkspace)
  });
}

function slimSpecs(sp) {
  sp = sp || {};
  const out = {};
  const w = String(sp.weight || "").trim();
  const wm = w.match(/^(\d+(?:\.\d+)?)\s*(kg|g)$/i);
  if (wm) out.weightKg = +(parseFloat(wm[1]) / (wm[2].toLowerCase() === "g" ? 1000 : 1)).toFixed(4);
  else if (w) out.weight = w;
  const du = String(sp.dimsUnpacked || "").trim();
  if (du) out.dimsUnpacked = du;
  const dp = String(sp.dimsPacked || "").trim();
  const dm = dp.match(/^(\d+(?:\.\d+)?)\s*[x\u00d7]\s*(\d+(?:\.\d+)?)\s*[x\u00d7]\s*(\d+(?:\.\d+)?)\s*cm$/i);
  if (dm) out.packed = { l: +dm[1], w: +dm[2], h: +dm[3] };
  else if (dp) out.dimsPacked = dp;
  if (sp.dimsPackedShape === "cylinder") {
    out.dimsPackedShape = "cylinder";
    out.dimsPackedDims = { height: (sp.dimsPackedDims && sp.dimsPackedDims.height) || "", diameter: (sp.dimsPackedDims && sp.dimsPackedDims.diameter) || "" };
  }
  const custom = (sp.custom || []).map(f => ({ id: f.id, label: f.label, value: f.value }));
  if (custom.length) {
    out.custom = custom;
    const ord = sp.order || [];
    const dflt = SPEC_BUILTIN_KINDS.concat(custom.map(f => f.id));
    if (ord.join("|") !== dflt.join("|")) out.order = ord.slice();
  }
  return out;
}

function serializeItem(i) {
  const o = Object.assign({}, i.extra || {}, {
    id: i.id,
    category: i.category,
    nameEn: i.nameEn,
    count: normalizeCount(i.count),
    images: (i.images || []).slice(),
    providers: (i.providers || []).map(p => ({ id: p.id, url: p.url, price: p.price, inStock: p.inStock !== false })),
    checked: !!i.checked,
    enabled: !!i.enabled,
    order: i.order || 0,
    pinned: !!i.pinned,
    purchase: { cash: !!(i.purchase && i.purchase.cash), bnpl: (i.purchase && i.purchase.bnpl) ? i.purchase.bnpl.slice() : [] },
    extraCosts: (i.extraCosts || []).map(c => ({ id: c.id, label: c.label, amount: c.amount }))
  });
  if (i.nameFa) o.nameFa = i.nameFa;
  if (i.providers && i.providers.length) o.primaryProviderId = i.primaryProviderId;
  else { o.price = i.price || 0; o.inStock = i.inStock !== false; if (i.shop) o.shop = i.shop; }
  if (i.acquiredAt) o.acquiredAt = i.acquiredAt;
  if (i.condition) { o.condition = i.condition; if (i.conditionAt) o.conditionAt = i.conditionAt; }
  if (i.addedAt) o.addedAt = i.addedAt;
  if (i.discount && Number(i.discount.value) > 0) o.discount = { type: i.discount.type, value: i.discount.value };
  const sp = slimSpecs(i.specs);
  if (Object.keys(sp).length) o.specs = sp;
  return o;
}
