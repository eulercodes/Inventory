const priceFormatter = new Intl.NumberFormat("en-US");
function formatPrice(n) {
  if (!n || isNaN(n)) return "0";
  return priceFormatter.format(Number(n));
}
function escapeHtml(str) {
  if (str == null) return "";
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}
function escapeAttr(str) { return escapeHtml(str); }

function safeHref(raw) {
  const v = String(raw == null ? "" : raw).trim();
  if (!v) return "";
  if (/^(javascript|data|vbscript|file):/i.test(v)) return "";
  if (/^[a-z][a-z0-9+.-]*:/i.test(v) || /^[\/.]/.test(v)) return v;
  return "https://" + v;
}

function paymentMethodById(id) {
  return (state.paymentMethods || []).find(p => p.id === id) || null;
}

function providerDomain(raw) {
  const v = String(raw == null ? "" : raw).trim();
  if (!v) return "Provider";
  try {
    const href = safeHref(v) || v;
    const host = new URL(href).hostname.replace(/^www\./i, "");
    return host || v;
  } catch (e) {
    return v;
  }
}

const prefersReducedMotion = () =>
  window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

function sectionStats(name) {
  let count = 0, off = 0, total = 0, attention = 0;
  state.items.forEach(i => {
    if (i.category !== name) return;
    count++;
    if (i.enabled) total += lineTotal(i); else off++;
    if (needsAttention(i)) attention++;
  });
  return { count, off, total, attention };
}

function needsAttention(i) {
  return i.checked && (i.condition === "repair" || i.condition === "replace");
}

function sectionMetaHtml(name, hidden) {
  const s = sectionStats(name);
  const h = Number(hidden) || 0;
  return (h ? (s.count - h) + " of " + s.count + " shown" : s.count + " item" + (s.count !== 1 ? "s" : "")) +
    (s.off ? " (" + s.off + " off)" : "") +
    (s.attention ? " · <strong class=\"attn-count\">" + s.attention + " need" + (s.attention === 1 ? "s" : "") + " attention</strong>" : "") +
    " · Total: <strong>" + formatPrice(s.total) + "</strong> " + escapeHtml(currency());
}

function findSectionEl(name) {
  const list = Array.from(document.querySelectorAll("#content > .category"));
  return list.find(el => el.dataset.section === name) || list.find(el => el.dataset.combined === "1") || null;
}

const metaQueue = new Set();
let metaFrame = 0;

function flushSectionMeta() {
  metaFrame = 0;
  const names = Array.from(metaQueue);
  metaQueue.clear();
  names.forEach(n => {
    const el = findSectionEl(n);
    if (!el) return;
    const meta = el.querySelector(".category-meta");
    if (meta) meta.innerHTML = el.dataset.combined === "1" ? combinedMetaHtml(el.dataset.hidden) : sectionMetaHtml(n, el.dataset.hidden);
  });
}

function refreshSectionMeta(name) {
  metaQueue.add(name);
  if (!metaFrame) metaFrame = requestAnimationFrame(flushSectionMeta);
}

function filtersActive() {
  const f = view.filters;
  return !!(f.q || f.min != null || f.max != null || f.status.length || f.categories.length || !f.showDisabled);
}

function passesFilter(i) {
  const f = view.filters;
  if (!f.showDisabled && !i.enabled) return false;
  if (f.categories.length && f.categories.indexOf(i.category) === -1) return false;
  if (f.status.length && i.enabled && f.status.indexOf(itemStatus(i)) === -1) return false;
  if (f.min != null && (Number(i.price) || 0) < f.min) return false;
  if (f.max != null && (Number(i.price) || 0) > f.max) return false;
  if (f.q) {
    const hay = (i.nameEn + " " + i.nameFa + " " + i.category).toLowerCase();
    if (hay.indexOf(f.q.toLowerCase()) === -1) return false;
  }
  return true;
}

function isSectionPinned(name) { return view.pinnedSections.indexOf(name) >= 0; }

function arrangeWithPins(manual, isPinned, cmp, dir) {
  if (!cmp) return manual;
  const sign = dir === "asc" ? 1 : -1;
  const pins = manual.filter(isPinned);
  const rest = manual.filter(it => !isPinned(it)).sort((a, b) => sign * cmp(a, b));
  return pins.concat(rest);
}

function arrangeItems(list) {
  const manual = list.slice().sort((a, b) => (a.order || 0) - (b.order || 0));
  if (!view.items.on || view.items.sort === "manual") return manual;
  return arrangeWithPins(manual, it => it.pinned, ITEM_SORTS[view.items.sort], view.items.dir);
}

function splitGroups(items) {
  if (!grouping) return [{ key: "all", label: "", items: items }];
  const out = [];
  GROUPS.forEach(g => {
    const list = items.filter(i => groupOf(i) === g.key);
    if (list.length) out.push({ key: g.key, label: g.label, color: g.color, items: list });
  });
  return out;
}

function combinedMetaHtml(hidden) {
  const all = state.items;
  const h = Number(hidden) || 0;
  const on = all.filter(i => i.enabled);
  let total = 0;
  on.forEach(i => { total += lineTotal(i); });
  const attention = all.filter(needsAttention).length;
  return (h ? (all.length - h) + " of " + all.length + " shown" : all.length + " item" + (all.length !== 1 ? "s" : "")) +
    (attention ? " · <strong class=\"attn-count\">" + attention + " need" + (attention === 1 ? "s" : "") + " attention</strong>" : "") +
    " · Total: <strong>" + formatPrice(total) + "</strong> " + escapeHtml(currency());
}

function arrangeCombined(list) {
  const rank = new Map(state.sections.map((s, n) => [s, n]));
  const manual = list.slice().sort((a, b) => ((rank.get(a.category) || 0) - (rank.get(b.category) || 0)) || ((a.order || 0) - (b.order || 0)));
  if (!view.items.on || view.items.sort === "manual") return manual;
  return arrangeWithPins(manual, it => it.pinned, ITEM_SORTS[view.items.sort], view.items.dir);
}

function computeCombinedLayout() {
  state.items.forEach(item => { if (state.sections.indexOf(item.category) < 0) state.sections.push(item.category); });
  const visible = view.items.on ? state.items.filter(passesFilter) : state.items.slice();
  const entry = {
    name: "",
    combined: true,
    idx: 0,
    hidden: state.items.length - visible.length,
    items: arrangeCombined(visible),
    stats: null
  };
  entry.groups = splitGroups(entry.items);
  return [entry];
}

function computeLayout() {
  if (view.layout === "combined") return computeCombinedLayout();
  const buckets = new Map(state.sections.map(s => [s, []]));
  state.items.forEach(item => {
    if (!buckets.has(item.category)) { buckets.set(item.category, []); state.sections.push(item.category); }
    buckets.get(item.category).push(item);
  });

  const entries = Array.from(buckets.keys()).map((name, idx) => {
    const all = buckets.get(name);
    const visible = view.items.on ? all.filter(passesFilter) : all.slice();
    return {
      name: name,
      idx: idx,
      hidden: all.length - visible.length,
      items: arrangeItems(visible),
      stats: sectionStats(name)
    };
  });

  let out = entries;
  if (view.sections.on && view.sections.sort !== "manual") {
    out = arrangeWithPins(entries, e => isSectionPinned(e.name),
                          SECTION_SORTS[view.sections.sort], view.sections.dir);
  }

  if (view.sections.on && view.items.on && filtersActive()) out = out.filter(e => e.items.length > 0);
  out.forEach(e => { e.groups = splitGroups(e.items); });
  return out;
}
