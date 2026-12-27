'use strict';
// The one piece of logic that decides whether a download is trusted: reading SHA256SUMS.
const assert = require('assert');
const { parseSums, assetFor } = require('./install.js');

const a = 'a'.repeat(64);
const b = 'b'.repeat(64);
const sums = parseSums(`${a}  vike-trader\n${b} *vike-relay.exe\r\nnot a line\n${'c'.repeat(63)}  short\n`);
assert.strictEqual(sums.get('vike-trader'), a);
assert.strictEqual(sums.get('vike-relay.exe'), b);
assert.strictEqual(sums.size, 2);

// Which release file each platform takes, and from which checksum list.
assert.deepStrictEqual(assetFor('linux', 'x64'), { file: 'vike-trader', sums: 'SHA256SUMS' });
assert.deepStrictEqual(assetFor('win32', 'x64'), { file: 'vike-trader.exe', sums: 'SHA256SUMS' });
assert.deepStrictEqual(assetFor('darwin', 'x64'), { file: 'vike-trader-macos-x64', sums: 'SHA256SUMS.desktop' });
assert.deepStrictEqual(assetFor('darwin', 'arm64'), assetFor('darwin', 'x64'));
assert.strictEqual(assetFor('linux', 'arm64'), null);
assert.strictEqual(assetFor('win32', 'arm64'), null);
assert.strictEqual(assetFor('freebsd', 'x64'), null);
console.log('ok');
