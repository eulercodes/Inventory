(function initOffline() {
  const wanted = location.protocol === "https:" || /[?&]sw=1\b/.test(location.search);
  if ("serviceWorker" in navigator && wanted) {
    window.addEventListener("load", () => {
      navigator.serviceWorker.register("sw.js").catch(e => reportError("service worker", e));
    });
  }
  window.addEventListener("offline", () => {
    showToast("You are offline. Everything still works, and changes stay in this browser.", "info");
  });
  window.addEventListener("online", () => {
    showToast("Back online.", "success");
  });
})();
