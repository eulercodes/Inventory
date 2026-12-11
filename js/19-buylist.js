const buylistBg = document.getElementById("buylist-bg");

function blHas(key) { return view.buylist.cols.indexOf(key) >= 0; }

function buyListGroups() {
  let entries = state.sections.map(name => ({
    name: name,
    stats: sectionStats(name),
    items: state.items.filter(i => i.category === name && i.enabled && !i.checked)
  }));
  if (view.sections.on && view.sections.sort !== "manual") {
    entries = arrangeWithPins(entries, e => isSectionPinned(e.name),
                              SECTION_SORTS[view.sections.sort], view.sections.dir);
  }
  entries.forEach(e => { e.items = arrangeItems(e.items); });
  return entries.filter(e => e.items.length);
}

function blLinkText(i, forText) {
  const href = safeHref(i.shop);
  if (!href) return "";
  if (view.buylist.link === "domain") {
    try { return new URL(href).hostname.replace(/^www\./, ""); } catch (e) { return href; }
  }
  return forText ? href : href.replace(/^https?:\/\//i, "").replace(/\/$/, "");
}

function blDetailText(i) {
  const sp = normalizeSpecs(i.specs);
  const parts = [];
  if (blHas("weight") && sp.weight) parts.push("Weight: " + sp.weight);
  if (blHas("dims")) {
    if (sp.dimsUnpacked) parts.push("Size: " + sp.dimsUnpacked);
    if (sp.dimsPacked) parts.push("Packed: " + sp.dimsPacked);
  }
  if (blHas("fields")) sp.custom.forEach(f => parts.push((f.label ? f.label + ": " : "") + f.value));
  return parts.join("  ·  ");
}

function blSummary(groups) {
  const items = [].concat.apply([], groups.map(g => g.items));
  const s = { items: items.length, units: 0, price: 0, grams: 0, unknown: 0 };
  items.forEach(i => {
    const q = normalizeCount(i.count);
    s.units += q;
    s.price += lineTotal(i);
    const w = itemWeightGrams(i);
    if (w == null) s.unknown++; else s.grams += w * q;
  });
  return s;
}

const BL_DOC_CSS =
  "*{box-sizing:border-box}" +
  "body{margin:0;padding:20px 24px;background:#fff;color:#111;font:13px/1.4 -apple-system,'Segoe UI',Roboto,Helvetica,Arial,sans-serif}" +
  "h1{margin:0 0 2px;font-size:21px}" +
  ".meta{margin:0 0 16px;color:#555;font-size:12px}" +
  "table{width:100%;border-collapse:collapse}" +
  "thead{display:table-header-group}" +
  "th{padding:4px 6px;border-bottom:2px solid #111;color:#555;font-size:11px;font-weight:600;text-align:left}" +
  "td{padding:8px 6px;border-bottom:1px solid #bbb;vertical-align:top}" +
  ".n{text-align:right;white-space:nowrap;font-variant-numeric:tabular-nums}" +
  "th.n{text-align:right}" +
  ".tk{width:28px}" +
  ".box{display:inline-block;width:16px;height:16px;border:1.6px solid #111;border-radius:3px}" +
  ".im{width:58px}.im img{display:block;width:48px;height:48px;object-fit:contain}" +
  ".nm{font-weight:700}.fa{color:#333}" +
  ".det{margin-top:1px;color:#555;font-size:11.5px}" +
  ".lnk{margin-top:2px;font-size:11px;word-break:break-all}.lnk a{color:#111;text-decoration:none}" +
  "tr{break-inside:avoid}" +
  "tr.sec td{padding:6px;background:#ececec;border-bottom:1px solid #111;font-weight:800;break-after:avoid}" +
  ".sum{display:flex;flex-wrap:wrap;gap:6px 26px;margin-top:16px;padding-top:9px;border-top:2px solid #111;font-size:13px}" +
  ".sum span{margin-right:6px;color:#555}" +
  ".empty{padding:30px 0;color:#555;font-size:14px}" +
  "@page{margin:14mm}" +
  "@media print{body{padding:0}}";

function buildBuyListHtml() {
  const groups = buyListGroups();
  const cur = currency();
  const grouped = blHas("group");
  const hasPrice = blHas("unit") || blHas("total") || blHas("extra");

  const heads = [];
  if (blHas("tick")) heads.push('<th class="tk"></th>');
  if (blHas("img")) heads.push('<th class="im"></th>');
  heads.push("<th>Item</th>");
  if (blHas("qty")) heads.push('<th class="n">Qty</th>');
  if (blHas("unit")) heads.push('<th class="n">Each</th>');
  if (blHas("extra")) heads.push('<th class="n">Extra</th>');
  if (blHas("total")) heads.push('<th class="n">Total</th>');
  const ncol = heads.length;

  function rowHtml(i) {
    let tr = "<tr>";
    if (blHas("tick")) tr += '<td class="tk"><span class="box"></span></td>';
    if (blHas("img")) {
      const src = safeHref(i.img);
      tr += '<td class="im">' + (src ? '<img src="' + escapeAttr(src) + '" alt="" referrerpolicy="no-referrer">' : "") + "</td>";
    }
    let nm = '<div class="nm" dir="auto">' + escapeHtml(i.nameEn || "Unnamed") + "</div>";
    if (blHas("name2") && i.nameFa) nm += '<div class="fa" dir="auto">' + escapeHtml(i.nameFa) + "</div>";
    if (!grouped) nm += '<div class="det" dir="auto">' + escapeHtml(i.category) + "</div>";
    const det = blDetailText(i);
    if (det) nm += '<div class="det" dir="auto">' + escapeHtml(det) + "</div>";
    if (blHas("link")) {
      const href = safeHref(i.shop);
      if (href) nm += '<div class="lnk"><a href="' + escapeAttr(href) + '" target="_blank" rel="noopener">' +
        escapeHtml(blLinkText(i)) + "</a></div>";
    }
    tr += "<td>" + nm + "</td>";
    if (blHas("qty")) tr += '<td class="n">' + normalizeCount(i.count) + "</td>";
    if (blHas("unit")) tr += '<td class="n">' + (Number(i.price) > 0 ? formatPrice(i.price) : "-") + "</td>";
    if (blHas("extra")) {
      const ex = extraCostsTotal(i);
      tr += '<td class="n">' + (ex > 0 ? "+" + formatPrice(ex) : "") + "</td>";
    }
    if (blHas("total")) tr += '<td class="n"><b>' + formatPrice(lineTotal(i)) + "</b></td>";
    return tr + "</tr>";
  }

  let body = "";
  groups.forEach(g => {
    if (grouped) {
      const showSub = blHas("total") && blHas("totals");
      const sub = g.items.reduce((s, i) => s + lineTotal(i), 0);
      body += '<tr class="sec"><td colspan="' + (showSub ? ncol - 1 : ncol) + '" dir="auto">' + escapeHtml(g.name) + "</td>" +
        (showSub ? '<td class="n">' + formatPrice(sub) + "</td>" : "") + "</tr>";
    }
    g.items.forEach(i => { body += rowHtml(i); });
  });

  let sumHtml = "";
  if (groups.length && blHas("totals")) {
    const s = blSummary(groups);
    sumHtml = '<div class="sum"><div><span>Items</span><b>' + s.items + "</b></div>" +
      "<div><span>Units</span><b>" + s.units + "</b></div>" +
      "<div><span>Total</span><b>" + formatPrice(s.price) + " " + escapeHtml(cur) + "</b></div>" +
      (blHas("weight")
        ? "<div><span>Weight</span><b>" + (s.unknown === s.items ? "-" : fmtWeight(s.grams)) + "</b>" +
          (s.unknown && s.unknown < s.items ? " <span>(" + s.unknown + " unknown)</span>" : "") + "</div>"
        : "") +
      "</div>";
  }

  const table = groups.length
    ? "<table><thead><tr>" + heads.join("") + "</tr></thead><tbody>" + body + "</tbody></table>" + sumHtml
    : '<div class="empty">Nothing left to buy. Every active item is already acquired.</div>';

  return "<!DOCTYPE html><html><head><meta charset=\"utf-8\"><title>" + escapeHtml(appTitle()) +
    " - Shopping list</title><style>" + BL_DOC_CSS + "</style></head><body><h1 dir=\"auto\">" +
    escapeHtml(appTitle()) + " - Shopping list</h1><p class=\"meta\">" + escapeHtml(prettyDate(today())) +
    (hasPrice ? " · Prices in " + escapeHtml(cur) : "") + "</p>" + table + "</body></html>";
}

function buildBuyListText() {
  const groups = buyListGroups();
  const cur = currency();
  const lines = [appTitle() + " - Shopping list", prettyDate(today()), ""];
  if (!groups.length) { lines.push("Nothing left to buy."); return lines.join("\n"); }
  const tick = blHas("tick") ? "[ ] " : "- ";
  groups.forEach(g => {
    if (blHas("group")) lines.push("== " + g.name + " ==");
    g.items.forEach(i => {
      let head = tick + (i.nameEn || "Unnamed");
      if (blHas("name2") && i.nameFa) head += " (" + i.nameFa + ")";
      const nums = [];
      if (blHas("qty")) nums.push("x" + normalizeCount(i.count));
      if (blHas("unit")) nums.push(formatPrice(i.price) + " each");
      if (blHas("extra") && extraCostsTotal(i) > 0) nums.push("+" + formatPrice(extraCostsTotal(i)) + " extra");
      if (blHas("total")) nums.push("total " + formatPrice(lineTotal(i)) + " " + cur);
      lines.push(head + (nums.length ? " - " + nums.join(" | ") : ""));
      if (!blHas("group")) lines.push("    " + i.category);
      const det = blDetailText(i);
      if (det) lines.push("    " + det);
      if (blHas("link")) {
        const l = blLinkText(i, true);
        if (l) lines.push("    " + l);
      }
    });
    if (blHas("group")) lines.push("");
  });
  if (blHas("totals")) {
    const s = blSummary(groups);
    lines.push("Items: " + s.items + " | Units: " + s.units + " | Total: " + formatPrice(s.price) + " " + cur);
    if (blHas("weight") && s.unknown < s.items) {
      lines.push("Weight: " + fmtWeight(s.grams) + (s.unknown ? " (" + s.unknown + " unknown)" : ""));
    }
  }
  return lines.join("\n").replace(/\n+$/, "");
}

function buildBuyListOptions() {
  let html = "";
  BL_OPTIONS.forEach(g => {
    html += '<div class="pin-sub">' + escapeHtml(g.group) + '</div><div class="bl-checks">';
    g.items.forEach(o => {
      html += '<label class="check"><input type="checkbox" data-bl="' + o.key + '"' +
        (blHas(o.key) ? " checked" : "") + "> " + escapeHtml(o.label) + "</label>";
    });
    html += "</div>";
  });
  html += '<div class="field" style="margin-top:12px"><label for="bl-link">Shop link shows</label>' +
    '<select id="bl-link"><option value="full">The full link</option>' +
    '<option value="domain">Shop name only</option></select></div>';
  document.getElementById("bl-options").innerHTML = html;
  document.getElementById("bl-link").value = view.buylist.link;
}

function refreshBuyListPreview() {
  const has = buyListGroups().length > 0;
  document.getElementById("bl-frame").srcdoc = buildBuyListHtml();
  ["bl-print", "bl-download", "bl-copy", "bl-csv"].forEach(id => { document.getElementById(id).disabled = !has; });
}

function openBuyListModal() {
  if (needsList()) return;
  buildBuyListOptions();
  refreshBuyListPreview();
  buylistBg.classList.add("show");
  buylistBg.firstElementChild.scrollTop = 0;
  const firstOpt = document.querySelector("#bl-options input");
  if (firstOpt) firstOpt.focus({ preventScroll: true });
}
function closeBuyListModal() { buylistBg.classList.remove("show"); }

document.getElementById("buylist-btn").addEventListener("click", openBuyListModal);
document.getElementById("bl-close").addEventListener("click", closeBuyListModal);
buylistBg.addEventListener("click", (e) => { if (e.target === buylistBg) closeBuyListModal(); });
document.getElementById("bl-options").addEventListener("change", (e) => {
  if (e.target.matches("input[data-bl]")) {
    const on = Array.from(document.querySelectorAll("#bl-options input[data-bl]:checked")).map(cb => cb.dataset.bl);
    view.buylist.cols = BL_KEYS.filter(k => on.indexOf(k) >= 0);
  } else if (e.target.id === "bl-link") {
    view.buylist.link = e.target.value === "domain" ? "domain" : "full";
  } else {
    return;
  }
  persist();
  refreshBuyListPreview();
});

document.getElementById("bl-print").addEventListener("click", () => {
  const frame = document.getElementById("bl-frame");
  if (!frame.contentWindow) return;
  frame.contentWindow.focus();
  frame.contentWindow.print();
});

document.getElementById("bl-download").addEventListener("click", () => {
  const blob = new Blob([buildBuyListHtml()], { type: "text/html" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = "buy-list-" + today() + ".html";
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
});

document.getElementById("bl-copy").addEventListener("click", async () => {
  const text = buildBuyListText();
  try {
    await navigator.clipboard.writeText(text);
    showToast("Shopping list copied as text.", "success");
  } catch (err) {
    const ta = document.createElement("textarea");
    ta.value = text;
    ta.style.position = "fixed";
    ta.style.opacity = "0";
    document.body.appendChild(ta);
    ta.select();
    let ok = false;
    try { ok = document.execCommand("copy"); } catch (e2) { ok = false; }
    ta.remove();
    showToast(ok ? "Shopping list copied as text." : "Could not copy the list.", ok ? "success" : "error");
  }
});

function downloadBlob(blob, name) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function csvCell(v) {
  if (v == null) return "";
  if (typeof v === "number") return isFinite(v) ? String(v) : "";
  let s = String(v);
  if (/^[=+\-@\t\r]/.test(s)) s = "'" + s;
  return /[",\r\n]/.test(s) || /^\s|\s$/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
}

function buildCsv(rows) {
  return "\uFEFF" + rows.map(r => r.map(csvCell).join(",")).join("\r\n") + "\r\n";
}

function csvDownload(rows, name) {
  downloadBlob(new Blob([buildCsv(rows)], { type: "text/csv;charset=utf-8" }), name);
}

function specParts(i) {
  const sp = normalizeSpecs(i.specs);
  return {
    weight: sp.weight || "",
    size: sp.dimsUnpacked || "",
    packed: sp.dimsPacked || "",
    details: (sp.custom || []).map(f => (f.label ? f.label + ": " : "") + f.value).join("; ")
  };
}

function sumBy(list, fn) {
  return list.reduce((s, i) => s + fn(i), 0);
}

function buildBuyListCsv() {
  const groups = buyListGroups();
  const items = [].concat.apply([], groups.map(g => g.items));
  const cur = currency();
  const cols = [
    { h: "Section", f: i => i.category },
    { h: "Item", f: i => i.nameEn || "Unnamed", t: () => "Total" }
  ];
  if (blHas("name2")) cols.push({ h: "Second name", f: i => i.nameFa || "" });
  if (blHas("tick")) cols.push({ h: "Bought", f: () => "" });
  if (blHas("qty")) cols.push({ h: "Qty", f: i => normalizeCount(i.count), t: list => sumBy(list, i => normalizeCount(i.count)) });
  if (blHas("unit")) cols.push({ h: "Each (" + cur + ")", f: i => Number(i.price) || 0 });
  if (blHas("extra")) cols.push({ h: "Extra costs (" + cur + ")", f: i => extraCostsTotal(i), t: list => sumBy(list, i => extraCostsTotal(i)) });
  if (blHas("total")) cols.push({ h: "Total (" + cur + ")", f: i => lineTotal(i), t: list => sumBy(list, i => lineTotal(i)) });
  if (blHas("weight")) cols.push({ h: "Weight", f: i => specParts(i).weight });
  if (blHas("dims")) {
    cols.push({ h: "Size", f: i => specParts(i).size });
    cols.push({ h: "Packed size", f: i => specParts(i).packed });
  }
  if (blHas("fields")) cols.push({ h: "Details", f: i => specParts(i).details });
  if (blHas("link")) cols.push({ h: "Link", f: i => safeHref(i.shop) });
  const rows = [cols.map(c => c.h)];
  items.forEach(i => rows.push(cols.map(c => c.f(i))));
  if (items.length && blHas("totals")) rows.push(cols.map(c => c.t ? c.t(items) : ""));
  return rows;
}

function purchaseText(i) {
  const pu = purchaseOf(i);
  const names = (pu.bnpl || []).map(id => {
    const m = paymentMethodById(id);
    return m ? m.name : id;
  });
  return names.length ? names.join("; ") : "Cash";
}

function buildInventoryCsv() {
  const cur = currency();
  const rows = [[
    "Section", "Item", "Second name", "Status", "Qty",
    "Each (" + cur + ")", "Extra costs (" + cur + ")", "Discount (" + cur + ")", "Line total (" + cur + ")",
    "Added", "Acquired", "In stock", "Payment", "Shop link", "Weight", "Size", "Packed size", "Details"
  ]];
  const known = new Set(state.sections);
  const ordered = [];
  state.sections.forEach(name => {
    state.items.filter(i => i.category === name)
      .sort((a, b) => (a.order || 0) - (b.order || 0))
      .forEach(i => ordered.push(i));
  });
  state.items.filter(i => !known.has(i.category)).forEach(i => ordered.push(i));
  ordered.forEach(i => {
    const sp = specParts(i);
    rows.push([
      i.category, i.nameEn || "Unnamed", i.nameFa || "", groupLabel(groupOf(i)), normalizeCount(i.count),
      Number(i.price) || 0, extraCostsTotal(i), discountAmount(i), lineTotal(i),
      i.addedAt || "", i.acquiredAt || "", i.inStock === false ? "No" : "Yes", purchaseText(i),
      safeHref(i.shop), sp.weight, sp.size, sp.packed, sp.details
    ]);
  });
  return rows;
}

document.getElementById("bl-csv").addEventListener("click", () => {
  csvDownload(buildBuyListCsv(), "buy-list-" + today() + ".csv");
});

document.getElementById("export-csv-btn").addEventListener("click", () => {
  if (needsList()) return;
  if (!state.items.length) { showToast("Nothing to export yet.", "info"); return; }
  csvDownload(buildInventoryCsv(), asciiSlug(appTitle()) + "-inventory-" + today() + ".csv");
});

if (!CAN_PICK_DIR) document.getElementById("images-out-btn").style.display = "none";
