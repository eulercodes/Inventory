function fmtNum(n, digits) {
  return Number(n).toLocaleString("en-US", { maximumFractionDigits: digits });
}
function fmtWeight(g) {
  if (!g || isNaN(g)) return "0 g";
  if (g >= 1000) return fmtNum(g / 1000, 2) + " kg";
  return fmtNum(g, g < 10 ? 1 : 0) + " g";
}
function fmtVolume(cm3) {
  if (!cm3 || isNaN(cm3)) return "0 L";
  if (cm3 >= 1e6) return fmtNum(cm3 / 1e6, 2) + " m³";
  if (cm3 >= 1000) return fmtNum(cm3 / 1000, cm3 < 10000 ? 2 : 1) + " L";
  return fmtNum(cm3, 0) + " cm³";
}

function normNumText(raw) {
  let s = String(raw == null ? "" : raw);
  s = s.replace(/[\u06F0-\u06F9]/g, c => String(c.charCodeAt(0) - 0x06F0))
       .replace(/[\u0660-\u0669]/g, c => String(c.charCodeAt(0) - 0x0660))
       .replace(/\u066B/g, ".")
       .replace(/[\u066C\u060C]/g, ",")
       .replace(/[×✕✖]/g, "x");
  s = s.replace(/(\d),(?=\d{3}(?!\d))/g, "$1");
  s = s.replace(/(\d),(\d{1,2})(?!\d)/g, "$1.$2");
  s = s.replace(/(\d)\s*x\s*(?=[\d.])/gi, "$1 x ");
  return s.toLowerCase().trim();
}

const WEIGHT_RE_SRC = "(\\d+(?:\\.\\d+)?)(?:\\s*(?:-|–|—|to)\\s*(\\d+(?:\\.\\d+)?))?\\s*(kilograms?|kilos?|kgs?|milligrams?|mgs?|grams?|grammes?|gr|g|pounds?|lbs?|ounces?|ozs?|کیلوگرم|کیلو|گرم)(?![a-z])";
function weightUnitGrams(u) {
  if (/^(kilo|kg|کیلو)/.test(u)) return 1000;
  if (/^(milli|mg)/.test(u)) return 0.001;
  if (/^(pound|lb)/.test(u)) return 453.59237;
  if (/^(ounce|oz)/.test(u)) return 28.349523125;
  return 1;
}
function parseWeightGrams(text) {
  const s = normNumText(text);
  if (!s) return null;
  const re = new RegExp(WEIGHT_RE_SRC, "g");
  let m, sum = 0, found = false;
  while ((m = re.exec(s))) {
    const a = parseFloat(m[1]);
    const b = m[2] != null ? parseFloat(m[2]) : a;
    sum += ((a + b) / 2) * weightUnitGrams(m[3]);
    found = true;
  }
  return found && sum > 0 ? sum : null;
}

const VOL_RE_SRC = "(\\d+(?:\\.\\d+)?)\\s*(milliliters?|millilitres?|ml|liters?|litres?|lt|l|cm3|cm³|cm\\^3|cc|m3|m³|m\\^3|لیتر)(?![a-z0-9³])";
function volumeUnitCm3(u) {
  if (/^m(3|³|\^3)/.test(u)) return 1e6;
  if (/^(milli|ml|cm|cc)/.test(u)) return 1;
  return 1000;
}
const DIM_RE_SRC = "(\\d+(?:\\.\\d+)?)(?:\\s*(millimet(?:er|re)s?|mm|centimet(?:er|re)s?|cm|met(?:er|re)s?|m|inches|inch|in|feet|foot|ft|میلی\\u200c?متر|سانتی\\u200c?متر|متر)(?![a-z]))?";
function lengthUnitCm(u) {
  if (!u) return null;
  if (/^(mm|milli|میلی)/.test(u)) return 0.1;
  if (/^(cm|centi|سانتی)/.test(u)) return 1;
  if (/^in/.test(u)) return 2.54;
  if (/^(ft|feet|foot)/.test(u)) return 30.48;
  return 100;
}
function parseDimsVolume(s) {
  const re = new RegExp(DIM_RE_SRC, "g");
  const toks = [];
  let m;
  while ((m = re.exec(s))) toks.push({ v: parseFloat(m[1]), f: lengthUnitCm(m[2]) });
  if (toks.length < 2) return null;
  let carry = null;
  for (let k = toks.length - 1; k >= 0; k--) {
    if (toks[k].f) carry = toks[k].f; else toks[k].f = carry || 1;
  }
  const d = toks.map(t => t.v * t.f);
  let vol = null;
  if (/[øⵁ⌀]|dia|قطر/.test(s)) {
    vol = Math.PI * Math.pow(d[0] / 2, 2) * d[1];
  } else if (d.length >= 3) {
    vol = d[0] * d[1] * d[2];
  }
  return vol && isFinite(vol) && vol > 0 ? vol : null;
}
function parseVolumeCm3(text) {
  const s = normNumText(text);
  if (!s) return null;
  const m = new RegExp(VOL_RE_SRC, "").exec(s);
  if (m) {
    const v = parseFloat(m[1]) * volumeUnitCm3(m[2]);
    return v > 0 ? v : null;
  }
  return parseDimsVolume(s);
}

function specCustomValue(sp, re) {
  const f = (sp.custom || []).find(x => re.test(String(x.label || "").toLowerCase()));
  return f ? f.value : "";
}
function calcWeightGrams(item) {
  const sp = item.specs || blankSpecs();
  let g = parseWeightGrams(sp.weight);
  if (g == null) g = parseWeightGrams(specCustomValue(sp, /weight|وزن/));
  return g;
}
function calcVolumeCm3(item) {
  const sp = item.specs || blankSpecs();
  const order = view.stats.volumeBasis === "unpacked"
    ? [sp.dimsUnpacked, sp.dimsPacked] : [sp.dimsPacked, sp.dimsUnpacked];
  const list = [specCustomValue(sp, /volume|حجم/)].concat(order);
  for (let k = 0; k < list.length; k++) {
    const v = parseVolumeCm3(list[k]);
    if (v != null) return v;
  }
  return null;
}

const metricCache = new Map();

function specFullSig(sp) {
  let s = [sp.weight, sp.dimsUnpacked, sp.dimsPacked, sp.dimsPackedShape,
    sp.dimsPackedDims ? sp.dimsPackedDims.height + "x" + sp.dimsPackedDims.diameter : ""].join("\u0001");
  const c = sp.custom || [];
  for (let k = 0; k < c.length; k++) s += "\u0001" + c[k].id + "\u0002" + c[k].label + "\u0002" + c[k].value;
  return s + "\u0001" + (sp.order || []).join(",");
}

function specSig(sp) {
  let s = sp.weight + "\u0001" + sp.dimsUnpacked + "\u0001" + sp.dimsPacked +
    "\u0001" + (sp.dimsPackedDims ? sp.dimsPackedDims.height + "x" + sp.dimsPackedDims.diameter : "");
  const c = sp.custom || [];
  for (let k = 0; k < c.length; k++) s += "\u0001" + c[k].label + "\u0002" + c[k].value;
  return s;
}

function itemMetrics(item) {
  const sig = specSig(item.specs || blankSpecs()) + "\u0003" + view.stats.volumeBasis;
  let e = metricCache.get(item.id);
  if (!e || e.sig !== sig) {
    e = { sig: sig, w: calcWeightGrams(item), v: calcVolumeCm3(item) };
    metricCache.set(item.id, e);
  }
  return e;
}

function itemWeightGrams(item) { return itemMetrics(item).w; }
function itemVolumeCm3(item) { return itemMetrics(item).v; }

function blankMetric() { return { sum: 0, have: 0, miss: [] }; }

function computeOverview(items) {
  const o = {
    paid: 0, topay: 0, extra: 0, discount: 0, totalAll: 0, offValue: 0, attention: 0, items: 0, units: 0, buyCount: 0,
    weight: { total: blankMetric(), owned: blankMetric(), tobuy: blankMetric() },
    volume: { total: blankMetric(), owned: blankMetric(), tobuy: blankMetric() }
  };
  (items || state.items).forEach(i => {
    if (needsAttention(i)) o.attention++;
    const p = lineTotal(i);
    o.totalAll += p;
    if (!i.enabled) { o.offValue += p; return; }
    o.extra += extraCostsTotal(i);
    o.discount += discountAmount(i);
    if (i.checked) o.paid += p; else { o.topay += p; o.buyCount++; }
    const qty = normalizeCount(i.count);
    o.items++;
    o.units += qty;
    const scope = i.checked ? "owned" : "tobuy";
    [["weight", itemWeightGrams], ["volume", itemVolumeCm3]].forEach(pair => {
      const per = pair[1](i);
      ["total", scope].forEach(s => {
        const m = o[pair[0]][s];
        if (per == null) m.miss.push(i.nameEn || "Unnamed");
        else { m.sum += per * qty; m.have++; }
      });
    });
  });
  o.total = o.paid + o.topay;
  return o;
}

function metricStat(kind, scope) {
  return function (o) {
    const m = o[kind][scope];
    const fmt = kind === "weight" ? fmtWeight : fmtVolume;
    const miss = m.miss.length;
    const all = m.have + miss;
    if (!all) return { text: fmt(0) };
    const tip = miss
      ? "Not counted (no readable " + kind + "): " + m.miss.slice(0, 12).join(", ") +
        (miss > 12 ? " and " + (miss - 12) + " more" : "")
      : "";
    if (!m.have) return { text: "-", sub: "no " + kind + " data", tip: tip };
    return { text: fmt(m.sum), sub: miss ? miss + " of " + all + " without " + kind : "", tip: tip };
  };
}

const STAT_DEFS = [
  { key: "paid", group: "Costs", label: "Owned", cls: "paid",
    desc: "Cost of the active items you already have.",
    get: o => ({ text: formatPrice(o.paid) }) },
  { key: "topay", group: "Costs", label: "To Buy", cls: "topay",
    desc: "Cost of the active items you still need to buy.",
    get: o => ({ text: formatPrice(o.topay) }) },
  { key: "total", group: "Costs", label: "Total", cls: "total",
    desc: "Owned plus To Buy. Items switched off are left out.",
    get: o => ({ text: formatPrice(o.total) }) },
  { key: "totalAll", group: "Costs", label: "Total (All)", cls: "total",
    desc: "Same as Total, but items switched off are counted too.",
    get: o => ({ text: formatPrice(o.totalAll) }) },
  { key: "offValue", group: "Costs", label: "Switched Off", cls: "neutral",
    desc: "Cost of items switched off: the gap between Total (All) and Total.",
    get: o => ({ text: formatPrice(o.offValue) }) },
  { key: "extra", group: "Costs", label: "Extra Costs", cls: "extra",
    desc: "Repairs, shipping and other extras on active items.",
    get: o => ({ text: formatPrice(o.extra) }) },
  { key: "discount", group: "Costs", label: "Discount Total", cls: "topay",
    desc: "Total amount taken off across active items, from per-item discounts.",
    get: o => ({ text: (o.discount > 0 ? "-" : "") + formatPrice(o.discount) }) },
  { key: "attention", group: "Items", label: "Needs Attention", cls: "attention",
    desc: "Owned items marked Needs repair or Replace.",
    get: o => ({ text: String(o.attention) }) },
  { key: "items", group: "Items", label: "Items", cls: "neutral",
    desc: "Number of items that are switched on.",
    get: o => ({ text: String(o.items) }) },
  { key: "units", group: "Items", label: "Units", cls: "neutral",
    desc: "Sum of the quantities of items that are switched on.",
    get: o => ({ text: String(o.units) }) },
  { key: "weight", group: "Weight", label: "Weight", cls: "weight",
    desc: "All active items, times their quantity.", get: metricStat("weight", "total") },
  { key: "weightOwned", group: "Weight", label: "Weight (Owned)", cls: "weight",
    desc: "Items you already have.", get: metricStat("weight", "owned") },
  { key: "weightToBuy", group: "Weight", label: "Weight (To Buy)", cls: "weight",
    desc: "Items you still need to buy.", get: metricStat("weight", "tobuy") },
  { key: "volume", group: "Volume", label: "Volume", cls: "volume",
    desc: "All active items, times their quantity.", get: metricStat("volume", "total") },
  { key: "volumeOwned", group: "Volume", label: "Volume (Owned)", cls: "volume",
    desc: "Items you already have.", get: metricStat("volume", "owned") },
  { key: "volumeToBuy", group: "Volume", label: "Volume (To Buy)", cls: "volume",
    desc: "Items you still need to buy.", get: metricStat("volume", "tobuy") }
];
const STAT_KEYS = STAT_DEFS.map(d => d.key);
const STAT_DEFAULT_VISIBLE = ["paid", "topay", "total", "attention", "extra", "discount", "weight", "volume"];

const BL_OPTIONS = [
  { group: "Each line shows", items: [
    { key: "name2", label: "Second name / note" },
    { key: "img", label: "Picture" },
    { key: "link", label: "Shop link" },
    { key: "weight", label: "Weight" },
    { key: "dims", label: "Dimensions" },
    { key: "fields", label: "Other details" }
  ]},
  { group: "Numbers", items: [
    { key: "qty", label: "Quantity" },
    { key: "unit", label: "Price per unit" },
    { key: "extra", label: "Extra costs" },
    { key: "total", label: "Total price" }
  ]},
  { group: "Layout", items: [
    { key: "tick", label: "Tick box" },
    { key: "group", label: "Group by section" },
    { key: "totals", label: "Totals at the bottom" }
  ]}
];
const BL_KEYS = [].concat.apply([], BL_OPTIONS.map(g => g.items.map(o => o.key)));
const BL_DEFAULT_COLS = ["tick", "name2", "link", "qty", "unit", "total", "group", "totals"];
