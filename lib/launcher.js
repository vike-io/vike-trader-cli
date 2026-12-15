'use strict';
// The launcher: on first run it downloads `vike-trader` and `vike-relay` for this platform from the public
// mirror's release named by `vikeTraderRelease` in package.json, checks both against that release's
// SHA256SUMS (a mismatch installs nothing), puts them side by side (the CLI starts the relay from beside
// itself) and runs `vike-trader` with the user's arguments. No install script and no dependency: `npm i -g`
// runs nothing.

const crypto = require('node:crypto');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const MIRROR = 'https://github.com/vike-io/vike-trader/releases/download';

/** The two programs for `platform`/`arch`, CLI first, or null when this package does not run there. */
function assetsFor(platform, arch) {
  if (arch !== 'x64') return null;
  if (platform === 'win32') return ['vike-trader.exe', 'vike-relay.exe'];
  if (platform === 'linux') return ['vike-trader', 'vike-relay'];
  return null;
}

/** The one line printed on any other platform. */
function unsupportedLine(platform, arch) {
  return `vike-trader: this package runs on Windows x64 and Linux x64 only (this is ${platform}-${arch}).`;
}

/** `SHA256SUMS` text -> Map(name -> lowercase hex). A malformed line or a name listed twice with two hashes refuses. */
function parseSums(text) {
  const sums = new Map();
  for (const raw of text.split(/\r?\n/)) {
    if (raw.trim() === '') continue;
    const m = /^([0-9a-fA-F]{64}) [ *](.+)$/.exec(raw);
    if (!m) throw new Error(`SHA256SUMS has a line that is not "<sha256>  <name>": ${JSON.stringify(raw)}`);
    const [, hash, name] = m;
    const prev = sums.get(name);
    if (prev && prev !== hash.toLowerCase()) throw new Error(`SHA256SUMS lists ${name} twice with two hashes`);
    sums.set(name, hash.toLowerCase());
  }
  return sums;
}

/** Throws unless `bytes` hash to the line `sums` carries for `name`. */
function verify(name, bytes, sums) {
  const want = sums.get(name);
  if (!want) throw new Error(`the release's SHA256SUMS does not list ${name}`);
  const got = crypto.createHash('sha256').update(bytes).digest('hex');
  if (got !== want) throw new Error(`refusing ${name}: its SHA-256 is ${got}, the release's SHA256SUMS says ${want}`);
}

/** Where a release's programs live: one folder per release tag, under the user's cache. */
function cacheDir(tag, env = process.env, platform = process.platform) {
  const base =
    platform === 'win32'
      ? env.LOCALAPPDATA || path.join(os.homedir(), 'AppData', 'Local')
      : env.XDG_CACHE_HOME || path.join(os.homedir(), '.cache');
  // shortcut: older releases' folders are never pruned; add a sweep when that costs anyone disk.
  return path.join(base, 'vike-trader-cli', tag);
}

/** GET `url` as bytes (fetch follows GitHub's redirect to the asset store). */
async function download(url) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`could not download ${url}: HTTP ${res.status}`);
  return Buffer.from(await res.arrayBuffer());
}

/**
 * Makes sure `dir` holds every name in `names`, verified. Present files are trusted: a file only gets its
 * final name after its bytes matched. Otherwise every name is fetched with `get(url)` and verified BEFORE
 * anything is written, so a mismatch leaves the folder as it was.
 */
async function ensureInstalled({ dir, tag, names, get = download, log = () => {} }) {
  const paths = names.map((n) => path.join(dir, n));
  if (paths.every((p) => fs.existsSync(p))) return paths;
  log(`vike-trader: fetching ${names.join(' and ')} ${tag} from ${MIRROR.replace('/releases/download', '')} (once)`);
  const sums = parseSums((await get(`${MIRROR}/${tag}/SHA256SUMS`)).toString('utf8'));
  const blobs = [];
  for (const name of names) {
    const bytes = await get(`${MIRROR}/${tag}/${name}`);
    verify(name, bytes, sums);
    blobs.push(bytes);
  }
  fs.mkdirSync(dir, { recursive: true });
  names.forEach((name, i) => {
    const tmp = `${paths[i]}.${process.pid}.tmp`;
    fs.writeFileSync(tmp, blobs[i], { mode: 0o755 });
    try {
      fs.renameSync(tmp, paths[i]);
    } catch (e) {
      fs.rmSync(tmp, { force: true });
      // Another first run won the race (Windows refuses to replace a running .exe): its bytes were verified too.
      if (!fs.existsSync(paths[i])) throw e;
    }
  });
  return paths;
}

module.exports = { MIRROR, assetsFor, unsupportedLine, parseSums, verify, cacheDir, download, ensureInstalled };
