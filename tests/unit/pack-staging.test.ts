/**
 * Regresi staging pack: prune aset tidak boleh mengasumsikan entri selalu
 * file. `assets/fonts` adalah direktori dan dulu memicu EISDIR di CI.
 */
import { describe, it, expect, afterEach } from 'vitest';
import { mkdtempSync, mkdirSync, writeFileSync, existsSync, rmSync } from 'fs';
import { tmpdir } from 'os';
import { join } from 'path';
import { pruneUnreferencedChunks } from '../../scripts/pack.mjs';

let dirs: string[] = [];

function makeStaging(): string {
  const dir = mkdtempSync(join(tmpdir(), 'morbis-pack-'));
  dirs.push(dir);
  return dir;
}

afterEach(() => {
  for (const d of dirs) rmSync(d, { recursive: true, force: true });
  dirs = [];
});

describe('pack staging prune', () => {
  it('keeps nested referenced assets (assets/fonts/InterVariable.woff2)', () => {
    const s = makeStaging();
    mkdirSync(join(s, 'features'), { recursive: true });
    mkdirSync(join(s, 'assets', 'fonts'), { recursive: true });
    mkdirSync(join(s, 'popup'), { recursive: true });
    writeFileSync(
      join(s, 'features', 'fontInterGlobal.js'),
      'const u = chrome.runtime.getURL("assets/fonts/InterVariable.woff2");',
    );
    writeFileSync(join(s, 'assets', 'fonts', 'InterVariable.woff2'), 'font');
    writeFileSync(join(s, 'popup', 'index.html'), '<link href="/assets/version-abc.css">');
    writeFileSync(join(s, 'assets', 'version-abc.css'), 'body{}');

    pruneUnreferencedChunks(s);

    expect(existsSync(join(s, 'assets', 'fonts', 'InterVariable.woff2'))).toBe(true);
    expect(existsSync(join(s, 'assets', 'version-abc.css'))).toBe(true);
  });

  it('prunes stale nested assets without EISDIR and removes empty dirs', () => {
    const s = makeStaging();
    mkdirSync(join(s, 'assets', 'fonts'), { recursive: true });
    writeFileSync(join(s, 'assets', 'fonts', 'Stale.woff2'), 'stale');
    writeFileSync(join(s, 'assets', 'stale.js'), 'x');

    expect(() => pruneUnreferencedChunks(s)).not.toThrow();
    expect(existsSync(join(s, 'assets', 'fonts'))).toBe(false);
    expect(existsSync(join(s, 'assets'))).toBe(false);
  });

  it('keeps referenced sibling and prunes stale sibling in the same directory', () => {
    const s = makeStaging();
    mkdirSync(join(s, 'assets', 'fonts'), { recursive: true });
    // Referensi bare relatif terhadap CSS di direktori yang sama.
    writeFileSync(join(s, 'assets', 'fonts', 'loader.css'), '@font-face{src:url(Keep.woff2)}');
    writeFileSync(join(s, 'assets', 'fonts', 'Keep.woff2'), 'keep');
    writeFileSync(join(s, 'assets', 'fonts', 'Stale.woff2'), 'stale');

    pruneUnreferencedChunks(s);

    expect(existsSync(join(s, 'assets', 'fonts', 'Keep.woff2'))).toBe(true);
    expect(existsSync(join(s, 'assets', 'fonts', 'Stale.woff2'))).toBe(false);
    expect(existsSync(join(s, 'assets', 'fonts'))).toBe(true);
  });

  it('keeps assets referenced relatively from CSS (../ and ./)', () => {
    const s = makeStaging();
    mkdirSync(join(s, 'assets', 'css'), { recursive: true });
    mkdirSync(join(s, 'assets', 'fonts'), { recursive: true });
    writeFileSync(
      join(s, 'assets', 'css', 'theme.css'),
      '@font-face{src:url("../fonts/Rel.woff2")} .i{background:url("./icon.png")}',
    );
    writeFileSync(join(s, 'assets', 'fonts', 'Rel.woff2'), 'font');
    writeFileSync(join(s, 'assets', 'css', 'icon.png'), 'png');
    writeFileSync(join(s, 'assets', 'fonts', 'Stale.woff2'), 'stale');

    pruneUnreferencedChunks(s);

    expect(existsSync(join(s, 'assets', 'fonts', 'Rel.woff2'))).toBe(true);
    expect(existsSync(join(s, 'assets', 'css', 'icon.png'))).toBe(true);
    expect(existsSync(join(s, 'assets', 'fonts', 'Stale.woff2'))).toBe(false);
  });

  it('keeps nested assets referenced relatively from a chunk', () => {
    const s = makeStaging();
    mkdirSync(join(s, 'chunks', 'media'), { recursive: true });
    // Sengaja tanpa substring "chunks/"/"assets/" agar hanya fallback relatif
    // yang bisa menahannya.
    writeFileSync(
      join(s, 'chunks', 'lazy.js'),
      'const f = new URL("./media/Chunk.woff2", import.meta.url);',
    );
    writeFileSync(join(s, 'chunks', 'media', 'Chunk.woff2'), 'font');

    pruneUnreferencedChunks(s);

    expect(existsSync(join(s, 'chunks', 'media', 'Chunk.woff2'))).toBe(true);
  });
});
