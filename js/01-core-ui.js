document.addEventListener("error", e => {
  const t = e.target;
  if (t && t.tagName === "IMG" && !t.dataset.fallback) {
    t.dataset.fallback = "1";
    t.src = "data:image/svg+xml," + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="120" height="120"><rect width="120" height="120" fill="#e4e5e9"/><path d="M30 84l20-26 14 18 10-12 16 20z" fill="#b4b7c2"/><circle cx="44" cy="40" r="8" fill="#b4b7c2"/></svg>');
  }
}, true);

function applyMode(mode) {
  document.documentElement.dataset.mode = mode;
  const btn = document.getElementById("mode-toggle");
  if (!btn) return;
  const dark = mode === "dark";
  btn.setAttribute("aria-checked", String(dark));
  btn.title = dark ? "Switch to light mode" : "Switch to dark mode";
}

applyMode("light");
document.getElementById("mode-toggle").addEventListener("click", () => {
  const next = document.documentElement.dataset.mode === "dark" ? "light" : "dark";
  applyMode(next);
  if (state && state.meta) {
    state.meta.mode = next;
    persist();
  }
});

const scrollTopBtn = document.getElementById("scroll-top-btn");
window.addEventListener("scroll", () => {
  scrollTopBtn.classList.toggle("show", window.scrollY > 400);
}, { passive: true });
scrollTopBtn.addEventListener("click", () => {
  window.scrollTo({ top: 0, behavior: prefersReducedMotion() ? "auto" : "smooth" });
});

const fabAddWrap = document.getElementById("fab-add-wrap");
const fabAddBtn = document.getElementById("fab-add-btn");
function closeFabMenu() {
  fabAddWrap.classList.remove("open");
  fabAddBtn.setAttribute("aria-expanded", "false");
}
fabAddBtn.addEventListener("click", (e) => {
  e.stopPropagation();
  const open = fabAddWrap.classList.toggle("open");
  fabAddBtn.setAttribute("aria-expanded", String(open));
});
document.getElementById("fab-add-menu").addEventListener("click", (e) => {
  if (e.target.closest(".fab-mini")) closeFabMenu();
});
document.getElementById("fab-add-item-btn").addEventListener("click", () => openModalForAdd());
document.getElementById("fab-add-section-btn").addEventListener("click", () => openSectionModal(null));
document.addEventListener("click", (e) => {
  if (!fabAddWrap.contains(e.target)) closeFabMenu();
});

(function initHoverTips() {
  const TARGETS = "button, .bulk-check-wrap";
  const tip = document.createElement("div");
  tip.className = "hover-tip";
  tip.setAttribute("role", "tooltip");
  document.body.appendChild(tip);
  let current = null;
  let suppressed = null;
  let tipW = 0, tipH = 0;
  let px = 0, py = 0, placeFrame = 0, watchTimer = 0;

  function isIconOnly(el) {
    const probe = el.cloneNode(true);
    probe.querySelectorAll(".badge-count").forEach(b => b.remove());
    return !/[\p{L}\p{N}]/u.test(probe.textContent);
  }
  function labelFor(el) {
    if (el.hasAttribute("title")) {
      el.dataset.tip = el.getAttribute("title");
      el.removeAttribute("title");
    }
    return (el.dataset.tip || el.getAttribute("aria-label") || "").trim();
  }
  function place(x, y) {
    const gap = 14;
    let left = x + gap;
    let top = y + gap + 6;
    if (left + tipW > window.innerWidth - 8) left = x - tipW - gap;
    if (top + tipH > window.innerHeight - 8) top = y - tipH - gap;
    tip.style.left = Math.max(8, left) + "px";
    tip.style.top = Math.max(8, top) + "px";
  }
  function queuePlace(x, y) {
    px = x;
    py = y;
    if (placeFrame) return;
    placeFrame = requestAnimationFrame(() => {
      placeFrame = 0;
      if (current) place(px, py);
    });
  }
  function hide() {
    if (!current) return;
    current = null;
    clearInterval(watchTimer);
    watchTimer = 0;
    tip.classList.remove("show");
  }
  function targetOf(e) {
    return e.pointerType === "mouse" && e.target instanceof Element ? e.target.closest(TARGETS) : null;
  }

  document.addEventListener("pointermove", (e) => {
    const el = targetOf(e);
    if (el !== suppressed) suppressed = null;
    if (!el || document.body.classList.contains("dragging-now")) { hide(); return; }
    if (el === current) { queuePlace(e.clientX, e.clientY); return; }
    if (!isIconOnly(el)) { hide(); return; }
    const text = labelFor(el);
    if (!text || el === suppressed) { hide(); return; }
    tip.textContent = text;
    tipW = tip.offsetWidth;
    tipH = tip.offsetHeight;
    current = el;
    place(e.clientX, e.clientY);
    tip.classList.add("show");
    clearInterval(watchTimer);
    watchTimer = setInterval(() => { if (!current || !current.isConnected) hide(); }, 200);
  }, { passive: true });
  document.addEventListener("pointerdown", (e) => {
    suppressed = e.target instanceof Element ? e.target.closest(TARGETS) : null;
    hide();
  });
  document.addEventListener("pointerout", (e) => { if (!e.relatedTarget) hide(); });
  document.addEventListener("scroll", hide, true);
  document.addEventListener("keydown", hide);
  window.addEventListener("blur", hide);
})();

function showToast(message, type) {
  const stack = document.getElementById("toast-stack");
  const el = document.createElement("div");
  el.className = "toast " + (type || "info");
  el.setAttribute("role", type === "error" ? "alert" : "status");
  el.textContent = message;
  stack.appendChild(el);
  requestAnimationFrame(() => el.classList.add("show"));
  const life = type === "error" ? 6000 : 3600;
  setTimeout(() => {
    el.classList.remove("show");
    setTimeout(() => el.remove(), 300);
  }, life);
}

const reportedErrors = new Set();
function reportError(context, err, userMessage) {
  console.warn("[" + context + "]", err);
  if (userMessage && !reportedErrors.has(context)) {
    reportedErrors.add(context);
    showToast(userMessage, "error");
  }
}

function showConfirm(message, opts) {
  opts = opts || {};
  return new Promise(resolve => {
    const bg = document.getElementById("confirm-bg");
    const okBtn = document.getElementById("confirm-ok");
    const cancelBtn = document.getElementById("confirm-cancel");
    document.getElementById("confirm-message").textContent = message;
    okBtn.textContent = opts.okText || "OK";
    okBtn.classList.toggle("danger", !!opts.danger);
    cancelBtn.textContent = opts.cancelText || "Cancel";
    bg.dataset.locked = opts.locked ? "1" : "";
    bg.classList.add("show");
    function cleanup(result) {
      bg.classList.remove("show");
      bg.dataset.locked = "";
      okBtn.classList.remove("danger");
      okBtn.removeEventListener("click", onOk);
      cancelBtn.removeEventListener("click", onCancel);
      bg.removeEventListener("click", onBgClick);
      resolve(result);
    }
    function onOk() { cleanup(true); }
    function onCancel() { cleanup(false); }
    function onBgClick(e) { if (e.target === bg && !opts.locked) cleanup(false); }
    okBtn.addEventListener("click", onOk);
    cancelBtn.addEventListener("click", onCancel);
    bg.addEventListener("click", onBgClick);
  });
}

function openProviderChoice(current) {
  return new Promise(resolve => {
    const bg = document.getElementById("provider-choice-bg");
    const list = document.getElementById("provider-choice-list");
    const cancelBtn = document.getElementById("provider-choice-cancel");
    const okBtn = document.getElementById("provider-choice-ok");
    const sel = {
      cash: !!(current && current.cash),
      bnpl: (current && current.bnpl) ? current.bnpl.slice() : []
    };

    function renderList() {
      let html =
        '<label class="provider-choice-item">' +
          '<input type="checkbox" id="provider-choice-cash-cb"' + (sel.cash ? " checked" : "") + '>' +
          '<span>Cash</span>' +
        '</label>';
      html += (state.paymentMethods || []).map(m => {
        const checked = sel.bnpl.indexOf(m.id) >= 0;
        return '<label class="provider-choice-item" data-id="' + escapeAttr(m.id) + '">' +
          '<input type="checkbox" class="provider-choice-cb"' + (checked ? " checked" : "") + '>' +
          (m.logoUrl ? '<img src="' + escapeAttr(m.logoUrl) + '" alt="" referrerpolicy="no-referrer" onerror="this.remove();">' : "") +
          '<span>' + escapeHtml(m.name) + '</span>' +
        '</label>';
      }).join("");
      html += '<button type="button" class="btn provider-choice-add" id="provider-choice-add">+ Add new BNPL service</button>';
      list.innerHTML = html;
    }
    renderList();
    bg.classList.add("show");

    function cleanup(result) {
      bg.classList.remove("show");
      list.removeEventListener("change", onListChange);
      list.removeEventListener("click", onListClick);
      okBtn.removeEventListener("click", onOk);
      cancelBtn.removeEventListener("click", onCancel);
      bg.removeEventListener("click", onBgClick);
      resolve(result);
    }
    function onListChange(e) {
      if (e.target.id === "provider-choice-cash-cb") {
        sel.cash = e.target.checked;
        if (sel.cash && sel.bnpl.length) { sel.bnpl = []; renderList(); }
        return;
      }
      if (e.target.classList.contains("provider-choice-cb")) {
        const row = e.target.closest(".provider-choice-item");
        const id = row && row.dataset.id;
        if (!id) return;
        const idx = sel.bnpl.indexOf(id);
        if (e.target.checked) {
          if (idx === -1) sel.bnpl.push(id);
          if (sel.cash) { sel.cash = false; renderList(); }
        } else if (idx >= 0) {
          sel.bnpl.splice(idx, 1);
        }
      }
    }
    function onListClick(e) {
      if (e.target.closest("#provider-choice-add")) cleanup({ add: true });
    }
    function onOk() { cleanup({ cash: sel.cash, bnpl: sel.bnpl.slice() }); }
    function onCancel() { cleanup(null); }
    function onBgClick(e) { if (e.target === bg) cleanup(null); }
    list.addEventListener("change", onListChange);
    list.addEventListener("click", onListClick);
    okBtn.addEventListener("click", onOk);
    cancelBtn.addEventListener("click", onCancel);
    bg.addEventListener("click", onBgClick);
  });
}
