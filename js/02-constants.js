function detectBrowser() {
  const ua = navigator.userAgent || "";
  if (/Firefox\/|FxiOS\//.test(ua)) return { name: "Firefox", engine: "gecko" };
  if (/Edg(e|A|iOS)?\//.test(ua))   return { name: "Edge", engine: "chromium" };
  if (/OPR\/|Opera/.test(ua))       return { name: "Opera", engine: "chromium" };
  if (navigator.brave)              return { name: "Brave", engine: "chromium" };
  if (/Chrome\/|Chromium\/|CriOS\//.test(ua)) return { name: "Chrome", engine: "chromium" };
  if (/Safari\//.test(ua))          return { name: "Safari", engine: "webkit" };
  return { name: "This browser", engine: "unknown" };
}
const BROWSER = detectBrowser();
const CAN_LINK = typeof window.showOpenFilePicker === "function";
const CAN_PICK_DIR = typeof window.showDirectoryPicker === "function";

const JSON_FILENAME = "LIBRARY.json";
const JSON_PATH = "./" + JSON_FILENAME;
const FILE_VERSION = 9;
const LITE_GLASS_CARDS = 60;
const DEFAULT_SECTION = "Other";
const DEFAULT_TITLE = "Inventory";
const DEFAULT_EMOJI = "📦";
function cleanEmoji(v) {

  let s = String(v == null ? "" : v).trim();
  if (!s) return "";
  s = s.replace(/[\uD800-\uDBFF](?![\uDC00-\uDFFF])|(?:^|[^\uD800-\uDBFF])[\uDC00-\uDFFF]/g, "");
  s = s.replace(/[\uFE0F\u200D]+$/g, "");
  if (!s.trim()) return "";
  return Array.from(s).slice(0, 4).join("");
}
const EMOJI_CHOICES = ["📦","🏕️","🎒","🧰","🍳","🛠️","💻","🎮","📚","🧪","🎨","🚲","🐾","🎸","🏠","🌱"];
const DEFAULT_CURRENCY = "Toman";
const DEFAULT_THEME = "ocean";
const THEMES = [
  { key: "ocean",    label: "Azure" },
  { key: "forest",   label: "Emerald" },
  { key: "sunset",   label: "Crimson" },
  { key: "lavender", label: "Violet" },
  { key: "graphite", label: "Mono" }
];
const THEME_KEYS = THEMES.map(t => t.key);
function normalizeTheme(raw) {
  const v = String(raw == null ? "" : raw).trim().toLowerCase();
  return THEME_KEYS.includes(v) ? v : "";
}

const CONDITIONS = [
  { key: "good",    label: "Good" },
  { key: "repair",  label: "Repair" },
  { key: "replace", label: "Replace" }
];
const CONDITION_KEYS = CONDITIONS.map(c => c.key);

const GROUPS = [
  { key: "tobuy",   label: "To buy",       color: "var(--topay)" },
  { key: "good",    label: "Owned · good", color: "var(--paid)" },
  { key: "repair",  label: "Needs repair", color: "var(--warn)" },
  { key: "replace", label: "To replace",   color: "var(--danger)" },
  { key: "off",     label: "Switched off", color: "var(--muted)" }
];
const STATUS_KEYS = ["tobuy", "good", "repair", "replace"];
function itemStatus(i) { return i.checked ? (i.condition || "good") : "tobuy"; }
function groupOf(i) { return i.enabled ? itemStatus(i) : "off"; }
function groupLabel(key) {
  const g = GROUPS.find(x => x.key === key);
  return g ? g.label : key;
}
function statusRank(i) {
  const idx = GROUPS.findIndex(g => g.key === groupOf(i));
  return idx < 0 ? GROUPS.length : idx;
}
function conditionLabel(key) {
  const c = CONDITIONS.find(x => x.key === key);
  return c ? c.label : "Set condition";
}

function normalizeCondition(raw) {
  const v = String(raw == null ? "" : raw).trim().toLowerCase();
  if (!v) return "";
  if (CONDITION_KEYS.includes(v)) return v;
  if (/(good|ok|fine|healthy|working|new)/.test(v)) return "good";
  if (/(repair|fix|broken|damag|service|maint)/.test(v)) return "repair";
  if (/(replace|buy|dead|retire|lost|worn)/.test(v)) return "replace";
  return "";
}

function normalizeDate(raw) {
  if (raw == null || raw === "") return "";
  if (typeof raw === "number") {
    const d = new Date(raw);
    return isNaN(d.getTime()) ? "" : toDateKey(d);
  }
  const v = String(raw).trim();
  if (!v) return "";
  const m = v.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (m) return m[1] + "-" + m[2] + "-" + m[3];
  const d = new Date(v);
  return isNaN(d.getTime()) ? "" : toDateKey(d);
}
function toDateKey(d) {
  const pad = n => (n < 10 ? "0" : "") + n;
  return d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate());
}
function today() { return toDateKey(new Date()); }

function normalizeExtraCosts(raw) {
  if (!Array.isArray(raw)) return [];
  const out = [];
  raw.forEach(d => {
    if (!d || typeof d !== "object") return;
    const label = cleanName(d.label != null ? d.label : d.name);
    const amount = Math.max(0, toNumber(d.amount != null ? d.amount : d.price, NaN));
    if (!label && !(amount > 0)) return;
    out.push({
      id: (d.id != null && String(d.id).trim()) || ("cost-" + Date.now() + "-" + Math.random().toString(36).slice(2, 7)),
      label: label || "Extra cost",
      amount: isNaN(amount) ? 0 : amount
    });
  });
  return out;
}
function extraCostsTotal(item) {
  return (item.extraCosts || []).reduce((sum, c) => sum + (Number(c.amount) || 0), 0);
}

const COST_FIELD_LABELS = [
  ["repairCost", "Repair"], ["shippingCost", "Shipping"], ["postCost", "Postage"],
  ["transmissionCost", "Shipping"], ["deliveryCost", "Delivery"], ["customsCost", "Customs"],
  ["extraCost", "Extra"], ["additionalCost", "Extra"]
];
function costFieldsAsExtras(d) {
  const out = [];
  COST_FIELD_LABELS.forEach(([key, label]) => {
    const v = toNumber(d[key], NaN);
    if (!isNaN(v) && v > 0) out.push({ id: "cost-legacy-" + key, label: label, amount: v });
  });
  return out;
}
function prettyDate(key) {
  if (!key) return "";
  const parts = key.split("-");
  const d = new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]));
  if (isNaN(d.getTime())) return key;
  return d.toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" });
}

const KNOWN_ITEM_KEYS = ["primaryProviderId","id","category","nameEn","nameFa","name","price","count","img","images","shop","providers",
                         "checked","enabled","acquiredAt","condition","status","acquiredDate","acquired",
                         "order","pinned","extraCosts","specs","addedAt","conditionAt","inStock","purchase","discount","weightKg","packed"];
function normalizeDiscount(raw) {
  if (!raw || typeof raw !== "object") return { type: "amount", value: 0 };
  const type = raw.type === "percent" ? "percent" : "amount";
  let value = Math.max(0, toNumber(raw.value, 0));
  if (type === "percent") value = Math.min(100, value);
  return { type: type, value: value };
}
const REMINDER_DAYS = 30;
const KNOWN_ROOT_KEYS = ["version","categories","sections","items","title","name","appName","currency",
                         "emoji","icon","theme","mode","view","paymentMethods","workspaces","activeWorkspace"];
const KNOWN_WS_KEYS = ["id","name","emoji","categories","view","items","trimEmptySections"];
function collectExtra(obj, known) {
  const extra = {};
  Object.keys(obj || {}).forEach(k => { if (known.indexOf(k) === -1) extra[k] = obj[k]; });
  return extra;
}
