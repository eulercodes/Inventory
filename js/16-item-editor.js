let totalsFrame = 0;
let lastStatsHtml = null;

function updateTotals() {
  if (totalsFrame) return;
  totalsFrame = requestAnimationFrame(flushTotals);
}

function flushTotals() {
  totalsFrame = 0;
  const host = document.getElementById("stat-cards");
  if (!host) return;
  const o = computeOverview();
  const statsHtml = STAT_DEFS.filter(d => view.stats.visible.indexOf(d.key) >= 0).map(d => {
    const r = d.get(o);
    return '<div class="stat ' + d.cls + '" data-stat="' + d.key + '"' +
      (r.tip ? ' title="' + escapeAttr(r.tip) + '"' : "") + ">" +
      '<div class="label">' + escapeHtml(d.label) + "</div>" +
      '<div class="value">' + escapeHtml(r.text) + "</div>" +
      (r.sub ? '<div class="sub">' + escapeHtml(r.sub) + "</div>" : "") + "</div>";
  }).join("");
  if (statsHtml !== lastStatsHtml || !host.firstChild) {
    host.innerHTML = statsHtml;
    lastStatsHtml = statsHtml;
  }
  const bb = document.getElementById("buylist-btn");
  if (bb) bb.textContent = o.buyCount ? "Shopping list (" + o.buyCount + ")" : "Shopping list";
  updateRemindersBadge();
  renderSidebar();
}

const modalBg = document.getElementById("modal-bg");
const modalTitle = document.getElementById("modal-title");
const catSelect = document.getElementById("m-cat");

let editingId = null;
let specDraft = [];

function newSpecId() { return "spec-" + Date.now() + "-" + Math.random().toString(36).slice(2, 7); }

const SPEC_BUILTIN_META = {
  weight: { label: "Weight", placeholder: "e.g. 1.2 kg" },
  dimsUnpacked: { label: "Dimensions (unpacked)", placeholder: "e.g. 60 x 40 x 20 cm" },
  dimsPacked: { label: "Dimensions (packed)", placeholder: "e.g. 30 x 20 x 15 cm" }
};

function specRowHtml(f, idx, total) {
  const isBuiltin = f.kind !== "custom";
  const controls =
    '<span class="spec-row-controls">' +
      '<button type="button" class="spec-move" data-dir="up"' + (idx === 0 ? " disabled" : "") +
        ' title="Move up" aria-label="Move up">\u2191</button>' +
      '<button type="button" class="spec-move" data-dir="down"' + (idx === total - 1 ? " disabled" : "") +
        ' title="Move down" aria-label="Move down">\u2193</button>' +
      '<button type="button" class="spec-row-del" title="Remove" aria-label="Remove ' +
        escapeAttr(isBuiltin ? SPEC_BUILTIN_META[f.kind].label : (f.label || "field")) + '">&times;</button>' +
    '</span>';

  const top = isBuiltin
    ? '<span class="spec-row-badge">' + escapeHtml(SPEC_BUILTIN_META[f.kind].label) + '</span>' + controls
    : '<input type="text" class="spec-row-label-input" data-field="label" maxlength="40" placeholder="Field name" value="' +
        escapeAttr(f.label) + '">' + controls;

  let body;
  if (f.kind === "dimsPacked") {
    const shape = SPEC_SHAPES.indexOf(f.shape) >= 0 ? f.shape : "box";
    const dims = f.dims || {};
    const shapeSelect =
      '<select class="spec-row-shape" data-field="shape">' +
        '<option value="box"' + (shape === "box" ? " selected" : "") + '>Box (L x W x H)</option>' +
        '<option value="cylinder"' + (shape === "cylinder" ? " selected" : "") + '>Cylinder (height x base diameter)</option>' +
      '</select>';
    let inputs;
    if (shape === "cylinder") {
      inputs = '<div class="spec-row-dims-inputs">' +
        '<label class="spec-row-dim"><span>Height (cm)</span><input type="number" min="0" step="any" class="spec-row-input" data-field="height" value="' + escapeAttr(dims.height) + '"></label>' +
        '<label class="spec-row-dim"><span>Base diameter (cm)</span><input type="number" min="0" step="any" class="spec-row-input" data-field="diameter" value="' + escapeAttr(dims.diameter) + '"></label>' +
      '</div>';
    } else {
      inputs = '<input type="text" class="spec-row-input" data-field="value" placeholder="e.g. 30 x 20 x 15 cm" value="' + escapeAttr(f.value) + '">';
    }
    body = shapeSelect + inputs;
  } else {
    const placeholder = isBuiltin ? SPEC_BUILTIN_META[f.kind].placeholder : "Value";
    body = '<input type="text" class="spec-row-input" data-field="value" maxlength="80" placeholder="' +
      escapeAttr(placeholder) + '" value="' + escapeAttr(f.value) + '">';
  }

  return '<div class="spec-row" data-id="' + escapeAttr(f.id) + '" data-kind="' + f.kind + '">' +
    '<div class="spec-row-top">' + top + '</div>' + body + '</div>';
}

function renderSpecDraft() {
  const list = document.getElementById("m-spec-list");
  list.innerHTML = specDraft.map((f, idx) => specRowHtml(f, idx, specDraft.length)).join("");
}

function fillSpecForm(specs) {
  const sp = normalizeSpecs(specs);
  const byId = {
    weight: { id: "weight", kind: "weight", label: SPEC_BUILTIN_META.weight.label, value: sp.weight },
    dimsUnpacked: { id: "dimsUnpacked", kind: "dimsUnpacked", label: SPEC_BUILTIN_META.dimsUnpacked.label, value: sp.dimsUnpacked },
    dimsPacked: {
      id: "dimsPacked", kind: "dimsPacked", label: SPEC_BUILTIN_META.dimsPacked.label, value: sp.dimsPacked,
      shape: sp.dimsPackedShape,
      dims: { height: sp.dimsPackedDims.height, diameter: sp.dimsPackedDims.diameter }
    }
  };
  sp.custom.forEach(f => { byId[f.id] = { id: f.id, kind: "custom", label: f.label, value: f.value }; });
  specDraft = sp.order.map(id => byId[id]).filter(Boolean);
  document.getElementById("m-spec-label").value = "";
  document.getElementById("m-spec-value").value = "";
  syncSpecAddBtn();
  renderSpecDraft();
}

function syncSpecAddBtn() {
  document.getElementById("m-spec-add-btn").disabled =
    !document.getElementById("m-spec-label").value.trim() && !document.getElementById("m-spec-value").value.trim();
}

function commitSpecInputs() {
  const labelEl = document.getElementById("m-spec-label");
  const valueEl = document.getElementById("m-spec-value");
  const label = cleanName(labelEl.value);
  const value = valueEl.value.trim();
  if (!label && !value) return false;
  specDraft.push({ id: newSpecId(), kind: "custom", label: label, value: value });
  labelEl.value = "";
  valueEl.value = "";
  syncSpecAddBtn();
  renderSpecDraft();
  return true;
}

function readSpecForm() {
  commitSpecInputs();
  const byKind = {};
  specDraft.forEach(f => { if (f.kind !== "custom") byKind[f.kind] = f; });
  const dp = byKind.dimsPacked || { value: "", shape: "box", dims: {} };
  const shape = SPEC_SHAPES.indexOf(dp.shape) >= 0 ? dp.shape : "box";
  const dims = dp.dims || {};
  const dimsPackedText = shape === "box" ? dp.value : dimsPackedTextFromShape(shape, dims, dp.value);
  return normalizeSpecs({
    weight: byKind.weight ? byKind.weight.value : "",
    dimsUnpacked: byKind.dimsUnpacked ? byKind.dimsUnpacked.value : "",
    dimsPacked: dimsPackedText,
    dimsPackedShape: shape,
    dimsPackedDims: { height: dims.height || "", diameter: dims.diameter || "" },
    custom: specDraft.filter(f => f.kind === "custom"),
    order: specDraft.map(f => f.id)
  });
}

document.getElementById("m-spec-add-btn").addEventListener("click", () => {
  commitSpecInputs();
  document.getElementById("m-spec-label").focus();
});
["m-spec-label", "m-spec-value"].forEach(id => {
  const el = document.getElementById(id);
  el.addEventListener("input", syncSpecAddBtn);
  el.addEventListener("keydown", (e) => {
    if (e.key !== "Enter") return;
    e.preventDefault();
    e.stopPropagation();
    if (commitSpecInputs()) document.getElementById("m-spec-label").focus();
  });
});
document.getElementById("m-spec-list").addEventListener("input", (e) => {
  const row = e.target.closest(".spec-row");
  if (!row) return;
  const f = specDraft.find(x => x.id === row.dataset.id);
  if (!f) return;
  const field = e.target.dataset.field;
  if (field === "label") f.label = e.target.value;
  else if (field === "value") f.value = e.target.value;
  else if (field === "height" || field === "diameter") {
    f.dims = f.dims || {};
    f.dims[field] = e.target.value;
  }
});
document.getElementById("m-spec-list").addEventListener("change", (e) => {
  if (!e.target.matches(".spec-row-shape")) return;
  const row = e.target.closest(".spec-row");
  const f = specDraft.find(x => x.id === row.dataset.id);
  if (!f) return;
  f.shape = SPEC_SHAPES.indexOf(e.target.value) >= 0 ? e.target.value : "box";
  renderSpecDraft();
});
document.getElementById("m-spec-list").addEventListener("click", (e) => {
  const delBtn = e.target.closest(".spec-row-del");
  if (delBtn) {
    const row = delBtn.closest(".spec-row");
    specDraft = specDraft.filter(f => f.id !== row.dataset.id);
    renderSpecDraft();
    return;
  }
  const moveBtn = e.target.closest(".spec-move");
  if (moveBtn && !moveBtn.disabled) {
    const row = moveBtn.closest(".spec-row");
    const idx = specDraft.findIndex(f => f.id === row.dataset.id);
    if (idx < 0) return;
    const swapIdx = idx + (moveBtn.dataset.dir === "up" ? -1 : 1);
    if (swapIdx < 0 || swapIdx >= specDraft.length) return;
    const tmp = specDraft[idx];
    specDraft[idx] = specDraft[swapIdx];
    specDraft[swapIdx] = tmp;
    renderSpecDraft();
  }
});

const specsViewBg = document.getElementById("specs-view-bg");
let specsViewItem = null;

function openSpecsView(item) {
  specsViewItem = item;
  const sp = normalizeSpecs(item.specs);
  document.getElementById("specs-view-title").textContent = item.nameEn || "Details";
  const rows = [];
  const customById = {};
  sp.custom.forEach(f => { customById[f.id] = f; });
  sp.order.forEach(id => {
    if (id === "weight") { if (sp.weight) rows.push(["Weight", sp.weight, false]); }
    else if (id === "dimsUnpacked") { if (sp.dimsUnpacked) rows.push(["Dimensions (unpacked)", sp.dimsUnpacked, false]); }
    else if (id === "dimsPacked") { if (sp.dimsPacked) rows.push(["Dimensions (packed)", sp.dimsPacked, false]); }
    else if (customById[id]) { rows.push([customById[id].label || "Field", customById[id].value, false]); }
  });
  if (rows.length) {
    const q = normalizeCount(item.count);
    const w = itemWeightGrams(item);
    const v = itemVolumeCm3(item);
    rows.push(["Counted weight", w == null ? "not readable" : fmtWeight(w) + (q > 1 ? " x " + q + " = " + fmtWeight(w * q) : ""), true]);
    rows.push(["Counted volume", v == null ? "not readable" : fmtVolume(v) + (q > 1 ? " x " + q + " = " + fmtVolume(v * q) : ""), true]);
  }
  document.getElementById("specs-view-body").innerHTML = rows.length
    ? rows.map(r => '<div class="specs-view-row' + (r[2] ? ' computed' : '') + '"><span class="k">' + escapeHtml(r[0]) +
        '</span><span class="v">' + escapeHtml(r[1]) + '</span></div>').join("")
    : '<div class="specs-view-empty">No details added yet.</div>';
  specsViewBg.classList.add("show");
  document.getElementById("specs-view-close").focus();
}

function closeSpecsView() { specsViewItem = null; specsViewBg.classList.remove("show"); }

document.getElementById("specs-view-close").addEventListener("click", closeSpecsView);
specsViewBg.addEventListener("click", (e) => { if (e.target === specsViewBg) closeSpecsView(); });
document.getElementById("specs-view-edit").addEventListener("click", () => {
  const item = specsViewItem;
  closeSpecsView();
  if (item) openModalForEdit(item);
});

function needsList() {
  if (phase === "ready") return false;
  showToast("Load your JSON file first, or create a new one.", "info");
  return true;
}

function fillSectionSelect(selected) {
  catSelect.innerHTML = "";
  state.sections.forEach(name => {
    const opt = document.createElement("option");
    opt.value = name; opt.textContent = name;
    catSelect.appendChild(opt);
  });
  if (selected && state.sections.includes(selected)) catSelect.value = selected;
}

function defaultSectionName() {
  return state.sections.includes(DEFAULT_SECTION) ? DEFAULT_SECTION : state.sections[0];
}


function editorSpecCount() {
  return specDraft.filter(f => String(f.value == null ? "" : f.value).trim()).length;
}

function refreshEditorSummaries() {
  const photos = document.getElementById("ed-sum-photos");
  photos.textContent = mImages.length ? mImages.length + (mImages.length === 1 ? " photo" : " photos") : "None yet";
  const price = document.getElementById("ed-sum-price");
  const shops = mProviders.filter(p => String(p.url || "").trim()).length;
  const manual = Number(document.getElementById("m-price").value) || 0;
  price.textContent = shops ? shops + (shops === 1 ? " shop" : " shops") : (manual ? formatPrice(manual) + " " + currency() : "No price yet");
  const cond = document.getElementById("m-cond").value;
  const acq = document.getElementById("m-acq").value;
  const bits = [];
  if (cond) bits.push(({ good: "Good", repair: "Needs repair", replace: "To replace" })[cond] || cond);
  if (acq) bits.push("acquired " + acq);
  if (mPurchase.bnpl.length) bits.push(mPurchase.bnpl.length + (mPurchase.bnpl.length === 1 ? " instalment plan" : " instalment plans"));
  document.getElementById("ed-sum-status").textContent = bits.length ? bits.join(" · ") : "Not set";
  const n = editorSpecCount();
  document.getElementById("ed-sum-details").textContent = n ? n + (n === 1 ? " field" : " fields") : "None";
}

function clearEditorErrors() {
  const nameErr = document.getElementById("m-name-error");
  nameErr.hidden = true;
  nameErr.textContent = "";
  document.getElementById("m-name").removeAttribute("aria-invalid");
  const form = document.getElementById("m-form-error");
  form.hidden = true;
  form.textContent = "";
}

function editorError(message, field, groupId) {
  const form = document.getElementById("m-form-error");
  form.textContent = message;
  form.hidden = false;
  if (groupId) document.getElementById(groupId).open = true;
  if (field) { field.setAttribute("aria-invalid", "true"); field.focus(); }
}

function resetEditorChrome(item) {
  clearEditorErrors();
  document.getElementById("ed-body").scrollTop = 0;
  const hasSpecs = !!(item && item.specs && specsHasContent(item.specs));
  const hasStatus = !!(item && (item.condition || item.acquiredAt || ((item.purchase && item.purchase.bnpl) || []).length));
  document.getElementById("ed-photos").open = true;
  document.getElementById("ed-price").open = true;
  document.getElementById("ed-status").open = hasStatus;
  document.getElementById("ed-details").open = hasSpecs;
  refreshEditorSummaries();
}

function openModalForAdd(sectionName) {
  if (needsList()) return;
  if (!state.sections.length) {
    showToast("Create a section first, then add items to it.", "info");
    openSectionModal(null);
    return;
  }
  editingId = null;
  modalTitle.textContent = "Add New Item";
  document.getElementById("m-name").value = "";
  document.getElementById("m-name-fa").value = "";
  document.getElementById("m-img-link").value = "";
  document.getElementById("m-price").value = "";
  document.getElementById("m-count").value = "1";
  document.getElementById("m-acq").value = "";
  document.getElementById("m-cond").value = "";
  mImages = [];
  renderImgGallery();
  mProviders = [];
  renderProviderList();
  mPurchase = { cash: true, bnpl: [] };
  renderPurchaseList();
  fillSpecForm(null);
  resetEditorChrome(null);
  fillSectionSelect(typeof sectionName === "string" ? sectionName : defaultSectionName());
  modalBg.classList.add("show");
  document.getElementById("m-name").focus();
}

function openModalForEdit(item) {
  editingId = item.id;
  modalTitle.textContent = "Edit Item";
  document.getElementById("m-name").value = item.nameEn || "";
  document.getElementById("m-name-fa").value = item.nameFa || "";
  document.getElementById("m-img-link").value = "";
  document.getElementById("m-price").value = Number(item.price) || 0;
  document.getElementById("m-count").value = normalizeCount(item.count);
  document.getElementById("m-acq").value = item.acquiredAt || "";
  document.getElementById("m-cond").value = item.condition || "";
  mImages = (item.images && item.images.length ? item.images : (item.img ? [item.img] : [])).slice();
  renderImgGallery();
  mProviders = (item.providers || []).map(p => ({ id: p.id, url: p.url || "", price: p.price, inStock: p.inStock !== false }));
  renderProviderList();
  mPurchase = { cash: !!(item.purchase && item.purchase.cash), bnpl: (item.purchase && item.purchase.bnpl) ? item.purchase.bnpl.slice() : [] };
  if (mPurchase.bnpl.length) mPurchase.cash = false;
  renderPurchaseList();
  fillSpecForm(item.specs);
  resetEditorChrome(item);
  fillSectionSelect(item.category);
  modalBg.classList.add("show");
  document.getElementById("m-name").focus();
}

function closeItemModal() { editingId = null; modalBg.classList.remove("show"); }

document.getElementById("m-cancel").addEventListener("click", closeItemModal);
modalBg.addEventListener("click", (e) => { if (e.target === modalBg) closeItemModal(); });

const mImgFile = document.getElementById("m-img-file");
const mImgGallery = document.getElementById("m-img-gallery");
const mImgLink = document.getElementById("m-img-link");
let mImages = [];

function renderImgGallery() {
  let html = "";
  mImages.forEach((src, idx) => {
    html +=
      '<button type="button" class="img-tile' + (idx === 0 ? " main" : "") + '" data-idx="' + idx + '" ' +
        'title="' + (idx === 0 ? "Main image" : "Click to set as main image") + '">' +
        '<img src="' + escapeAttr(src) + '" alt="" referrerpolicy="no-referrer" ' +
          'onerror="this.closest(\'.img-tile\').style.opacity=\'0.35\';">' +
        (idx === 0 ? '<span class="img-tile-main-badge">Main</span>' : "") +
        '<span class="img-tile-remove" data-remove-idx="' + idx + '" title="Remove image" aria-label="Remove image">\u00D7</span>' +
      '</button>';
  });
  html += '<button type="button" class="img-tile img-tile-add" id="m-img-add-tile" title="Add images" aria-label="Add images">+</button>';
  mImgGallery.innerHTML = html;
}

mImgGallery.addEventListener("click", (e) => {
  const rem = e.target.closest(".img-tile-remove");
  if (rem) {
    mImages.splice(Number(rem.dataset.removeIdx), 1);
    renderImgGallery();
    return;
  }
  if (e.target.closest("#m-img-add-tile")) {
    mImgFile.click();
    return;
  }
  const tile = e.target.closest(".img-tile");
  if (tile) {
    const idx = Number(tile.dataset.idx);
    if (idx > 0) {
      const picked = mImages.splice(idx, 1)[0];
      mImages.unshift(picked);
      renderImgGallery();
    }
  }
});

document.getElementById("m-img-link-add").addEventListener("click", () => {
  const v = mImgLink.value.trim();
  if (!v) return;
  mImages.push(v);
  mImgLink.value = "";
  renderImgGallery();
});
mImgLink.addEventListener("keydown", (e) => {
  if (e.key === "Enter") {
    e.preventDefault();
    document.getElementById("m-img-link-add").click();
  }
});

function resizeImageFile(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("read failed"));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error("decode failed"));
      img.onload = () => {
        const maxDim = 640;
        let w = img.naturalWidth || 1, h = img.naturalHeight || 1;
        if (w > maxDim || h > maxDim) {
          if (w >= h) { h = Math.round(h * maxDim / w); w = maxDim; }
          else { w = Math.round(w * maxDim / h); h = maxDim; }
        }
        const canvas = document.createElement("canvas");
        canvas.width = w; canvas.height = h;
        const ctx = canvas.getContext("2d");
        ctx.drawImage(img, 0, 0, w, h);
        resolve(canvas.toDataURL("image/jpeg", 0.82));
      };
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  });
}

mImgFile.addEventListener("change", async () => {
  const files = mImgFile.files ? Array.from(mImgFile.files) : [];
  if (!files.length) return;
  const hint = document.getElementById("m-img-upload-hint");
  hint.hidden = false;
  let badFile = false;
  for (const file of files) {
    if (!/^image\//.test(file.type)) { badFile = true; continue; }
    try {
      const dataUrl = await resizeImageFile(file);
      mImages.push(dataUrl);
    } catch (e) {
      showToast("Couldn't read that image.", "error");
    }
  }
  if (badFile) showToast("Choose an image file.", "error");
  renderImgGallery();
  hint.hidden = true;
  mImgFile.value = "";
});

const mProviderList = document.getElementById("m-provider-list");
let mProviders = [];

function updatePriceFieldVisibility() {
  document.getElementById("m-price-field").hidden = mProviders.length > 0;
}

function renderProviderList() {
  mProviderList.innerHTML = mProviders.map((p, idx) =>
    '<div class="provider-row" data-idx="' + idx + '">' +
      '<input type="text" class="provider-url" placeholder="https://provider-site.com/product" value="' + escapeAttr(p.url) + '">' +
      '<input type="number" class="provider-price" placeholder="Price" min="0" value="' + (p.price === "" || p.price == null ? "" : Number(p.price) || 0) + '">' +
      '<label class="provider-stock-toggle"><input type="checkbox" class="provider-instock"' + (p.inStock !== false ? " checked" : "") + '> In stock</label>' +
      (idx === 0
        ? '<span class="provider-badge">Active</span>'
        : '<button type="button" class="provider-make-active">Make active</button>') +
      '<button type="button" class="provider-remove" title="Remove provider" aria-label="Remove provider">\u00D7</button>' +
    '</div>'
  ).join("");
  updatePriceFieldVisibility();
}

document.getElementById("m-provider-add").addEventListener("click", () => {
  let fallbackPrice = "";
  if (mProviders.length && mProviders[0].price !== "" && mProviders[0].price != null) {
    fallbackPrice = mProviders[0].price;
  } else {
    const manualVal = document.getElementById("m-price").value;
    if (manualVal !== "") fallbackPrice = manualVal;
  }
  mProviders.push({ id: "prov-" + Date.now() + "-" + Math.random().toString(36).slice(2, 7), url: "", price: fallbackPrice, inStock: true });
  renderProviderList();
  const urlInputs = mProviderList.querySelectorAll(".provider-url");
  const last = urlInputs[urlInputs.length - 1];
  if (last) last.focus();
});

mProviderList.addEventListener("input", (e) => {
  const row = e.target.closest(".provider-row");
  if (!row) return;
  const p = mProviders[Number(row.dataset.idx)];
  if (!p) return;
  if (e.target.classList.contains("provider-url")) p.url = e.target.value;
  else if (e.target.classList.contains("provider-price")) p.price = e.target.value;
});

mProviderList.addEventListener("change", (e) => {
  const row = e.target.closest(".provider-row");
  if (!row) return;
  const p = mProviders[Number(row.dataset.idx)];
  if (!p) return;
  if (e.target.classList.contains("provider-instock")) p.inStock = e.target.checked;
});

mProviderList.addEventListener("click", (e) => {
  const row = e.target.closest(".provider-row");
  if (!row) return;
  const idx = Number(row.dataset.idx);
  if (e.target.closest(".provider-remove")) {
    mProviders.splice(idx, 1);
    renderProviderList();
  } else if (e.target.closest(".provider-make-active")) {
    const picked = mProviders.splice(idx, 1)[0];
    mProviders.unshift(picked);
    renderProviderList();
  }
});

const mPurchaseList = document.getElementById("m-purchase-list");
let mPurchase = { cash: true, bnpl: [] };

function renderPurchaseList() {
  let html =
    '<label class="purchase-method-item">' +
      '<input type="checkbox" id="m-pm-cash"' + (mPurchase.cash ? " checked" : "") + '>' +
      '<span class="pm-name">Cash</span>' +
    '</label>';
  (state.paymentMethods || []).forEach(m => {
    const checked = mPurchase.bnpl.indexOf(m.id) >= 0;
    html +=
      '<label class="purchase-method-item" data-pm-id="' + escapeAttr(m.id) + '">' +
        '<input type="checkbox" class="m-pm-bnpl"' + (checked ? " checked" : "") + '>' +
        (m.logoUrl
          ? '<img src="' + escapeAttr(m.logoUrl) + '" alt="" referrerpolicy="no-referrer" onerror="this.remove();">'
          : "") +
        '<span class="pm-name">' + escapeHtml(m.name) + '</span>' +
        '<button type="button" class="pm-remove" title="Remove this payment method" aria-label="Remove this payment method">\u00D7</button>' +
      '</label>';
  });
  if (!state.paymentMethods || !state.paymentMethods.length) {
    html += '<span class="hint">No BNPL methods yet; add one below.</span>';
  }
  mPurchaseList.innerHTML = html;
}

mPurchaseList.addEventListener("change", (e) => {
  if (e.target.id === "m-pm-cash") {
    mPurchase.cash = e.target.checked;
    if (mPurchase.cash && mPurchase.bnpl.length) {
      mPurchase.bnpl = [];
      renderPurchaseList();
    }
    return;
  }
  if (e.target.classList.contains("m-pm-bnpl")) {
    const row = e.target.closest(".purchase-method-item");
    const id = row && row.dataset.pmId;
    if (!id) return;
    const idx = mPurchase.bnpl.indexOf(id);
    if (e.target.checked) {
      if (idx === -1) mPurchase.bnpl.push(id);
      if (mPurchase.cash) {
        mPurchase.cash = false;
        renderPurchaseList();
      }
    } else if (idx >= 0) {
      mPurchase.bnpl.splice(idx, 1);
    }
  }
});

mPurchaseList.addEventListener("click", async (e) => {
  const removeBtn = e.target.closest(".pm-remove");
  if (!removeBtn) return;
  const row = removeBtn.closest(".purchase-method-item");
  const id = row && row.dataset.pmId;
  if (!id) return;
  const method = paymentMethodById(id);
  const ok = await showConfirm('Remove "' + (method ? method.name : "this method") +
    '" from payment methods? It will be unselected on every item.');
  if (!ok) return;
  state.paymentMethods = (state.paymentMethods || []).filter(m => m.id !== id);
  const idx = mPurchase.bnpl.indexOf(id);
  if (idx >= 0) mPurchase.bnpl.splice(idx, 1);
  state.items.forEach(i => {
    if (i.purchase && i.purchase.bnpl) {
      const j = i.purchase.bnpl.indexOf(id);
      if (j >= 0) i.purchase.bnpl.splice(j, 1);
    }
  });
  persist();
  renderPurchaseList();
});

const mPmAddToggle = document.getElementById("m-pm-add-toggle");
const mPmAddRow = document.getElementById("m-pm-add-row");
const mPmNameInput = document.getElementById("m-pm-name");
const mPmLogoInput = document.getElementById("m-pm-logo");

mPmAddToggle.addEventListener("click", () => {
  mPmAddRow.hidden = !mPmAddRow.hidden;
  if (!mPmAddRow.hidden) mPmNameInput.focus();
});

function addPaymentMethod() {
  const name = mPmNameInput.value.trim();
  if (!name) { showToast("Give the payment method a name", "error"); mPmNameInput.focus(); return; }
  const logoUrl = mPmLogoInput.value.trim();
  const method = { id: "pm-" + Date.now() + "-" + Math.random().toString(36).slice(2, 7), name: name, logoUrl: logoUrl };
  if (!state.paymentMethods) state.paymentMethods = [];
  state.paymentMethods.push(method);
  mPurchase.bnpl.push(method.id);
  mPurchase.cash = false;
  persist();
  renderPurchaseList();
  mPmNameInput.value = "";
  mPmLogoInput.value = "";
  mPmAddRow.hidden = true;
}

document.getElementById("m-pm-add-btn").addEventListener("click", addPaymentMethod);
[mPmNameInput, mPmLogoInput].forEach(inp => inp.addEventListener("keydown", (e) => {
  if (e.key === "Enter") { e.preventDefault(); addPaymentMethod(); }
}));

document.getElementById("m-save").addEventListener("click", async () => {
  clearEditorErrors();
  const nameInput = document.getElementById("m-name");
  const name = nameInput.value.trim();
  if (!name) {
    const err = document.getElementById("m-name-error");
    err.textContent = "Give the item a name.";
    err.hidden = false;
    nameInput.setAttribute("aria-invalid", "true");
    nameInput.focus();
    return;
  }
  const providers = [];
  for (let k = 0; k < mProviders.length; k++) {
    const raw = mProviders[k];
    const urlRaw = String(raw.url || "").trim();
    if (!urlRaw) continue;
    const url = safeHref(urlRaw);
    if (!url) {
      editorError("One of the shop links is not allowed. Use a normal http or https link.", document.querySelector("#m-provider-list input"), "ed-price");
      return;
    }
    providers.push({
      id: raw.id || ("prov-" + Date.now() + "-" + Math.random().toString(36).slice(2, 7)),
      url: url,
      price: Math.max(0, Number(raw.price) || 0),
      inStock: raw.inStock !== false
    });
  }
  const faVal = cleanName(document.getElementById("m-name-fa").value);
  if ((state.paymentMethods || []).some(m => pmKey(m.name) === pmKey(faVal))) {
    editorError("The second name cannot be the name of a payment method.", document.getElementById("m-name-fa"));
    return;
  }
  const manualPrice = Math.max(0, Number(document.getElementById("m-price").value) || 0);
  const fields = {
    category: catSelect.value || defaultSectionName(),
    nameEn: name,
    nameFa: faVal,
    price: providers.length ? providers[0].price : manualPrice,
    count: normalizeCount(document.getElementById("m-count").value),
    images: mImages.slice(),
    img: mImages[0] || "",
    providers: providers,
    shop: providers.length ? providers[0].url : "",
    acquiredAt: normalizeDate(document.getElementById("m-acq").value),
    condition: normalizeCondition(document.getElementById("m-cond").value),
    purchase: { cash: mPurchase.cash, bnpl: mPurchase.bnpl.slice() },
    specs: readSpecForm()
  };
  if (providers.length) fields.inStock = providers[0].inStock;
  if (editingId) {
    const existing = state.items.find(i => i.id === editingId);
    if (existing) {
      Object.assign(existing, fields, { acquiredAt: existing.acquiredAt, condition: existing.condition });
      if (fields.acquiredAt) setOwned(existing, true, { acquiredAt: fields.acquiredAt, condition: fields.condition });
      else if (fields.condition && fields.condition !== existing.condition) {
        existing.condition = fields.condition;
        existing.conditionAt = today();
      }
    }
  } else {
    const probe = { category: fields.category, nameEn: fields.nameEn };
    const twin = state.items.find(i => dupKey(i) === dupKey(probe));
    if (twin && providers.length && await showConfirm('"' + twin.nameEn + '" already exists in this section. Merge these shops into it, or add a separate item?', { okText: "Merge into existing", cancelText: "Add separately" })) {
      providers.forEach(p => { if (!twin.providers.some(x => x.url === p.url)) twin.providers.push(p); });
      mImages.forEach(u => { if (twin.images.indexOf(u) < 0) twin.images.push(u); });
      editingId = null;
      persist();
      modalBg.classList.remove("show");
      render();
      return;
    }
    const created = Object.assign({
      id: "item-" + Date.now() + "-" + Math.random().toString(36).slice(2, 7),
      checked: false,
      enabled: true,
      order: nextOrder(),
      pinned: false,
      inStock: true,
      addedAt: today(),
      conditionAt: "",
      purchase: defaultPurchase(),
      extraCosts: [],
      discount: { type: "amount", value: 0 },
      extra: {}
    }, fields, { acquiredAt: "", condition: "" });
    setOwned(created, !!fields.acquiredAt, { acquiredAt: fields.acquiredAt, condition: fields.condition });
    state.items.push(created);
  }
  editingId = null;
  persist();
  modalBg.classList.remove("show");
  render();
});

modalBg.addEventListener("input", (e) => {
  if (e.target.id === "m-name") clearEditorErrors();
  refreshEditorSummaries();
});
modalBg.addEventListener("change", refreshEditorSummaries);
modalBg.addEventListener("click", () => setTimeout(refreshEditorSummaries, 0));
document.getElementById("m-name").addEventListener("keydown", (e) => {
  if (e.key === "Enter") {
    e.preventDefault();
    document.getElementById("m-save").click();
  }
});
