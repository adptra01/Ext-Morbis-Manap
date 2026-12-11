import { describe, it, expect } from 'vitest';
import {
  MARK_DEFS,
  activeMarkDefs,
  detailTriggerLabel,
  hasLegacyMarkButton,
  marksSignature,
  readRowHints,
  readRowMarks,
  readRowOutbox,
  triggerLabel,
} from '../../src/features/shared/mKlaimMarkBar.js';

/** Baris palsu: hanya querySelector yang dipakai readRowMarks. */
function rowWithMarks(active: Record<string, boolean>): HTMLTableRowElement {
  return {
    querySelector(selector: string) {
      const def = MARK_DEFS.find((d) => d.button === selector);
      if (!def || !active[def.key]) return null;
      return {
        getAttribute: (name: string) => (name === def.stateAttr ? 'true' : null),
        classList: { contains: () => false },
      };
    },
  } as unknown as HTMLTableRowElement;
}

describe('mKlaimMarkBar — state diffing', () => {
  it('signature stabil walau urutan mark berbeda', () => {
    expect(marksSignature(['labor', 'pre-op'])).toBe(marksSignature(['pre-op', 'labor']));
    expect(marksSignature([])).toBe('');
  });

  it('membaca status antrean kirim dari tombol legacy', () => {
    const row = {
      querySelector(selector: string) {
        if (selector !== 'button.ext-mk-btn[data-ext-mk="readmisi"]') return null;
        return { getAttribute: (n: string) => (n === 'data-ext-outbox' ? 'pending' : null) };
      },
    } as unknown as HTMLTableRowElement;
    expect(readRowOutbox(row)).toEqual({ readmisi: 'pending' });
  });

  it('baris tanpa tombol legacy → status antrean kosong', () => {
    const row = { querySelector: () => null } as unknown as HTMLTableRowElement;
    expect(readRowOutbox(row)).toEqual({});
  });
});

describe('mKlaimMarkBar — label tombol', () => {
  it('tanpa mark → + Mark, dengan mark → Mark (n)', () => {
    expect(triggerLabel(0)).toBe('+ Mark');
    expect(triggerLabel(4)).toBe('Mark (4)');
  });

  it('footer detail → TANDAI / TANDAI (n)', () => {
    expect(detailTriggerLabel(0)).toBe('TANDAI');
    expect(detailTriggerLabel(3)).toBe('TANDAI (3)');
  });
});

describe('mKlaimMarkBar — gate aktif/nonaktif', () => {
  it('key config mengikuti background.ts (bukan nama file fitur)', () => {
    expect(MARK_DEFS.map((d) => d.configKey)).toEqual([
      'mKlaimMarks',
      'mKlaimMarks',
      'mKlaimMarks',
      'mKlaimMarks',
      'mKlaimMarks',
      'mKlaimMarks',
      'mKlaimMarks',
      'mKlaimMarks',
      'mKlaimMarks',
      'mKlaimMarks',
    ]);
  });

  it('hanya mark yang aktif yang dipakai UI', () => {
    const active = activeMarkDefs(new Set(['mKlaimMarks']));
    expect(active.map((d) => d.key)).toEqual([
      'labor',
      'radiologi',
      'batal-berobat',
      'readmisi',
      'pulang-sendiri',
      'anamnesa',
      'billing',
      'pre-op',
      'telaah',
      'partial',
    ]);
    expect(readRowMarks(rowWithMarks({ labor: true, pre_op: true }), active)).toEqual(['labor']);
  });

  it('semua mark OFF → tidak ada def aktif', () => {
    expect(activeMarkDefs(new Set())).toEqual([]);
  });
});

describe('mKlaimMarkBar — baca mark dari tombol lama', () => {
  it('membaca ke-10 mark', () => {
    const all = Object.fromEntries(MARK_DEFS.map((d) => [d.key, true]));
    expect(readRowMarks(rowWithMarks(all))).toEqual(MARK_DEFS.map((d) => d.key));
  });

  it('hanya mark aktif yang terbaca', () => {
    const row = rowWithMarks({ labor: true, anamnesa: true, billing: true, telaah: true });
    expect(readRowMarks(row)).toEqual(['labor', 'anamnesa', 'billing', 'telaah']);
  });

  it('baris tanpa mark menghasilkan array kosong', () => {
    expect(readRowMarks(rowWithMarks({}))).toEqual([]);
  });

  it('membaca hint otomatis dari data-ext-mk-hint', () => {
    const row = {
      querySelector(selector: string) {
        const def = MARK_DEFS.find((d) => d.button === selector);
        if (!def || def.key !== 'readmisi') return null;
        return {
          getAttribute: (name: string) => (name === 'data-ext-mk-hint' ? 'true' : null),
          classList: { contains: () => false },
        };
      },
    } as unknown as HTMLTableRowElement;
    expect(readRowHints(row)).toEqual(['readmisi']);
    expect(readRowMarks(row)).toEqual([]);
  });
});

describe('mKlaimMarkBar — scope baris (jangan kena datepicker)', () => {
  it('baris kalender/datepicker di form pencarian dilewati', () => {
    const calendarRow = {
      querySelector: () => null,
    } as unknown as HTMLTableRowElement;
    expect(hasLegacyMarkButton(calendarRow)).toBe(false);
  });

  it('baris klaim dikenali dari tombol mark lama', () => {
    const claimRow = {
      querySelector: (sel: string) => (sel.includes('ext-preop-btn') ? {} : null),
    } as unknown as HTMLTableRowElement;
    expect(hasLegacyMarkButton(claimRow)).toBe(true);
  });
});
