'use strict';
// Downloads `vike-trader` and `vike-cloud-tunnel` from the vike-trader release of THIS package's version
// (github.com/vike-io/vike-trader, tag v<version>) into vendor/, and refuses any file whose sha256
// is not the one that release's SHA256SUMS names. Runs at `npm install` (postinstall) and again on
// first use when the install ran with --ignore-scripts.
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { version } = require('./package.json');

const BASE = `https://github.com/vike-io/vike-trader/releases/download/v${version}`;
const EXE = process.platform === 'win32' ? '.exe' : '';
const DIR = path.join(__dirname, 'vendor');
// vike-trader starts the tunnel from its own folder, by this name (vike_client::attach::cloud_tunnel).
const PROGRAMS = ['vike-trader', 'vike-cloud-tunnel'];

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
  if (!['linux', 'win32'].includes(process.platform) || process.arch !== 'x64') {
    throw new Error(`no build for ${process.platform}-${process.arch}: Linux x64 and Windows x64 only`);
  }
  const sums = parseSums((await get(`${BASE}/SHA256SUMS`)).toString('utf8'));
  fs.mkdirSync(DIR, { recursive: true });
  for (const program of PROGRAMS) {
    const name = program + EXE;
    const want = sums.get(name);
    if (!want) throw new Error(`the SHA256SUMS of v${version} names no ${name}`);
    const body = await get(`${BASE}/${name}`);
    const have = crypto.createHash('sha256').update(body).digest('hex');
    if (have !== want) throw new Error(`${name}: sha256 ${have}, SHA256SUMS says ${want}; not installed`);
    const part = fileOf(program) + '.part';
    fs.writeFileSync(part, body, { mode: 0o755 });
    fs.renameSync(part, fileOf(program));
  }
}

module.exports = { install, fileOf, parseSums };

if (require.main === module) {
  install().catch((e) => {
    console.error(`@vike-io/trader-cli: ${e.message}`);
    process.exit(1);
  });
}
