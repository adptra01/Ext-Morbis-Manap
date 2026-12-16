#!/usr/bin/env node
/**
 * Pack extension untuk distribusi & auto-update:
 *  - ZIP biasa (fallback: load-unpacked / kirim manual)
 *  - CRX3 SIGNED (auto-update enterprise via update.xml + policy Forcelist)
 *
 * Key signing:
 *  --key <path.pem>   prioritas 1
 *  env CRX_KEY_FILE   prioritas 2
 *  dist.pem (root)    prioritas 3 (dev lokal; sudah di .gitignore)
 *  --require-key      gagal keras bila key tidak ada (dipakai CI)
 *
 * Output (deploy/):
 *  morbis-v<version>.zip   — arsip ZIP dist
 *  morbis-v<version>.crx   — CRX3 signed (bila key tersedia)
 *  update.xml              — manifest auto-update; appid = ID asli dari key
 *  releases/v<version>/    — release IMMUTABLE (crx, zip, metadata.json,
 *                            sha256sums.txt) — tidak pernah dihapus dari Pages.
 *
 * codebase update.xml menunjuk ke releases/v<version>/ agar artifact versi
 * lama tetap bisa diunduh (retensi/audit) saat rilis berikutnya tayang.
 * --channel <nama> (atau env CHANNEL) dicatat di metadata.json; default
 * "production" (Phase C akan memakai staging vs production).
 *
 * CRX3 (sesuai components/crx_file/crx3.proto Chromium): file = "Cr24"
 *  + version 3 + u32(header.length) + header + zip, dengan header =
 *  CrxFileHeader { sha256_with_rsa = 2: AsymmetricKeyProof { public_key = 1,
 *                                                            signature = 2 },
 *                  signed_header_data = 10000: SignedData { crx_id = 1 } }
 *  SignedData.crx_id = 16 byte mentah sha256(spki)[:16].
 *  signature = RSA-PKCS1v1.5-SHA256("CRX3 SignedData\0" + u32LE(len(shd))
 *              + shd + zip). Tanpa konteks ini Chrome menolak:
 *  CRX_SIGNATURE_VERIFICATION_FAILED / CRX_REQUIRED_PROOF_MISSING.
 */
import {
  readFileSync,
  writeFileSync,
  mkdirSync,
  existsSync,
  copyFileSync,
  rmSync,
  cpSync,
  readdirSync,
  realpathSync,
} from 'node:fs';
import { join, resolve, dirname, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { execSync } from 'node:child_process';
import { createHash, createSign, createPrivateKey, createPublicKey } from 'node:crypto';
import { transform } from 'esbuild';

const __dirname = dirname(fileURLToPath(import.meta.url));
const rootDir = resolve(__dirname, '..');
const distDir = resolve(rootDir, 'dist');
const deployDir = resolve(rootDir, 'deploy');
const UPDATES_BASE = 'https://adptra01.github.io/Ext-Morbis-Manap';

function getManifest() {
  return JSON.parse(readFileSync(join(distDir, 'manifest.json'), 'utf-8'));
}

function resolveKey(requireKey) {
  const args = process.argv.slice(2);
  const keyIdx = args.indexOf('--key');
  const candidates = [];
  if (keyIdx !== -1 && args[keyIdx + 1]) candidates.push(args[keyIdx + 1]);
  if (process.env.CRX_KEY_FILE) candidates.push(process.env.CRX_KEY_FILE);
  candidates.push(join(rootDir, 'dist.pem'));
  for (const p of candidates) {
    if (existsSync(p)) return p;
  }
  if (requireKey) {
    console.error(
      '[pack] FATAL: key .pem tidak ditemukan. Berikan --key <path>, env CRX_KEY_FILE, ' +
        'atau (CI) secret CRX_SIGNING_KEY. Auto-update tidak bisa diproduksi tanpa key.',
    );
    process.exit(1);
  }
  return null;
}

/* ---------- metadata release (Phase B: immutable artifact + audit) ---------- */
function channelArg() {
  const args = process.argv.slice(2);
  const idx = args.indexOf('--channel');
  if (idx !== -1 && args[idx + 1]) return args[idx + 1];
  return process.env.CHANNEL || 'production';
}

function buildId() {
  if (process.env.GITHUB_RUN_ID) return `run-${process.env.GITHUB_RUN_ID}`;
  if (process.env.GITHUB_RUN_NUMBER) return `run-${process.env.GITHUB_RUN_NUMBER}`;
  return 'local';
}

function gitHead() {
  try {
    return execSync('git rev-parse HEAD', { stdio: ['ignore', 'pipe', 'ignore'] })
      .toString()
      .trim();
  } catch {
    return 'unknown';
  }
}

function sha256File(path) {
  return createHash('sha256').update(readFileSync(path)).digest('hex');
}

/* ---------- protobuf wire writer (mini, cukup untuk CRX3) ---------- */
function varint(n) {
  const out = [];
  let v = n >>> 0;
  while (v >= 0x80) {
    out.push((v & 0x7f) | 0x80);
    v >>>= 7;
  }
  out.push(v);
  return Buffer.from(out);
}

function lenDelim(field, buf) {
  return Buffer.concat([varint((field << 3) | 2), varint(buf.length), buf]);
}

/* ---------- CRX3 ---------- */
function spkiOf(pemPath) {
  return createPublicKey(createPrivateKey(readFileSync(pemPath))).export({
    type: 'spki',
    format: 'der',
  });
}

function crxIdFromSpki(spkiDer) {
  const hex = createHash('sha256').update(spkiDer).digest('hex').slice(0, 32);
  return [...hex].map((c) => String.fromCharCode(97 + parseInt(c, 16))).join('');
}

function buildCrx3(zipData, spkiDer, privateKey) {
  const u32 = (v) => {
    const b = Buffer.alloc(4);
    b.writeUInt32LE(v, 0);
    return b;
  };
  // SignedData { crx_id = sha256(spki)[:16] } — tepat 16 byte mentah.
  const crxIdBytes = createHash('sha256').update(spkiDer).digest().subarray(0, 16);
  const signedHeaderData = lenDelim(1, crxIdBytes);

  // Konteks yang di-sign (spec): "CRX3 SignedData\0" + ukuran + shd + zip.
  const toSign = Buffer.concat([
    Buffer.from('CRX3 SignedData\0', 'utf8'),
    u32(signedHeaderData.length),
    signedHeaderData,
    zipData,
  ]);
  const signer = createSign('RSA-SHA256');
  signer.update(toSign);
  signer.end();
  const signature = signer.sign(privateKey);

  const proof = Buffer.concat([lenDelim(1, spkiDer), lenDelim(2, signature)]);
  const header = Buffer.concat([lenDelim(2, proof), lenDelim(10000, signedHeaderData)]);

  return Buffer.concat([Buffer.from('Cr24', 'ascii'), u32(3), u32(header.length), header, zipData]);
}

/* ---------- staging: bersih + minify sebelum zip ----------
 * dist/ di repo sengaja dev-build (unminified + sourcemap, mudah di-debug &
 * di-review). Yang DIKIRIM adalah salinan bersih: .map dibuang, file yatim &
 * chunk/assets basi dipangkas, dan SEMUA .js terminify via esbuild.transform
 * (aman — tidak menyentuh modul graph; popup/sidepanel/chunks vite yang
 * minify-nya dimatikan karena segfault rolldown/oxc di Node 26 ikut kecil).
 */
const DEAD_RELEASE_FILES = [
  'features/billingFilterPersistence.js',
  'features/shared/batchUtils.js',
  'features/shared/utils.js',
  'features/shared/types.js',
  'features/antrianFarmasiDisplay.js',
];

function stripMaps(dir) {
  for (const e of readdirSync(dir, { withFileTypes: true })) {
    const p = join(dir, e.name);
    if (e.isDirectory()) stripMaps(p);
    else if (e.name.endsWith('.map')) rmSync(p, { force: true });
  }
}

function pruneDeadFiles(staging) {
  for (const rel of DEAD_RELEASE_FILES) {
    const p = join(staging, rel);
    if (existsSync(p)) {
      rmSync(p, { force: true });
      console.log(`[pack] dead pruned: ${rel}`);
    }
  }
}

// Nama aset bisa nested (mis. assets/fonts/InterVariable.woff2) dan bukan
// hanya js/css, jadi path lengkap + ekstensi aset ikut dicocokkan.
const ASSET_EXT = 'js|css|woff2?|ttf|otf|eot|svg|png|jpe?g|gif|webp|ico|json|wasm';
const ASSET_REF_RE = new RegExp(`(?:chunks|assets)\\/[\\w./-]+\\.(?:${ASSET_EXT})`, 'g');
const ASSET_FILE_RE = new RegExp(`\\.(?:${ASSET_EXT})$`, 'i');

// Referensi RELATIF di dalam assets/ atau chunks/ (url("../fonts/X.woff2"),
// import './x.png', url("fonts/X.woff2")) tidak tertangkap ASSET_REF_RE karena
// tidak berprefiks. Resolve terhadap folder file pemakai, lalu simpan sebagai
// rel-staging bila targetnya memang berada di bawah assets/ atau chunks/.
function addRelativeAssetRefs(refs, staging, file, content) {
  const fileRel = relative(staging, file).split(sep).join('/');
  if (!/^(?:assets|chunks)\//.test(fileRel)) return;
  const candidates = [];
  for (const m of content.matchAll(/url\(\s*(['"]?)([^'")]+)\1\s*\)/g)) candidates.push(m[2]);
  for (const m of content.matchAll(/(['"])([^'"]+)\1/g)) candidates.push(m[2]);
  for (const raw of candidates) {
    const spec = raw.trim().split(/[?#]/)[0];
    if (!ASSET_FILE_RE.test(spec)) continue;
    // Absolute path / URL / protocol-relative sudah ditangani pemindaian prefixed.
    if (/^(?:[a-z][a-z0-9+.-]*:|\/\/|\/|#)/i.test(spec)) continue;
    const resolved = resolve(dirname(file), spec);
    const rel = relative(staging, resolved).split(sep).join('/');
    // Hanya target nyata di bawah assets/chunks: ref ke file yang tidak ada
    // tidak boleh menahan apa pun (dan tidak relevan untuk prune).
    if (/^(?:assets|chunks)\//.test(rel) && existsSync(resolved)) refs.add(rel);
  }
}

function collectAssetRefs(staging) {
  const refs = new Set();
  (function scan(dir) {
    for (const e of readdirSync(dir, { withFileTypes: true })) {
      const p = join(dir, e.name);
      if (e.isDirectory()) scan(p);
      else if (/\.(?:js|css|html|json)$/.test(e.name)) {
        const content = readFileSync(p, 'utf-8');
        for (const m of content.matchAll(ASSET_REF_RE)) refs.add(m[0]);
        addRelativeAssetRefs(refs, staging, p, content);
      }
    }
  })(staging);
  return refs;
}

function pruneUnreferencedChunks(staging) {
  const refs = collectAssetRefs(staging);
  // Walk rekursif: yang dihapus hanya FILE yang tak direferensikan; direktori
  // baru dibuang bila sudah kosong. Jangan pernah rmSync direktori non-kosong
  // tanpa recursive (itu penyebab EISDIR saat assets/fonts muncul).
  const pruneDir = (dir) => {
    if (!existsSync(dir)) return;
    for (const e of readdirSync(dir, { withFileTypes: true })) {
      const p = join(dir, e.name);
      const rel = relative(staging, p).split(sep).join('/');
      if (e.isDirectory()) pruneDir(p);
      else if (!refs.has(rel)) {
        rmSync(p, { force: true });
        console.log(`[pack] stale pruned: ${rel}`);
      }
    }
    if (readdirSync(dir).length === 0) rmSync(dir, { recursive: true, force: true });
  };
  for (const dir of ['chunks', 'assets']) pruneDir(join(staging, dir));
}

async function minifyJsTree(dir) {
  const targets = [];
  (function walk(d) {
    for (const e of readdirSync(d, { withFileTypes: true })) {
      const p = join(d, e.name);
      if (e.isDirectory()) walk(p);
      else if (e.name.endsWith('.js')) targets.push(p);
    }
  })(dir);
  await Promise.all(
    targets.map(async (p) => {
      const out = await transform(readFileSync(p, 'utf-8'), {
        minify: true,
        target: 'es2020',
      });
      writeFileSync(p, out.code);
    }),
  );
  console.log(`[pack] minified ${targets.length} js files`);
}

async function stageReleaseBundle() {
  const staging = join(deployDir, `.stage-${buildId()}`);
  rmSync(staging, { recursive: true, force: true });
  cpSync(distDir, staging, { recursive: true });
  stripMaps(staging);
  pruneDeadFiles(staging);
  pruneUnreferencedChunks(staging);
  await minifyJsTree(staging);
  return staging;
}

async function packChrome(requireKey) {
  mkdirSync(deployDir, { recursive: true });
  const manifest = getManifest();
  const version = manifest.version;
  const crxPath = join(deployDir, `morbis-v${version}.crx`);
  const zipPath = join(deployDir, `morbis-v${version}.zip`);
  const keyPath = resolveKey(requireKey);
  const channel = channelArg();

  // ZIP selalu diproduksi (fallback load-unpacked / arsip) — dari staging
  // yang sudah dibersihkan (tanpa .map / file yatim / chunk basi) + terminify.
  const staging = await stageReleaseBundle();
  try {
    execSync(`cd "${staging}" && zip -q -rX "${zipPath}" .`, { stdio: 'inherit' });
  } finally {
    rmSync(staging, { recursive: true, force: true });
  }
  const zipData = readFileSync(zipPath);
  console.log(`[pack] ZIP v${version} → ${zipPath}`);

  let crxSha = null;
  let extId = null;
  if (!keyPath) {
    console.log('[pack] CRX dilewati: key .pem tidak tersedia (hanya ZIP diproduksi).');
  } else {
    const spki = spkiOf(keyPath);
    const privateKey = createPrivateKey(readFileSync(keyPath));
    extId = crxIdFromSpki(spki);

    writeFileSync(crxPath, buildCrx3(zipData, spki, privateKey));
    crxSha = sha256File(crxPath);
    console.log(`[pack] CRX3 signed v${version} → ${crxPath}`);
    console.log(`[pack] EXT_ID: ${extId}`);
    console.log(`[pack] SHA-256: ${crxSha}`);
  }

  // update.xml hanya valid bila ada key (appid dari key = sumber tunggal ID).
  // SELALU tulis dua manifest: production (deploy/update.xml) dan staging
  // (deploy/channels/staging/update.xml). Workflow yang memutuskan channel
  // mana yang dipublikasikan ke Pages — pack.mjs tidak menghapus milik channel
  // lain; isinya identik (appid+codebase sama), bedanya hanya lokasi publikasi.
  if (extId) {
    const updateXml = `<?xml version='1.0' encoding='UTF-8'?>
<!-- Auto-generated by CI (scripts/pack.mjs). Chrome/Edge/Brave enterprise update manifest. -->
<gupdate xmlns='http://www.google.com/update2/response' protocol='2.0'>
  <app appid='${extId}'>
    <updatecheck codebase='${UPDATES_BASE}/releases/v${version}/morbis-v${version}.crx' version='${version}' />
  </app>
</gupdate>`;
    writeFileSync(join(deployDir, 'update.xml'), updateXml);
    console.log(`[pack] update.xml (production) → appid ${extId}, version ${version}`);
    const stagingChannelDir = join(deployDir, 'channels', 'staging');
    mkdirSync(stagingChannelDir, { recursive: true });
    writeFileSync(join(stagingChannelDir, 'update.xml'), updateXml);
    console.log(`[pack] update.xml (staging) → appid ${extId}, version ${version}`);
  }

  // ==== Release immutable + integrity record (tidak pernah dihapus di Pages) ====
  const releaseDir = join(deployDir, 'releases', `v${version}`);
  mkdirSync(releaseDir, { recursive: true });
  copyFileSync(zipPath, join(releaseDir, `morbis-v${version}.zip`));
  // crxPath hanya ada bila key tersedia (zip-only lokal / fallback).
  if (existsSync(crxPath)) {
    copyFileSync(crxPath, join(releaseDir, `morbis-v${version}.crx`));
  }

  const primaryArtifact = crxSha ? `morbis-v${version}.crx` : `morbis-v${version}.zip`;
  const metadata = {
    extension: 'morbis',
    version,
    git_commit: gitHead(),
    sha256: crxSha || sha256File(zipPath),
    build_id: buildId(),
    channel,
    released_at: new Date().toISOString(),
  };
  writeFileSync(join(releaseDir, 'metadata.json'), JSON.stringify(metadata, null, 2) + '\n');
  const sums = [`${metadata.sha256}  ${primaryArtifact}`];
  if (crxSha) {
    sums.push(`${sha256File(zipPath)}  morbis-v${version}.zip`);
  }
  writeFileSync(join(releaseDir, 'sha256sums.txt'), sums.join('\n') + '\n');
  console.log(
    `[pack] Release immutable → deploy/releases/v${version}/ (${primaryArtifact}, metadata.json, sha256sums.txt)`,
  );
}

export { pruneUnreferencedChunks, stageReleaseBundle };

// realpath: argv[1] bisa berupa symlink (mis. bin shim), sedangkan
// import.meta.url sudah ter-resolve ke file asli.
const isMain = (() => {
  if (!process.argv[1]) return false;
  try {
    return realpathSync(resolve(process.argv[1])) === realpathSync(fileURLToPath(import.meta.url));
  } catch {
    return false;
  }
})();
if (isMain) {
  const requireKey = process.argv.slice(2).includes('--require-key');
  try {
    console.log('[pack] Starting pack process...');
    await packChrome(requireKey);
    console.log('[pack] Pack complete!');
  } catch (e) {
    console.error('[pack] Error:', e.message || e);
    process.exit(1);
  }
}
