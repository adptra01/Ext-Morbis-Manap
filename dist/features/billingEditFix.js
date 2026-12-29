"use strict";
var __morbis_feature = (() => {
  // src/features/shared/billingTools.ts
  function stripEditPrefix(value) {
    return String(value ?? "").replace(/^(?:edit_)+/, "");
  }

  // src/features/billingEditFix.ts
  (function() {
    const MAX_WAIT = 100;
    let waited = 0;
    const w = window;
    const check = setInterval(function() {
      waited++;
      const enabled = document.documentElement.getAttribute("data-ext-billing-edit-fix");
      if (enabled !== null) {
        clearInterval(check);
        if (enabled !== "1") return;
        patchFunction();
      } else if (waited >= MAX_WAIT) {
        clearInterval(check);
      }
    }, 50);
    function patchFunction() {
      const MAX_RETRIES = 50;
      let retries = 0;
      const poll = setInterval(function() {
        retries++;
        if (typeof w.hitungTotal === "function") {
          clearInterval(poll);
          if (w.__extBillingEditFix) return;
          w.__extBillingEditFix = true;
          const originalFn = w.hitungTotal;
          w.hitungTotal = function(...args) {
            const no = args[0];
            if (no !== void 0 && no !== null && String(no) !== "") {
              const el = document.getElementById(
                "id_detail_" + String(no)
              );
              if (el) {
                const cleaned = stripEditPrefix(el.value || "");
                if (cleaned !== el.value) el.value = cleaned;
              }
            }
            return originalFn.apply(this, args);
          };
        } else if (retries >= MAX_RETRIES) {
          clearInterval(poll);
        }
      }, 200);
    }
  })();
})();
