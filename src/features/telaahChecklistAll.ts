/**
 * telaahChecklistAll — perbaiki "Centang Semua" pada form
 * input telaah resep (popup/modal) di halaman detail/edit resep.
 *
 * Halaman target:
 * - /inventory/penjualan-resep-edit/detail*
 * - /inventory/resep/penerimaan/detail*
 *
 * Menangani tombol native MORBIS:
 * - .tr-btn-check-all[data-check-group]  -> centang/batal centang checkbox grup
 * - .tr-btn-check-all-konseling[data-check-value] -> pilih Ya/Tidak semua
 * Juga fallback untuk checkbox master "pilih semua".
 */
(() => {
  const FLAG = '__extTelaahChecklistAll';
  const w = window as unknown as Record<string, unknown>;
  if (w[FLAG]) return;
  w[FLAG] = true;

  const norm = (s: string) => (s || '').replace(/\s+/g, ' ').trim().toLowerCase();

  function isMasterCheckbox(input: HTMLInputElement): boolean {
    if (input.dataset.extTelaahMaster === '1') return true;
    const id = norm(input.id || '');
    const name = norm(input.getAttribute('name') || '');
    const cls = norm(input.className || '');
    const aria = norm(input.getAttribute('aria-label') || '');
    const label =
      input.closest('label')?.textContent ||
      '' ||
      (input.id
        ? document.querySelector(`label[for="${CSS.escape(input.id)}"]`)?.textContent || ''
        : '') ||
      input.parentElement?.textContent ||
      '';
    const text = norm(`${label} ${aria}`);
    const attrHit = /(^|[_\-\s])(check.?all|pilih.?semua|select.?all|semua)($|[_\-\s])/.test(
      `${id} ${name} ${cls}`,
    );
    const textHit = /(pilih semua|centang semua|check all|select all|\bsemua\b)/.test(text);
    if (textHit && text.length > 40 && !attrHit) return false;
    return attrHit || textHit;
  }

  function containerFor(input: HTMLInputElement): HTMLElement | null {
    return (
      input.closest('fieldset') ||
      input.closest('.modal-body') ||
      input.closest('.modal') ||
      input.closest('form') ||
      input.closest('table') ||
      input.parentElement
    );
  }

  function itemCheckboxes(master: HTMLInputElement): HTMLInputElement[] {
    const root = containerFor(master);
    if (!root) return [];
    return Array.from(root.querySelectorAll<HTMLInputElement>('input[type="checkbox"]')).filter(
      (cb) => cb !== master && !cb.disabled && !isMasterCheckbox(cb),
    );
  }

  function syncMaster(master: HTMLInputElement): void {
    const items = itemCheckboxes(master);
    if (!items.length) return;
    const allChecked = items.every((cb) => cb.checked);
    const indeterminate = !allChecked && items.some((cb) => cb.checked);
    if (master.checked !== allChecked) master.checked = allChecked;
    if (master.indeterminate !== indeterminate) master.indeterminate = indeterminate;
  }

  function bindMaster(master: HTMLInputElement): void {
    if (master.dataset.extTelaahMasterBound === '1') return;
    master.dataset.extTelaahMasterBound = '1';
    master.dataset.extTelaahMaster = '1';
    master.addEventListener('change', () => {
      // Snapshot: dispatch 'change' memicu listener capture yang menjalankan
      // syncMaster dan bisa mengubah master.checked di tengah loop.
      const next = master.checked;
      const items = itemCheckboxes(master);
      for (const cb of items) {
        if (cb.checked !== next) {
          cb.checked = next;
          cb.dispatchEvent(new Event('change', { bubbles: true }));
        }
      }
      master.indeterminate = false;
    });
  }

  /** Tulis teks hanya jika berubah (menghindari mutation record berulang). */
  function setText(el: Element | null, text: string): void {
    if (el && el.textContent !== text) el.textContent = text;
  }

  function syncGroup(scope: ParentNode, group: string): void {
    const items = groupCheckboxes(group, scope);
    if (!items.length) return;
    const checked = items.filter((cb) => cb.checked).length;
    const allChecked = checked === items.length;
    const btn = scope.querySelector(`.tr-btn-check-all[data-check-group="${CSS.escape(group)}"]`);
    setText(btn, allChecked ? 'Batal Centang' : 'Centang Semua');
    const count = scope.querySelector(`[data-count-for="${CSS.escape(group)}"]`);
    setText(count, `${checked} / ${items.length}`);
    for (const cb of items) syncCheckVisual(cb);
  }

  function scan(root: ParentNode = document): void {
    const boxes = Array.from(root.querySelectorAll<HTMLInputElement>('input[type="checkbox"]'));
    for (const cb of boxes) {
      if (isMasterCheckbox(cb)) bindMaster(cb);
    }
    const masters = boxes.filter((cb) => cb.dataset.extTelaahMaster === '1');
    for (const m of masters) syncMaster(m);

    const scopes: ParentNode[] = [];
    const modal = document.querySelector('#tr-modal');
    if (modal) scopes.push(modal);
    scopes.push(document);
    const seen = new Set<string>();
    for (const scope of scopes) {
      const groups = Array.from(scope.querySelectorAll<HTMLElement>('[data-check-group]'))
        .map((el) => el.getAttribute('data-check-group') || '')
        .filter(Boolean);
      for (const g of groups) {
        const key = `${scope === document ? 'doc' : 'modal'}:${g}`;
        if (seen.has(key)) continue;
        seen.add(key);
        syncGroup(scope, g);
      }
    }
  }

  // --- Tombol native telaah resep (Centang Semua / Centang Semua Ya/Tidak) ---
  function groupCheckboxes(group: string, scope: ParentNode): HTMLInputElement[] {
    const sel = `input[type="checkbox"][data-check-group="${CSS.escape(group)}"]`;
    return Array.from(scope.querySelectorAll<HTMLInputElement>(sel)).filter((cb) => !cb.disabled);
  }

  function syncCheckVisual(cb: HTMLInputElement): void {
    const label = cb.closest('label');
    if (!label) return;
    if (label.classList.contains('tr-check-item')) {
      label.classList.toggle('is-checked', cb.checked);
    }
  }

  /** @returns true bila klik ditangani (baru boleh ditelan). */
  function handleCheckAllButton(btn: HTMLElement): boolean {
    const group = btn.getAttribute('data-check-group') || '';
    if (!group) return false;
    const scope = btn.closest('#tr-modal') || btn.closest('.modal') || document;
    const items = groupCheckboxes(group, scope);
    if (!items.length) return false;
    const next = !items.every((cb) => cb.checked);
    for (const cb of items) {
      if (cb.checked === next) continue;
      cb.checked = next;
      syncCheckVisual(cb);
      // Teruskan change agar side effect native per-item tetap jalan.
      cb.dispatchEvent(new Event('change', { bubbles: true }));
    }
    // update label/count UI bila ada
    btn.textContent = next ? 'Batal Centang' : 'Centang Semua';
    const count = scope.querySelector(`[data-count-for="${CSS.escape(group)}"]`);
    if (count) count.textContent = `${next ? items.length : 0} / ${items.length}`;
    return true;
  }

  function syncRadioVisual(scope: ParentNode): void {
    const radios = Array.from(
      scope.querySelectorAll<HTMLInputElement>('input.tr-konseling-radio[type="radio"]'),
    );
    for (const r of radios) {
      const label = r.closest('label');
      if (label) label.classList.toggle('is-selected', r.checked);
    }
  }

  /** @returns true bila klik ditangani (baru boleh ditelan). */
  function handleKonselingAllButton(btn: HTMLElement): boolean {
    const value = btn.getAttribute('data-check-value');
    if (value !== '1' && value !== '0') return false;
    const scope = btn.closest('#tr-modal') || btn.closest('.modal') || document;
    const radios = Array.from(
      scope.querySelectorAll<HTMLInputElement>(
        `input.tr-konseling-radio[type="radio"][value="${value}"]`,
      ),
    ).filter((r) => !r.disabled);
    if (!radios.length) return false;
    for (const r of radios) {
      if (r.checked) continue;
      r.checked = true;
      r.dispatchEvent(new Event('change', { bubbles: true }));
    }
    syncRadioVisual(scope);
    return true;
  }

  document.addEventListener(
    'click',
    (e) => {
      const t = e.target as HTMLElement | null;
      if (!t) return;
      const checkAll = t.closest('.tr-btn-check-all[data-check-group]') as HTMLElement | null;
      if (checkAll) {
        if (handleCheckAllButton(checkAll)) {
          e.preventDefault();
          e.stopPropagation();
        }
        return;
      }
      const konselingAll = t.closest(
        '.tr-btn-check-all-konseling[data-check-value]',
      ) as HTMLElement | null;
      if (konselingAll && handleKonselingAllButton(konselingAll)) {
        e.preventDefault();
        e.stopPropagation();
      }
    },
    true,
  );

  document.addEventListener(
    'change',
    (e) => {
      const t = e.target as HTMLElement | null;
      if (!(t instanceof HTMLInputElement)) return;
      if (t.type === 'radio' && t.classList.contains('tr-konseling-radio')) {
        const scope = t.closest('#tr-modal') || t.closest('.modal') || document;
        syncRadioVisual(scope);
        return;
      }
      if (t.type === 'checkbox') {
        const group = t.getAttribute('data-check-group');
        if (group) {
          const scope = t.closest('#tr-modal') || t.closest('.modal') || document;
          const items = groupCheckboxes(group, scope);
          const allChecked = items.length > 0 && items.every((cb) => cb.checked);
          const btn = scope.querySelector(
            `.tr-btn-check-all[data-check-group="${CSS.escape(group)}"]`,
          );
          if (btn) btn.textContent = allChecked ? 'Batal Centang' : 'Centang Semua';
          const count = scope.querySelector(`[data-count-for="${CSS.escape(group)}"]`);
          if (count)
            count.textContent = `${items.filter((cb) => cb.checked).length} / ${items.length}`;
        }
        syncCheckVisual(t);
        if (t.dataset.extTelaahMaster !== '1') {
          const root = containerFor(t);
          if (!root) return;
          const masters = Array.from(
            root.querySelectorAll<HTMLInputElement>(
              'input[type="checkbox"][data-ext-telaah-master="1"]',
            ),
          );
          for (const m of masters) syncMaster(m);
        }
      }
    },
    true,
  );

  const run = () => scan(document);
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', run);
  else run();
  let scanTimer: number | undefined;
  const scheduleScan = (): void => {
    if (scanTimer !== undefined) return;
    scanTimer = window.setTimeout(() => {
      scanTimer = undefined;
      scan(document);
    }, 100);
  };
  const obs = new MutationObserver(scheduleScan);
  obs.observe(document.documentElement || document.body, { childList: true, subtree: true });
  window.setTimeout(run, 500);
  window.setTimeout(run, 1500);
})();
