const cardCache = new Map();
const cardImgIndex = new Map();
const cardExpanded = new Set();
let closeOpenCardMenu = null;

function cardSig(item) {
  const disc = item.discount || { type: "amount", value: 0 };
  let s = [item.nameEn, item.nameFa, item.price, item.count, item.shop, item.checked, item.enabled,
    item.acquiredAt, item.condition, item.pinned, item.inStock, item.primaryProviderId, specsHasContent(item.specs) ? specFullSig(item.specs) : "",
    selectedIds.has(item.id), currency(), disc.type, disc.value].join("\u0001");
  const ec = item.extraCosts || [];
  for (let k = 0; k < ec.length; k++) s += "\u0001" + ec[k].id + "\u0002" + ec[k].label + "\u0002" + ec[k].amount;
  const pr = item.providers || [];
  s += "\u0001pn" + pr.length;
  for (let k = 0; k < pr.length; k++) s += "\u0001" + pr[k].id + "\u0002" + pr[k].url + "\u0002" + pr[k].price + "\u0002" + pr[k].inStock;
  const im = item.images || [];
  s += "\u0001im" + im.length;
  for (let k = 0; k < im.length; k++) s += "\u0001" + im[k];
  const pu = purchaseOf(item);
  s += "\u0001pc" + (pu.cash ? 1 : 0) + "\u0001pb" + (pu.bnpl || []).join(",");
  return s;
}

function buildImgWrapHtml(item, images, imgIdx) {
  const curImg = images[imgIdx] || "";
  const imgHtml = curImg
    ? '<img src="' + escapeAttr(curImg) + '" alt="' + escapeAttr(item.nameEn) +
      '" loading="lazy" decoding="async" referrerpolicy="no-referrer" ' +
      'onerror="var w=this.parentElement;w.classList.add(\'no-img\');this.replaceWith(document.createTextNode(\'No image\'));" />'
    : 'No image';
  const navHtml = images.length > 1
    ? '<button type="button" class="img-nav-btn prev" title="Previous image" aria-label="Previous image">\u2039</button>' +
      '<button type="button" class="img-nav-btn next" title="Next image" aria-label="Next image">\u203A</button>' +
      '<span class="img-count">' + (imgIdx + 1) + '/' + images.length + '</span>'
    : '';
  return '<div class="img-wrap ' + (curImg ? "" : "no-img") + '">' + imgHtml + navHtml + '</div>';
}

function buildCard(item) {
  const sig = cardSig(item);
  const hit = cardCache.get(item.id);
  if (hit && hit.item === item && hit.sig === sig && hit.img === item.img) return hit.el;
  const el = buildCardFresh(item);
  cardCache.set(item.id, { item: item, sig: sig, img: item.img, el: el });
  return el;
}

function pruneCardCache() {
  if (cardCache.size <= state.items.length) return;
  const live = new Set(state.items.map(i => i.id));
  cardCache.forEach((v, k) => { if (!live.has(k)) cardCache.delete(k); });
}

function buildCardFresh(item) {
  const card = document.createElement("div");
  card.className = "card" +
    (!item.enabled ? " disabled" : "") +
    (item.checked ? " checked" : "") +
    (item.pinned ? " pinned" : "") +
    (selectedIds.has(item.id) ? " selected" : "");
  card.dataset.id = item.id;
  card.tabIndex = 0;
  card.setAttribute("aria-label", (item.nameEn || "Item") + (item.enabled ? "" : ", switched off"));

  const images = (item.images && item.images.length) ? item.images : (item.img ? [item.img] : []);
  let imgIdx = cardImgIndex.get(item.id) || 0;
  if (imgIdx < 0 || imgIdx >= images.length) imgIdx = 0;

  const primaryProv = primaryOf(item);
  const href = safeHref(primaryProv ? primaryProv.url : item.shop);
  const providers = item.providers || [];

  card.innerHTML =
    '<div class="card-tools">' +
      '<label class="bulk-check-wrap" title="Select this item">' +
        '<input type="checkbox" class="bulk-check" aria-label="Select ' + escapeAttr(item.nameEn) + '"' +
          (selectedIds.has(item.id) ? " checked" : "") + '>' +
      '</label>' +
      '<button type="button" class="drag-handle" title="Drag to move this item." aria-label="Move item">' + GRIP_SVG + '</button>' +
      (!item.checked
        ? '<button type="button" class="priority-btn' + (item.pinned ? ' active' : '') + '" ' +
            'title="' + (item.pinned ? "Needed now. Click to unmark." : "Mark as needed now; moves to the top of To buy") + '" ' +
            'aria-label="Toggle priority">' + STAR_SVG + '</button>'
        : (item.pinned
            ? '<button type="button" class="pin-badge" title="Placed by hand. Click to let sorting move it again." aria-label="Release item">' + PIN_SVG + '</button>'
            : '')) +
    '</div>' +
    '<div class="card-menu-wrap">' +
      '<button type="button" class="card-menu-btn" aria-haspopup="menu" aria-expanded="false" aria-label="More actions for ' + escapeAttr(item.nameEn) + '" title="More actions">' + DOTS_SVG + '</button>' +
      '<div class="card-menu" role="menu" hidden>' +
        '<button type="button" role="menuitem" class="action-link edit" title="Edit item">Edit</button>' +
        '<button type="button" role="menuitem" class="info-btn' + (specsHasContent(item.specs) ? ' has' : '') + '" title="Show specifications" aria-label="Show specifications">' + INFO_SVG + '<span>Specifications</span></button>' +
        (href
          ? '<a role="menuitem" class="action-link shop ' + (!item.enabled ? "disabled-link" : "") + '" href="' +
              escapeAttr(href) + '" target="_blank" rel="noopener noreferrer">Open shop</a>'
          : '<span role="menuitem" aria-disabled="true" class="action-link shop disabled-link">No shop link</span>') +
        (workspaces.length > 1 ? '<button type="button" role="menuitem" class="action-link move-ws" title="Move to another workspace">Move to workspace…</button>' : '') +
        '<label class="card-corner menu-switch ' + (item.enabled ? "on" : "") + '" title="Enabled items count toward the totals. Disable an item to leave it out.">' +
          '<span class="corner-label">Count in totals</span>' +
          '<span class="corner-text">' + (item.enabled ? "On" : "Off") + '</span>' +
          '<span class="toggle small">' +
            '<input type="checkbox" class="toggle-enable" aria-label="Enable item" ' + (item.enabled ? "checked" : "") + '>' +
            '<span class="slider"></span>' +
          '</span>' +
        '</label>' +
        '<button type="button" role="menuitem" class="action-link del" title="Delete item">Delete</button>' +
      '</div>' +
    '</div>' +
    buildImgWrapHtml(item, images, imgIdx) +
    '<div class="name-en">' + escapeHtml(item.nameEn) + '</div>' +
    '<div class="name-fa" dir="auto">' + escapeHtml(item.nameFa || "") + '</div>' +
    '<div class="card-flags">' + cardFlagsHtml(item) + '</div>' +
    '<div class="controls-row">' +
      '<div class="price-wrap">' +
        '<input type="number" class="price-input" aria-label="Price" placeholder="Price" value="' + (Number(item.price) || 0) +
          '" min="0" step="1000" />' +
        '<span class="price-unit">' + escapeHtml(currency()) + '</span>' +
      '</div>' +
      '<div class="qty-wrap">' +
        '<button type="button" class="qty-btn qty-dec" title="Decrease quantity" aria-label="Decrease quantity">−</button>' +
        '<span class="qty-value">' + normalizeCount(item.count) + '</span>' +
        '<button type="button" class="qty-btn qty-inc" title="Increase quantity" aria-label="Increase quantity">+</button>' +
      '</div>' +
    '</div>' +
    '<div class="line-total-row">' +
      '<span>Total:</span>' +
      '<span class="line-total-value">' + formatPrice(lineTotal(item)) + '</span>' +
      '<span class="price-unit">' + escapeHtml(currency()) + '</span>' +
      (discountAmount(item) > 0
        ? '<span class="line-total-original">was ' + formatPrice(preDiscountTotal(item)) + '</span>'
        : '') +
    '</div>' +
    '<div class="actions-row">' +
      ownChipHtml(item) +
      '<button type="button" class="details-toggle" aria-expanded="false" aria-label="Show details for ' + escapeAttr(item.nameEn) + '">' +
        '<span class="details-label">Details</span>' + CHEV_SVG +
      '</button>' +
    '</div>' +
    '<div class="card-details" role="region" tabindex="0" aria-label="Details for ' + escapeAttr(item.nameEn) + '">' +
      '<div class="card-meta-row">' + cardMetaInner(item) + '</div>' +
      '<div class="card-status-row">' + cardStatusRowHtml(item) + '</div>' +
      purchaseRowHtml(item) +
      (providers.length > 1
        ? '<div class="provider-picker">' +
            '<label for="provider-select-' + escapeAttr(item.id) + '">Provider</label>' +
            '<select class="provider-select" id="provider-select-' + escapeAttr(item.id) + '" aria-label="Choose provider">' +
              providers.map((p, idx) => '<option value="' + idx + '"' + (primaryProv && p.id === primaryProv.id ? " selected" : "") + '>' +
                escapeHtml(providerDomain(p.url)) + '</option>').join("") +
            '</select>' +
          '</div>'
        : '') +
    '<div class="extra-wrap">' +
      '<div class="extra-head">' + CHEV_SVG + '<span>Extra costs</span>' +
        '<span class="extra-sum">' + extraSumText(item) + '</span>' +
      '</div>' +
      '<div class="extra-body">' +
        '<div class="extra-list"></div>' +
        '<div class="extra-add-row">' +
          '<input type="text" class="extra-label-input" placeholder="Repair, shipping…" maxlength="40">' +
          '<input type="number" class="extra-amount-input" placeholder="0" min="0" step="1000">' +
          '<button type="button" class="extra-add-btn" title="Add this cost" disabled>+</button>' +
        '</div>' +
      '</div>' +
    '</div>' +
    '<div class="discount-wrap">' +
      '<div class="discount-head">' + CHEV_SVG + '<span>Discount</span>' +
        '<span class="discount-sum">' + discountSumText(item) + '</span>' +
      '</div>' +
      '<div class="discount-body">' +
        '<div class="discount-controls">' +
          '<div class="discount-type-toggle" role="group" aria-label="Discount type">' +
            '<button type="button" class="discount-type-btn" data-type="amount">' + escapeHtml(currency()) + '</button>' +
            '<button type="button" class="discount-type-btn" data-type="percent">%</button>' +
          '</div>' +
          '<input type="number" class="discount-value-input" placeholder="0" min="0" step="1000" aria-label="Discount value">' +
          '<button type="button" class="discount-clear-btn" title="Clear discount" aria-label="Clear discount">&times;</button>' +
        '</div>' +
      '</div>' +
    '</div>' +
    '</div>';

  card.classList.toggle("cond-repair", item.condition === "repair");
  card.classList.toggle("cond-replace", item.condition === "replace");

  const imgWrap = card.querySelector(".img-wrap");
  const imgPrevBtn = card.querySelector(".img-nav-btn.prev");
  const imgNextBtn = card.querySelector(".img-nav-btn.next");
  const imgCountEl = card.querySelector(".img-count");
  function showImgAt(idx) {
    if (!images.length) return;
    const n = ((idx % images.length) + images.length) % images.length;
    cardImgIndex.set(item.id, n);
    const cur = images[n];
    let curImgEl = imgWrap.querySelector("img");
    if (!curImgEl) {
      curImgEl = document.createElement("img");
      curImgEl.alt = item.nameEn;
      curImgEl.loading = "lazy";
      curImgEl.decoding = "async";
      curImgEl.referrerPolicy = "no-referrer";
      curImgEl.onerror = function () {
        imgWrap.classList.add("no-img");
        curImgEl.replaceWith(document.createTextNode("No image"));
      };
      imgWrap.insertBefore(curImgEl, imgWrap.firstChild);
    }
    imgWrap.classList.remove("no-img");
    curImgEl.src = cur;
    if (imgCountEl) imgCountEl.textContent = (n + 1) + "/" + images.length;
  }
  if (imgPrevBtn) imgPrevBtn.addEventListener("click", (e) => {
    e.stopPropagation();
    showImgAt((cardImgIndex.get(item.id) || 0) - 1);
  });
  if (imgNextBtn) imgNextBtn.addEventListener("click", (e) => {
    e.stopPropagation();
    showImgAt((cardImgIndex.get(item.id) || 0) + 1);
  });
  if (imgWrap) imgWrap.addEventListener("click", (e) => {
    if (e.target.closest(".img-nav-btn")) return;
    if (!images.length || imgWrap.classList.contains("no-img")) return;
    e.stopPropagation();
    openLightbox(images, cardImgIndex.get(item.id) || 0, item.nameEn, showImgAt);
  });

  const metaRow        = card.querySelector(".card-meta-row");
  const statusRow       = card.querySelector(".card-status-row");
  const purchaseRow     = card.querySelector(".purchase-row");
  let purchaseExpanded = false;
  if (purchaseRow) purchaseRow.addEventListener("click", (e) => {
    const btn = e.target.closest(".purchase-expand-toggle");
    if (!btn) return;
    purchaseExpanded = !purchaseExpanded;
    refreshPurchaseRow();
  });
  const cardHandle = card.querySelector(".drag-handle");
  cardHandle.addEventListener("pointerdown", (e) => startDrag(e, card, { kind: "item", item: item }));
  const pinBadge = card.querySelector(".pin-badge");
  if (pinBadge) pinBadge.addEventListener("click", () => {
    item.pinned = false;
    persist();
    render();
  });
  const priorityBtn = card.querySelector(".priority-btn");
  if (priorityBtn) priorityBtn.addEventListener("click", () => {
    item.pinned = !item.pinned;
    persist();
    showToast(item.pinned ? item.nameEn + " marked as needed now." : item.nameEn + " unmarked.", "info");
    render();
  });
  const bulkCheck = card.querySelector(".bulk-check");
  if (bulkCheck) bulkCheck.addEventListener("change", () => {
    if (bulkCheck.checked) selectedIds.add(item.id); else selectedIds.delete(item.id);
    card.classList.toggle("selected", bulkCheck.checked);
    updateBulkBar();
  });
  function toggleCardSelection() {
    const willSelect = !selectedIds.has(item.id);
    if (willSelect) selectedIds.add(item.id); else selectedIds.delete(item.id);
    if (!bulkMode) {
      setBulkMode(true);
      const again = document.querySelector('.card[data-id="' + CSS.escape(item.id) + '"]');
      if (again) again.focus();
      return;
    }
    card.classList.toggle("selected", willSelect);
    if (bulkCheck) bulkCheck.checked = willSelect;
    updateBulkBar();
  }
  const detailsBtn = card.querySelector(".details-toggle");
  function setExpanded(on) {
    card.classList.toggle("expanded", on);
    detailsBtn.setAttribute("aria-expanded", on ? "true" : "false");
    if (on) cardExpanded.add(item.id); else cardExpanded.delete(item.id);
  }
  setExpanded(cardExpanded.has(item.id));
  detailsBtn.addEventListener("click", (e) => {
    e.stopPropagation();
    setExpanded(!card.classList.contains("expanded"));
  });
  function activateCard(e) {
    if (bulkMode || (e && (e.ctrlKey || e.metaKey || e.shiftKey))) toggleCardSelection();
    else setExpanded(!card.classList.contains("expanded"));
  }
  card.addEventListener("click", (e) => {
    if (drag) return;
    if (e.target.closest("button, a, input, select, textarea, label, summary, .card-details, .card-menu-wrap, .qty-wrap, .img-wrap, .price-input")) return;
    const sel = window.getSelection && window.getSelection();
    if (sel && String(sel).length) return;
    activateCard(e);
  });
  card.addEventListener("keydown", (e) => {
    if (e.target !== card) return;
    if (e.key === " " || e.key === "Enter") {
      e.preventDefault();
      activateCard(e);
    }
  });
  const menuWrap = card.querySelector(".card-menu-wrap");
  const menuBtn = card.querySelector(".card-menu-btn");
  const menuEl = card.querySelector(".card-menu");
  function menuItems() {
    return Array.from(menuEl.querySelectorAll("button, a[href], input")).filter(el => !el.disabled);
  }
  function onMenuOutside(e) {
    if (!menuWrap.contains(e.target)) closeMenu(false);
  }
  function closeMenu(returnFocus) {
    if (menuEl.hidden) return;
    menuEl.hidden = true;
    menuBtn.setAttribute("aria-expanded", "false");
    card.classList.remove("menu-open");
    document.removeEventListener("pointerdown", onMenuOutside, true);
    if (closeOpenCardMenu === closeMenu) closeOpenCardMenu = null;
    if (returnFocus) menuBtn.focus();
  }
  function openMenu() {
    if (closeOpenCardMenu) closeOpenCardMenu(false);
    menuEl.hidden = false;
    menuBtn.setAttribute("aria-expanded", "true");
    card.classList.add("menu-open");
    closeOpenCardMenu = closeMenu;
    document.addEventListener("pointerdown", onMenuOutside, true);
    const first = menuItems()[0];
    if (first) first.focus();
  }
  menuBtn.addEventListener("click", (e) => {
    e.stopPropagation();
    if (menuEl.hidden) openMenu(); else closeMenu(true);
  });
  menuEl.addEventListener("click", (e) => {
    if (e.target.closest(".card-corner")) return;
    if (e.target.closest("button, a")) closeMenu(false);
  });
  menuWrap.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && !menuEl.hidden) {
      e.stopPropagation();
      closeMenu(true);
      return;
    }
    if (menuEl.hidden || (e.key !== "ArrowDown" && e.key !== "ArrowUp" && e.key !== "Home" && e.key !== "End")) return;
    e.preventDefault();
    const items = menuItems();
    const idx = items.indexOf(document.activeElement);
    let next = idx;
    if (e.key === "ArrowDown") next = (idx + 1) % items.length;
    else if (e.key === "ArrowUp") next = (idx - 1 + items.length) % items.length;
    else if (e.key === "Home") next = 0;
    else next = items.length - 1;
    items[next].focus();
  });
  menuWrap.addEventListener("focusout", (e) => {
    if (!menuEl.hidden && e.relatedTarget && e.relatedTarget !== card && !menuWrap.contains(e.relatedTarget)) closeMenu(false);
  });
  const corner         = card.querySelector(".card-corner");
  const cornerText     = card.querySelector(".corner-text");
  const enableToggle   = card.querySelector(".toggle-enable");
  const priceInput     = card.querySelector(".price-input");
  const providerSelect = card.querySelector(".provider-select");
  const ownChip        = card.querySelector(".own-chip");
  const editBtn        = card.querySelector(".action-link.edit");
  const delBtn         = card.querySelector(".action-link.del");
  const qtyDecBtn      = card.querySelector(".qty-dec");
  const qtyIncBtn      = card.querySelector(".qty-inc");
  const qtyValueEl     = card.querySelector(".qty-value");
  const lineTotalEl    = card.querySelector(".line-total-value");
  const extraWrap       = card.querySelector(".extra-wrap");
  const extraHead        = card.querySelector(".extra-head");
  const extraSumEl       = card.querySelector(".extra-sum");
  const extraListEl      = card.querySelector(".extra-list");
  const extraLabelInput  = card.querySelector(".extra-label-input");
  const extraAmountInput = card.querySelector(".extra-amount-input");
  const extraAddBtn      = card.querySelector(".extra-add-btn");
  const flagsEl          = card.querySelector(".card-flags");
  function refreshFlags() {
    flagsEl.innerHTML = cardFlagsHtml(item);
  }

  function renderExtraList() {
    const costs = item.extraCosts || [];
    extraListEl.innerHTML = costs.map(c =>
      '<div class="extra-row" data-id="' + escapeAttr(c.id) + '">' +
        '<span class="extra-label">' + escapeHtml(c.label) + '</span>' +
        '<span class="extra-amount">' + formatPrice(c.amount) + ' ' + escapeHtml(currency()) + '</span>' +
        '<button type="button" class="extra-del" title="Remove" aria-label="Remove ' + escapeAttr(c.label) + '">&times;</button>' +
      '</div>').join("");
    extraListEl.querySelectorAll(".extra-del").forEach(btn => {
      btn.addEventListener("click", () => {
        const row = btn.closest(".extra-row");
        item.extraCosts = (item.extraCosts || []).filter(c => c.id !== row.dataset.id);
        persist();
        afterCostChange();
      });
    });
    extraSumEl.textContent = extraSumText(item);
  }

  function afterCostChange() {
    renderExtraList();
    lineTotalEl.textContent = formatPrice(lineTotal(item));
    refreshSectionMeta(item.category);
    updateTotals();
    scheduleRelayout();
  }

  extraHead.addEventListener("click", () => extraWrap.classList.toggle("open"));

  function syncAddBtn() {
    extraAddBtn.disabled = !extraLabelInput.value.trim() && !(Number(extraAmountInput.value) > 0);
  }
  extraLabelInput.addEventListener("input", syncAddBtn);
  extraAmountInput.addEventListener("input", syncAddBtn);

  function addExtraCost() {
    const label = cleanName(extraLabelInput.value) || "Extra cost";
    const amount = Math.max(0, Number(extraAmountInput.value) || 0);
    if (!extraLabelInput.value.trim() && !(amount > 0)) return;
    if (!item.extraCosts) item.extraCosts = [];
    item.extraCosts.push({
      id: "cost-" + Date.now() + "-" + Math.random().toString(36).slice(2, 7),
      label: label, amount: amount
    });
    extraLabelInput.value = "";
    extraAmountInput.value = "";
    syncAddBtn();
    persist();
    afterCostChange();
    extraLabelInput.focus();
  }
  extraAddBtn.addEventListener("click", addExtraCost);
  [extraLabelInput, extraAmountInput].forEach(inp => inp.addEventListener("keydown", (e) => {
    if (e.key === "Enter") { e.preventDefault(); addExtraCost(); }
  }));
  renderExtraList();

  const discountWrap       = card.querySelector(".discount-wrap");
  const discountHead       = card.querySelector(".discount-head");
  const discountSumEl      = card.querySelector(".discount-sum");
  const discountTypeBtns   = card.querySelectorAll(".discount-type-btn");
  const discountValueInput = card.querySelector(".discount-value-input");
  const discountClearBtn   = card.querySelector(".discount-clear-btn");

  function ensureDiscount() {
    if (!item.discount) item.discount = { type: "amount", value: 0 };
    return item.discount;
  }

  function syncDiscountUI() {
    const d = ensureDiscount();
    discountTypeBtns.forEach(b => b.classList.toggle("active", b.dataset.type === d.type));
    discountValueInput.value = d.value ? d.value : "";
    discountValueInput.placeholder = d.type === "percent" ? "0" : "0";
    discountValueInput.step = d.type === "percent" ? "1" : "1000";
    discountValueInput.max = d.type === "percent" ? "100" : "";
    discountSumEl.textContent = discountSumText(item);
    discountWrap.classList.toggle("has-discount", Number(d.value) > 0);
  }
  syncDiscountUI();

  discountHead.addEventListener("click", () => discountWrap.classList.toggle("open"));

  function afterDiscountChange() {
    syncDiscountUI();
    lineTotalEl.textContent = formatPrice(lineTotal(item));
    const origEl = card.querySelector(".line-total-original");
    const amt = discountAmount(item);
    if (amt > 0) {
      const text = "was " + formatPrice(preDiscountTotal(item));
      if (origEl) origEl.textContent = text;
      else {
        const row = card.querySelector(".line-total-row");
        const span = document.createElement("span");
        span.className = "line-total-original";
        span.textContent = text;
        row.appendChild(span);
      }
    } else if (origEl) {
      origEl.remove();
    }
    refreshSectionMeta(item.category);
    updateTotals();
    scheduleRelayout();
    persist();
  }

  discountTypeBtns.forEach(btn => btn.addEventListener("click", () => {
    const d = ensureDiscount();
    const type = btn.dataset.type === "percent" ? "percent" : "amount";
    if (d.type === type) return;
    d.type = type;
    if (type === "percent" && d.value > 100) d.value = 100;
    afterDiscountChange();
  }));

  discountValueInput.addEventListener("input", () => {
    const d = ensureDiscount();
    let v = Math.max(0, Number(discountValueInput.value) || 0);
    if (d.type === "percent") v = Math.min(100, v);
    d.value = v;
    afterDiscountChange();
  });

  discountClearBtn.addEventListener("click", () => {
    const d = ensureDiscount();
    d.value = 0;
    discountValueInput.value = "";
    afterDiscountChange();
  });

  function refreshMeta() {
    refreshFlags();
    metaRow.innerHTML = cardMetaInner(item);
    card.classList.toggle("cond-repair", item.condition === "repair");
    card.classList.toggle("cond-replace", item.condition === "replace");
    refreshSectionMeta(item.category);
    updateTotals();
  }

  function refreshStatusRow() {
    refreshFlags();
    statusRow.innerHTML = cardStatusRowHtml(item);
    const purchaseChip = statusRow.querySelector("button.purchase-toggle");
    if (purchaseChip) purchaseChip.addEventListener("click", togglePurchase);
    const otherChip = statusRow.querySelector("button.status-chip:not(.purchase-toggle)");
    if (otherChip) otherChip.addEventListener("click", item.checked ? cycleCondition : cycleStock);
  }

  function refreshPurchaseRow() {
    if (!purchaseRow) return;
    purchaseRow.innerHTML = purchaseRowInnerHtml(item, purchaseExpanded);
  }

  function cycleCondition() {
    const before = snapStatus(item);
    const idx = CONDITION_KEYS.indexOf(item.condition);
    item.condition = CONDITION_KEYS[(idx + 1) % CONDITION_KEYS.length];
    item.conditionAt = today();
    persist();
    afterStatusChange();
    offerStatusUndo(item, before, statusPhrase(item));
  }

  function cycleStock() {
    const before = snapStatus(item);
    item.inStock = item.inStock === false;
    const pp = primaryOf(item);
    if (pp) pp.inStock = item.inStock;
    persist();
    afterStatusChange();
    offerStatusUndo(item, before, '"' + item.nameEn + '" marked ' + (item.inStock === false ? "out of stock." : "in stock."));
  }

  async function togglePurchase() {
    if (!state.paymentMethods || !state.paymentMethods.length) {
      openModalForEdit(item);
      return;
    }
    const pu = purchaseOf(item);
    const hasBnpl = (pu.bnpl || []).length > 0;
    const isCash = pu.cash !== false || !hasBnpl;
    const choice = await openProviderChoice({ cash: isCash, bnpl: (pu.bnpl || []).slice() });
    if (!choice) return;
    if (choice.add) {
      openModalForEdit(item);
      return;
    }
    const before = snapStatus(item);
    if (!item.purchase) item.purchase = defaultPurchase();
    if (choice.bnpl && choice.bnpl.length) {
      item.purchase.cash = false;
      item.purchase.bnpl = choice.bnpl;
    } else {
      item.purchase.cash = true;
      item.purchase.bnpl = [];
    }
    persist();
    refreshStatusRow();
    refreshPurchaseRow();
    updateTotals();
    offerStatusUndo(item, before, '"' + item.nameEn + '": payment method changed.');
  }

  function afterStatusChange() {
    if (grouping || view.items.sort === "status" || (view.items.on && filtersActive())) {
      render();
      revealCard(item.id);
    } else { refreshMeta(); refreshStatusRow(); updateTotals(); }
  }

  function refreshAfterMoney() {
    refreshFlags();
    updateTotals();
    lineTotalEl.textContent = formatPrice(lineTotal(item));
    refreshSectionMeta(item.category);
  }

  enableToggle.addEventListener("change", () => {
    const before = snapStatus(item);
    before.enabled = !enableToggle.checked;
    item.enabled = enableToggle.checked;
    card.classList.toggle("disabled", !item.enabled);
    corner.classList.toggle("on", item.enabled);
    cornerText.textContent = item.enabled ? "On" : "Off";
    refreshOwnChip();
    const sl = card.querySelector("a.action-link.shop");
    if (sl) sl.classList.toggle("disabled-link", !item.enabled);
    persist();
    refreshAfterMoney();
    afterStatusChange();
    offerStatusUndo(item, before, '"' + item.nameEn + '" switched ' + (item.enabled ? "on." : "off."));
  });

  priceInput.addEventListener("input", () => {
    item.price = Math.max(0, Number(priceInput.value) || 0);
    const pp = primaryOf(item);
    if (pp) pp.price = item.price;
    persist();
    refreshAfterMoney();
  });
  priceInput.addEventListener("change", () => {
    priceInput.value = item.price;
    scheduleRelayout();
  });

  if (providerSelect) {
    providerSelect.addEventListener("click", (e) => e.stopPropagation());
    providerSelect.addEventListener("change", () => {
      const idx = Number(providerSelect.value);
      const picked = item.providers && item.providers[idx];
      if (picked) {
        item.primaryProviderId = picked.id;
        item.shop = picked.url || "";
        item.price = Math.max(0, toNumber(picked.price, 0));
        item.inStock = picked.inStock !== false;
        persist();
        render();
      }
    });
  }

  qtyDecBtn.addEventListener("click", () => {
    item.count = normalizeCount(normalizeCount(item.count) - 1);
    qtyValueEl.textContent = item.count;
    persist();
    refreshAfterMoney();
    scheduleRelayout();
  });

  qtyIncBtn.addEventListener("click", () => {
    item.count = normalizeCount(item.count) + 1;
    qtyValueEl.textContent = item.count;
    persist();
    refreshAfterMoney();
    scheduleRelayout();
  });

  function refreshOwnChip() {
    const s = ownChipState(item);
    ownChip.className = "status-chip own-chip " + s.cls;
    ownChip.title = s.title;
    ownChip.innerHTML = statusIconHtml(s.cls) + s.label;
  }

  ownChip.addEventListener("click", () => {
    const before = snapStatus(item);
    setOwned(item, !item.checked);
    card.classList.toggle("checked", item.checked);
    refreshOwnChip();
    persist();
    refreshAfterMoney();
    afterStatusChange();
    offerStatusUndo(item, before, '"' + item.nameEn + '" marked ' + (item.checked ? "owned." : "to buy."));
  });

  const initPurchaseChip = statusRow.querySelector("button.purchase-toggle");
  if (initPurchaseChip) initPurchaseChip.addEventListener("click", togglePurchase);
  const initOtherChip = statusRow.querySelector("button.status-chip:not(.purchase-toggle)");
  if (initOtherChip) initOtherChip.addEventListener("click", item.checked ? cycleCondition : cycleStock);

  editBtn.addEventListener("click", () => openModalForEdit(item));
  card.querySelector(".info-btn").addEventListener("click", () => openSpecsView(item));
  const moveWsBtn = card.querySelector(".move-ws");
  if (moveWsBtn) moveWsBtn.addEventListener("click", () => openWorkspaceMove(new Set([item.id])));

  delBtn.addEventListener("click", async () => {
    const ok = await showConfirm('Delete "' + item.nameEn + '"?', { danger: true, okText: "Delete" });
    if (ok) {
      state.items = state.items.filter(i => i.id !== item.id);
      selectedIds.delete(item.id);
      persist();
      render();
      showUndoToast('"' + item.nameEn + '" deleted.', [item]);
    }
  });

  return card;
}
