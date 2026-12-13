/* ============================================================
   Entry point
   ============================================================ */
(function () {
  "use strict";
  const boot = () => window.JP && window.JP.start && window.JP.start();
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", boot);
  } else {
    boot();
  }
})();
