/**
 * paList — deteksi penomoran/poin di awal baris isi cetakan PA (murni,
 * unit-tested).
 *
 * Baris bernomor/berpoin ("1. …", "2) …", "II. …", "(IV) …", "- …",
 * "• …") dirender sebagai hanging indent: penanda di kolom kiri tetap,
 * teks lanjutan sejajar di bawah teks (bukan di bawah penanda).
 *
 * Pola SENGAJA konservatif: romawi & digit butuh titik/kurung tutup
 * tepat setelahnya ("In …", "Dr. …", "ICD-O : …", "No. RM") tidak
 * cocok dan tetap tampil polos.
 */
const MARKER_RE = /^(---|--|\(?[IVXLC]+[.)]|\d+[.)]|[a-z][.)]|[-•–—*])\s+/i;

export function parseIndentedListLine(rawLine: string): {
  indentLevel: number;
  trimmed: string;
} {
  // Tab & spasi ganjil dari data lama dinormalkan agar marker tetap
  // dikenali (sebelumnya baris ber-tab jadi teks polos menempel kiri).
  const line = (rawLine ?? '').replace(/\t/g, '  ');
  const afterSpaces = line.trimStart();
  const leadingSpaces = line.length - afterSpaces.length;
  const spaceIndent = Math.floor(leadingSpaces / 2);
  // '>' / '>>' / '>>>' = indent manual tanpa nomor/poin (UI cetak PA).
  const quoteIndent = afterSpaces.match(/^(>{1,3})\s+(.*)$/);
  if (quoteIndent) {
    return {
      indentLevel: spaceIndent + quoteIndent[1].length,
      trimmed: quoteIndent[2],
    };
  }
  return {
    indentLevel: spaceIndent,
    trimmed: afterSpaces,
  };
}

/**
 * Item pertama kehilangan awalan Romawi ("I. ") saat dirender server.
 * Pulihkan bila ada "II. " di item lain — KECUALI item pertama adalah
 * kalimat pengantar berakhir ":" yang item berikutnya sudah "I. "
 * (mis. Makroskopik "… sebagai berikut:" lalu "I. Mammae dextra").
 * Pada Mikroskopik ("… sebagai berikut:" lalu "- Papilla mamma")
 * penomoran tetap dipulihkan.
 */
export function shouldRestoreInitialRomanMarker(items: string[]): boolean {
  if (items.length < 2) return false;
  const first = items[0].trimStart();
  const second = items[1].trimStart();
  const secondIsRomanOne = /^I\.\s/.test(second);

  return (
    !/^[IVXLC]+\.\s/.test(first) &&
    (!/:\s*$/.test(first) || !secondIsRomanOne) &&
    items.slice(1).some((item) => /^II\.\s/.test(item.trimStart()))
  );
}

export function splitListMarker(text: string): [marker: string, rest: string] | null {
  const t = text ?? '';
  const m = t.match(MARKER_RE);
  if (!m) return null;
  const rest = t.slice(m[0].length).trim();
  if (rest === '') return null;
  // "C. albicans", "E. coli": singkatan genus di awal kalimat bukan
  // penanda daftar huruf A./B. (huruf besar + kata berikut huruf kecil).
  if (/^[A-Z][.)]$/.test(m[1]) && /^[a-z]/.test(rest)) return null;
  return [m[1], rest];
}

const DASH_MARKER_RE = /^[-•–—*](?:\s|$)/;

/**
 * "II.- teks" (penanda menempel ke dash) → "II. - teks" agar dikenali
 * sebagai item bernomor yang berisi dash, bukan teks polos.
 */
export function normalizeGluedListMarker(line: string): string {
  return line.replace(/^(\s*)(\(?(?:[IVXLC]+|\d+|[a-zA-Z])[.)])(?=[-•–—*]\s)/, '$1$2 ');
}

/**
 * Normalisasi indentasi spasi satu blok baris (hasil pecahan paragraf HTML).
 *
 * Baris pertama blok selalu membawa indentasi format template server
 * (`<p>\n   isi`), bukan level daftar — berlaku juga bila diawali marker
 * ("- …", "I. …", "1. …"). Indentasi kosmetik seragam >= 4 spasi pada semua
 * baris (format HTML lama) di-dedent lebih dulu agar level relatif tetap benar.
 * Baris berpindah manual ">" tidak di-nol-kan.
 */
export function normalizeBlockIndent(
  entries: readonly { leading: number; cleaned: string }[],
): string[] {
  const minLeading = entries.reduce(
    (min, entry) => Math.min(min, entry.leading),
    Number.POSITIVE_INFINITY,
  );
  // Indentasi seragam berapa pun (2/3/16 spasi) adalah indentasi format
  // template — dedent semuanya; level relatif antar-baris tetap dihitung.
  const base = Number.isFinite(minLeading) && minLeading > 0 ? minLeading : 0;
  const firstIsQuote = entries.length > 0 && /^>/.test(entries[0].cleaned);
  return entries.map(({ leading, cleaned }, idx) => {
    const effectiveLeading = idx === 0 && !firstIsQuote ? 0 : Math.max(0, leading - base);
    const indentLevel = Math.floor(effectiveLeading / 2);
    return indentLevel > 0 ? '  '.repeat(indentLevel) + cleaned : cleaned;
  });
}

/**
 * Baris dash di bawah item bernomor yang sudah memuat dash ("I. - …")
 * diratakan menjadi satu level dash agar sejajar di bawah dash tersebut.
 * Berlaku sampai item bernomor baru, paragraf baru (baris kosong), atau
 * baris non-dash. Spasi/bertingkat ekstra (mis. "  -- …") ikut dinormalkan
 * karena hasil penomoran editor lama bisa menyisakan level lebih dalam.
 */
/**
 * Prefix sebelum dash inline pada item sebelumnya, mis. `"DD: "` dari
 * `"DD: - Small cell carcinoma"`. Dipakai agar baris dash lanjutan sejajar
 * dengan dash pertama (bukan menjorok karena spasi indentasi).
 * Mengembalikan '' bila tidak ada pola "Label: - …".
 */
export function inlineDashAlignPrefix(prevItem: string): string {
  const m = (prevItem || '').match(/^([^<>\n]{0,60}:)([ \t]*)[-•–—]\s+/);
  return m ? m[1] + m[2] : '';
}

export function normalizeCombinedDashItems(items: string[], para: number[] = []): string[] {
  let combined = false;
  return items.map((it, i) => {
    if (para.includes(i)) combined = false;
    // Baris ber-indent manual ">" jangan dinormalkan/dibuang prefix-nya.
    if (/^\s*>/.test(it)) {
      combined = false;
      return it;
    }
    const { trimmed: rawTrimmed } = parseIndentedListLine(it);
    const trimmed = rawTrimmed.trimStart();
    if (!trimmed.trim()) {
      combined = false;
      return it;
    }
    const mk = splitListMarker(trimmed);
    if (mk && /^[\dIVXLCa-z]+[.)]$/i.test(mk[0])) {
      combined = DASH_MARKER_RE.test(mk[1]);
      return it;
    }
    const dashLike = mk ? /^(-{1,3}|[•–—*])$/.test(mk[0]) : DASH_MARKER_RE.test(trimmed);
    if (combined && dashLike) {
      const rest = mk ? mk[1] : trimmed.replace(/^[-•–—*]\s+/, '');
      return rest ? '- ' + rest : '-';
    }
    if (!dashLike) combined = false;
    return it;
  });
}
