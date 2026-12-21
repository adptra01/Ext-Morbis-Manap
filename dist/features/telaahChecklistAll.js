"use strict";
var __morbis_feature = (() => {
  // src/features/telaahChecklistAll.ts
  (() => {
    const FLAG = "__extTelaahChecklistAll";
    const w = window;
    if (w[FLAG]) return;
    w[FLAG] = true;
    const norm = (s) => (s || "").replace(/\s+/g, " ").trim().toLowerCase();
    function isMasterCheckbox(input) {
      if (input.dataset.extTelaahMaster === "1") return true;
      const id = norm(input.id || "");
      const name = norm(input.getAttribute("name") || "");
      const cls = norm(input.className || "");
      const aria = norm(input.getAttribute("aria-label") || "");
      const label = input.closest("label")?.textContent || "" || (input.id ? document.querySelector(`label[for="${CSS.escape(input.id)}"]`)?.textContent || "" : "") || input.parentElement?.textContent || "";
      const text = norm(`${label} ${aria}`);
      const attrHit = /(^|[_\-\s])(check.?all|pilih.?semua|select.?all|semua)($|[_\-\s])/.test(
        `${id} ${name} ${cls}`
      );
      const textHit = /(pilih semua|centang semua|check all|select all|\bsemua\b)/.test(text);
      if (textHit && text.length > 40 && !attrHit) return false;
      return attrHit || textHit;
    }
    function containerFor(input) {
      return input.closest("fieldset") || input.closest(".modal-body") || input.closest(".modal") || input.closest("form") || input.closest("table") || input.parentElement;
    }
    function itemCheckboxes(master) {
      const root = containerFor(master);
      if (!root) return [];
      return Array.from(root.querySelectorAll('input[type="checkbox"]')).filter(
        (cb) => cb !== master && !cb.disabled && !isMasterCheckbox(cb)
      );
    }
    function syncMaster(master) {
      const items = itemCheckboxes(master);
      if (!items.length) return;
      const allChecked = items.every((cb) => cb.checked);
      const indeterminate = !allChecked && items.some((cb) => cb.checked);
      if (master.checked !== allChecked) master.checked = allChecked;
      if (master.indeterminate !== indeterminate) master.indeterminate = indeterminate;
    }
    function bindMaster(master) {
      if (master.dataset.extTelaahMasterBound === "1") return;
      master.dataset.extTelaahMasterBound = "1";
      master.dataset.extTelaahMaster = "1";
      master.addEventListener("change", () => {
        const next = master.checked;
        const items = itemCheckboxes(master);
        for (const cb of items) {
          if (cb.checked !== next) {
            cb.checked = next;
            cb.dispatchEvent(new Event("change", { bubbles: true }));
          }
        }
        master.indeterminate = false;
      });
    }
    function setText(el, text) {
      if (el && el.textContent !== text) el.textContent = text;
    }
    function syncGroup(scope, group) {
      const items = groupCheckboxes(group, scope);
      if (!items.length) return;
      const checked = items.filter((cb) => cb.checked).length;
      const allChecked = checked === items.length;
      const btn = scope.querySelector(`.tr-btn-check-all[data-check-group="${CSS.escape(group)}"]`);
      setText(btn, allChecked ? "Batal Centang" : "Centang Semua");
      const count = scope.querySelector(`[data-count-for="${CSS.escape(group)}"]`);
      setText(count, `${checked} / ${items.length}`);
      for (const cb of items) syncCheckVisual(cb);
    }
    function scan(root = document) {
      const boxes = Array.from(root.querySelectorAll('input[type="checkbox"]'));
      for (const cb of boxes) {
        if (isMasterCheckbox(cb)) bindMaster(cb);
      }
      const masters = boxes.filter((cb) => cb.dataset.extTelaahMaster === "1");
      for (const m of masters) syncMaster(m);
      const scopes = [];
      const modal = document.querySelector("#tr-modal");
      if (modal) scopes.push(modal);
      scopes.push(document);
      const seen = /* @__PURE__ */ new Set();
      for (const scope of scopes) {
        const groups = Array.from(scope.querySelectorAll("[data-check-group]")).map((el) => el.getAttribute("data-check-group") || "").filter(Boolean);
        for (const g of groups) {
          const key = `${scope === document ? "doc" : "modal"}:${g}`;
          if (seen.has(key)) continue;
          seen.add(key);
          syncGroup(scope, g);
        }
      }
    }
    function groupCheckboxes(group, scope) {
      const sel = `input[type="checkbox"][data-check-group="${CSS.escape(group)}"]`;
      return Array.from(scope.querySelectorAll(sel)).filter((cb) => !cb.disabled);
    }
    function syncCheckVisual(cb) {
      const label = cb.closest("label");
      if (!label) return;
      if (label.classList.contains("tr-check-item")) {
        label.classList.toggle("is-checked", cb.checked);
      }
    }
    function handleCheckAllButton(btn) {
      const group = btn.getAttribute("data-check-group") || "";
      if (!group) return false;
      const scope = btn.closest("#tr-modal") || btn.closest(".modal") || document;
      const items = groupCheckboxes(group, scope);
      if (!items.length) return false;
      const next = !items.every((cb) => cb.checked);
      for (const cb of items) {
        if (cb.checked === next) continue;
        cb.checked = next;
        syncCheckVisual(cb);
        cb.dispatchEvent(new Event("change", { bubbles: true }));
      }
      btn.textContent = next ? "Batal Centang" : "Centang Semua";
      const count = scope.querySelector(`[data-count-for="${CSS.escape(group)}"]`);
      if (count) count.textContent = `${next ? items.length : 0} / ${items.length}`;
      return true;
    }
    function syncRadioVisual(scope) {
      const radios = Array.from(
        scope.querySelectorAll('input.tr-konseling-radio[type="radio"]')
      );
      for (const r of radios) {
        const label = r.closest("label");
        if (label) label.classList.toggle("is-selected", r.checked);
      }
    }
    function handleKonselingAllButton(btn) {
      const value = btn.getAttribute("data-check-value");
      if (value !== "1" && value !== "0") return false;
      const scope = btn.closest("#tr-modal") || btn.closest(".modal") || document;
      const radios = Array.from(
        scope.querySelectorAll(
          `input.tr-konseling-radio[type="radio"][value="${value}"]`
        )
      ).filter((r) => !r.disabled);
      if (!radios.length) return false;
      for (const r of radios) {
        if (r.checked) continue;
        r.checked = true;
        r.dispatchEvent(new Event("change", { bubbles: true }));
      }
      syncRadioVisual(scope);
      return true;
    }
    document.addEventListener(
      "click",
      (e) => {
        const t = e.target;
        if (!t) return;
        const checkAll = t.closest(".tr-btn-check-all[data-check-group]");
        if (checkAll) {
          if (handleCheckAllButton(checkAll)) {
            e.preventDefault();
            e.stopPropagation();
          }
          return;
        }
        const konselingAll = t.closest(
          ".tr-btn-check-all-konseling[data-check-value]"
        );
        if (konselingAll && handleKonselingAllButton(konselingAll)) {
          e.preventDefault();
          e.stopPropagation();
        }
      },
      true
    );
    document.addEventListener(
      "change",
      (e) => {
        const t = e.target;
        if (!(t instanceof HTMLInputElement)) return;
        if (t.type === "radio" && t.classList.contains("tr-konseling-radio")) {
          const scope = t.closest("#tr-modal") || t.closest(".modal") || document;
          syncRadioVisual(scope);
          return;
        }
        if (t.type === "checkbox") {
          const group = t.getAttribute("data-check-group");
          if (group) {
            const scope = t.closest("#tr-modal") || t.closest(".modal") || document;
            const items = groupCheckboxes(group, scope);
            const allChecked = items.length > 0 && items.every((cb) => cb.checked);
            const btn = scope.querySelector(
              `.tr-btn-check-all[data-check-group="${CSS.escape(group)}"]`
            );
            if (btn) btn.textContent = allChecked ? "Batal Centang" : "Centang Semua";
            const count = scope.querySelector(`[data-count-for="${CSS.escape(group)}"]`);
            if (count)
              count.textContent = `${items.filter((cb) => cb.checked).length} / ${items.length}`;
          }
          syncCheckVisual(t);
          if (t.dataset.extTelaahMaster !== "1") {
            const root = containerFor(t);
            if (!root) return;
            const masters = Array.from(
              root.querySelectorAll(
                'input[type="checkbox"][data-ext-telaah-master="1"]'
              )
            );
            for (const m of masters) syncMaster(m);
          }
        }
      },
      true
    );
    const run = () => scan(document);
    if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", run);
    else run();
    let scanTimer;
    const scheduleScan = () => {
      if (scanTimer !== void 0) return;
      scanTimer = window.setTimeout(() => {
        scanTimer = void 0;
        scan(document);
      }, 100);
    };
    const obs = new MutationObserver(scheduleScan);
    obs.observe(document.documentElement || document.body, { childList: true, subtree: true });
    window.setTimeout(run, 500);
    window.setTimeout(run, 1500);
  })();
})();
