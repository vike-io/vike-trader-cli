'use strict';
// Offline: the platform map, the checksum check and every refusal, with a fake download and a temp folder.
const test = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const L = require('../lib/launcher.js');

const sha = (b) => crypto.createHash('sha256').update(b).digest('hex');
const TAG = 'v9.9.9';

/** A fake mirror: `files` by name, plus the SHA256SUMS over `sums` (defaults to the true hashes). */
function mirror(files, sums = files) {
  const text = Object.entries(sums)
    .map(([n, b]) => `${typeof b === 'string' && /^[0-9a-f]{64}$/.test(b) ? b : sha(b)}  ${n}`)
    .join('\n');
  const got = [];
  const get = async (url) => {
    got.push(url);
    const name = url.slice(`${L.MIRROR}/${TAG}/`.length);
    if (name === 'SHA256SUMS') return Buffer.from(text + '\n');
    if (!(name in files)) throw new Error(`could not download ${url}: HTTP 404`);
    return Buffer.from(files[name]);
  };
  return { get, got };
}

const tmp = () => fs.mkdtempSync(path.join(os.tmpdir(), 'vike-trader-cli-test-'));

test('platform map: Windows and Linux x64 only, CLI first', () => {
  assert.deepEqual(L.assetsFor('win32', 'x64'), ['vike-trader.exe', 'vike-relay.exe']);
  assert.deepEqual(L.assetsFor('linux', 'x64'), ['vike-trader', 'vike-relay']);
  for (const [p, a] of [['darwin', 'arm64'], ['darwin', 'x64'], ['linux', 'arm64'], ['win32', 'arm64'], ['freebsd', 'x64'], ['win32', 'ia32']]) {
    assert.equal(L.assetsFor(p, a), null, `${p}-${a}`);
  }
  const line = L.unsupportedLine('darwin', 'arm64');
  assert.match(line, /Windows x64 and Linux x64 only/);
  assert.match(line, /darwin-arm64/);
  assert.ok(!line.includes('\n'), 'one line');
});

test('the binary exits non-zero with that line on an unsupported platform', () => {
  const { spawnSync } = require('node:child_process');
  // Fake the platform before the launcher reads it; nothing is downloaded on this path.
  const pre = "Object.defineProperty(process, 'platform', { value: 'darwin' });";
  const r = spawnSync(process.execPath, ['-e', `${pre} require(${JSON.stringify(path.join(__dirname, '..', 'bin', 'vike-trader.js'))})`], { encoding: 'utf8' });
  assert.equal(r.status, 1);
  assert.equal(r.stderr.trim().split('\n').length, 1);
  assert.match(r.stderr, /Windows x64 and Linux x64 only/);
});

test('the binary runs the cached vike-trader with the user\'s args and passes its exit code back', { skip: !L.assetsFor(process.platform, process.arch) }, () => {
  const { spawnSync } = require('node:child_process');
  const cache = tmp();
  const { vikeTraderRelease: tag } = require('../package.json');
  const names = L.assetsFor(process.platform, process.arch);
  const env = { ...process.env, LOCALAPPDATA: cache, XDG_CACHE_HOME: cache };
  const dir = L.cacheDir(tag, env);
  fs.mkdirSync(dir, { recursive: true });
  // A stand-in CLI that is a real program on this box: node itself, under the CLI's name. Present files mean no download.
  fs.copyFileSync(process.execPath, path.join(dir, names[0]));
  fs.writeFileSync(path.join(dir, names[1]), '');
  const r = spawnSync(
    process.execPath,
    [path.join(__dirname, '..', 'bin', 'vike-trader.js'), '-e', 'console.log(process.argv.slice(1).join(" ")); process.exit(7)', 'a b', 'c'],
    { encoding: 'utf8', env },
  );
  fs.rmSync(cache, { recursive: true, force: true }); // the stand-in is a whole node binary
  assert.equal(r.stdout.trim(), 'a b c');
  assert.equal(r.status, 7);
});

test('parseSums reads sha256sum output and refuses junk and conflicting lines', () => {
  const a = 'a'.repeat(64);
  const B = 'B'.repeat(64);
  const sums = L.parseSums(`${a}  vike-trader\r\n${B} *vike-relay.exe\n\n`);
  assert.equal(sums.get('vike-trader'), a);
  assert.equal(sums.get('vike-relay.exe'), 'b'.repeat(64));
  assert.throws(() => L.parseSums('not a line'), /not "<sha256>  <name>"/);
  assert.throws(() => L.parseSums(`${a}  x\n${B}  x`), /twice/);
});

test('verify: a match passes, a mismatch and an unlisted name refuse', () => {
  const bytes = Buffer.from('cli');
  const sums = new Map([['vike-trader', sha(bytes)]]);
  L.verify('vike-trader', bytes, sums);
  assert.throws(() => L.verify('vike-trader', Buffer.from('tampered'), sums), /refusing vike-trader: its SHA-256 is/);
  assert.throws(() => L.verify('vike-relay', bytes, sums), /does not list vike-relay/);
});

test('install: both programs land side by side, executable, and a second run downloads nothing', async () => {
  const dir = path.join(tmp(), TAG);
  const m = mirror({ 'vike-trader': 'cli bytes', 'vike-relay': 'relay bytes', other: 'x' });
  const paths = await L.ensureInstalled({ dir, tag: TAG, names: ['vike-trader', 'vike-relay'], get: m.get });
  assert.deepEqual(paths, [path.join(dir, 'vike-trader'), path.join(dir, 'vike-relay')]);
  assert.equal(path.dirname(paths[0]), path.dirname(paths[1]), 'the relay is beside the CLI');
  assert.equal(fs.readFileSync(paths[0], 'utf8'), 'cli bytes');
  if (process.platform !== 'win32') assert.ok(fs.statSync(paths[0]).mode & 0o100, 'executable');
  assert.deepEqual(fs.readdirSync(dir).sort(), ['vike-relay', 'vike-trader'], 'no temp file left');
  const n = m.got.length;
  await L.ensureInstalled({ dir, tag: TAG, names: ['vike-trader', 'vike-relay'], get: m.get });
  assert.equal(m.got.length, n, 'cached');
});

test('install: a checksum mismatch on either program installs NOTHING', async () => {
  for (const bad of ['vike-trader.exe', 'vike-relay.exe']) {
    const dir = path.join(tmp(), TAG);
    const files = { 'vike-trader.exe': 'cli', 'vike-relay.exe': 'relay' };
    const m = mirror(files, { ...files, [bad]: sha(Buffer.from('what the release vouched for')) });
    await assert.rejects(
      L.ensureInstalled({ dir, tag: TAG, names: ['vike-trader.exe', 'vike-relay.exe'], get: m.get }),
      new RegExp(`refusing ${bad.replace('.', '\\.')}`),
    );
    assert.ok(!fs.existsSync(dir) || fs.readdirSync(dir).length === 0, `${bad}: nothing written`);
  }
});

test('install: a program the SHA256SUMS does not list, or a missing asset, refuses', async () => {
  const dir = path.join(tmp(), TAG);
  const unlisted = mirror({ 'vike-trader': 'cli', 'vike-relay': 'relay' }, { 'vike-trader': 'cli' });
  await assert.rejects(L.ensureInstalled({ dir, tag: TAG, names: ['vike-trader', 'vike-relay'], get: unlisted.get }), /does not list vike-relay/);
  const missing = mirror({ 'vike-trader': 'cli' }, { 'vike-trader': 'cli', 'vike-relay': 'relay' });
  await assert.rejects(L.ensureInstalled({ dir, tag: TAG, names: ['vike-trader', 'vike-relay'], get: missing.get }), /HTTP 404/);
  assert.ok(!fs.existsSync(dir));
});

test('install: a half-installed folder (the relay missing) downloads both again', async () => {
  const dir = path.join(tmp(), TAG);
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, 'vike-trader'), 'old');
  const m = mirror({ 'vike-trader': 'cli', 'vike-relay': 'relay' });
  await L.ensureInstalled({ dir, tag: TAG, names: ['vike-trader', 'vike-relay'], get: m.get });
  assert.equal(fs.readFileSync(path.join(dir, 'vike-trader'), 'utf8'), 'cli');
  assert.equal(fs.readFileSync(path.join(dir, 'vike-relay'), 'utf8'), 'relay');
});

test('the URLs are the pinned release of the public mirror', async () => {
  const m = mirror({ 'vike-trader': 'cli', 'vike-relay': 'relay' });
  await L.ensureInstalled({ dir: path.join(tmp(), TAG), tag: TAG, names: ['vike-trader', 'vike-relay'], get: m.get });
  assert.deepEqual(m.got, [
    `https://github.com/vike-io/vike-trader/releases/download/${TAG}/SHA256SUMS`,
    `https://github.com/vike-io/vike-trader/releases/download/${TAG}/vike-trader`,
    `https://github.com/vike-io/vike-trader/releases/download/${TAG}/vike-relay`,
  ]);
});

test('cache folder: per release, under LOCALAPPDATA on Windows and XDG_CACHE_HOME on Linux', () => {
  assert.equal(L.cacheDir('v1', { LOCALAPPDATA: 'C:\\L' }, 'win32'), path.join('C:\\L', 'vike-trader-cli', 'v1'));
  assert.equal(L.cacheDir('v1', { XDG_CACHE_HOME: '/c' }, 'linux'), path.join('/c', 'vike-trader-cli', 'v1'));
  assert.equal(L.cacheDir('v1', {}, 'linux'), path.join(os.homedir(), '.cache', 'vike-trader-cli', 'v1'));
});

test('package.json pins a release tag and exposes the vike-trader command', () => {
  const pkg = require('../package.json');
  assert.match(pkg.vikeTraderRelease, /^v\d+\.\d+\.\d+$/);
  assert.deepEqual(pkg.bin, { 'vike-trader': 'bin/vike-trader.js' });
  assert.equal(pkg.dependencies, undefined, 'no dependencies');
  assert.equal(pkg.scripts.postinstall, undefined, 'no install script');
  assert.equal(pkg.scripts.install, undefined, 'no install script');
});
