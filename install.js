'use strict';
// Downloads `vike-trader` from the vike-trader release of THIS package's version
// (github.com/vike-io/vike-trader, tag v<version>) into vendor/, and refuses the file if its sha256
// is not the one that release's checksum list names. Runs at `npm install` (postinstall) and again on
// first use when the install ran with --ignore-scripts.
// From v0.1.110 the research cloud's tunnel runs inside vike-trader; no release after v0.1.109 ships vike-cloud-tunnel.
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { version } = require('./package.json');

const BASE = `https://github.com/vike-io/vike-trader/releases/download/v${version}`;
const EXE = process.platform === 'win32' ? '.exe' : '';
const DIR = path.join(__dirname, 'vendor');

// The release file for this platform and the checksum list that names it. The Mac build is attached
// by the release's desktop workflow, so its line is in SHA256SUMS.desktop, not SHA256SUMS.
const ASSETS = {
  linux: { file: 'vike-trader', sums: 'SHA256SUMS' },
  win32: { file: 'vike-trader.exe', sums: 'SHA256SUMS' },
  darwin: { file: 'vike-trader-macos-x64', sums: 'SHA256SUMS.desktop' },
};

// An Intel build everywhere; an Apple Silicon Mac runs the Mac one through Rosetta 2.
function assetFor(platform, arch) {
  const asset = ASSETS[platform];
  if (!asset || !(arch === 'x64' || (platform === 'darwin' && arch === 'arm64'))) return null;
  return asset;
}

const fileOf = (program) => path.join(DIR, program + EXE);

// shortcut: global fetch ignores HTTPS_PROXY; add a proxy agent when a user behind one asks.
async function get(url) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`${url}: HTTP ${res.status}`);
  return Buffer.from(await res.arrayBuffer());
}

// `<sha256>  <name>` per line, as sha256sum writes it.
function parseSums(text) {
  const sums = new Map();
  for (const line of text.split('\n')) {
    const m = /^([0-9a-f]{64}) [ *](.+)$/.exec(line.trim());
    if (m) sums.set(m[2], m[1]);
  }
  return sums;
}

async function install() {
  const asset = assetFor(process.platform, process.arch);
  if (!asset) {
    throw new Error(`no build for ${process.platform}-${process.arch}: Linux x64, Windows x64 and macOS only`);
  }
  const sums = parseSums((await get(`${BASE}/${asset.sums}`)).toString('utf8'));
  const want = sums.get(asset.file);
  if (!want) throw new Error(`the ${asset.sums} of v${version} names no ${asset.file}`);
  const body = await get(`${BASE}/${asset.file}`);
  const have = crypto.createHash('sha256').update(body).digest('hex');
  if (have !== want) throw new Error(`${asset.file}: sha256 ${have}, ${asset.sums} says ${want}; not installed`);
  fs.mkdirSync(DIR, { recursive: true });
  const part = fileOf('vike-trader') + '.part';
  fs.writeFileSync(part, body, { mode: 0o755 });
  fs.renameSync(part, fileOf('vike-trader'));
}

module.exports = { install, fileOf, parseSums, assetFor };

if (require.main === module) {
  install().catch((e) => {
    console.error(`@vike-io/trader-cli: ${e.message}`);
    process.exit(1);
  });
}
