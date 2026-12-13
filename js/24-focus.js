(function initDialogFocus() {
  const dialogs = () => Array.from(document.querySelectorAll(".modal-bg"));
  let lastOutside = null;
  document.addEventListener("focusin", (e) => {
    if (!e.target.closest(".modal-bg") && e.target !== document.body) lastOutside = e.target;
  });
  const wasOpen = new WeakMap();
  const observer = new MutationObserver(() => {
    let anyOpen = false;
    dialogs().forEach(bg => {
      const open = bg.classList.contains("show");
      if (open) anyOpen = true;
      wasOpen.set(bg, open);
    });
    if (!anyOpen && lastOutside && document.contains(lastOutside) && lastOutside.offsetParent !== null) {
      const active = document.activeElement;
      if (!active || active === document.body || active.closest(".modal-bg")) lastOutside.focus({ preventScroll: true });
    }
  });
  dialogs().forEach(bg => observer.observe(bg, { attributes: true, attributeFilter: ["class"] }));
})();
