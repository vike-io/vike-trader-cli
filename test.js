'use strict';
// The one piece of logic that decides whether a download is trusted: reading SHA256SUMS.
const assert = require('assert');
const { parseSums } = require('./install.js');

const a = 'a'.repeat(64);
const b = 'b'.repeat(64);
const sums = parseSums(`${a}  vike-trader\n${b} *vike-relay.exe\r\nnot a line\n${'c'.repeat(63)}  short\n`);
assert.strictEqual(sums.get('vike-trader'), a);
assert.strictEqual(sums.get('vike-relay.exe'), b);
assert.strictEqual(sums.size, 2);
console.log('ok');
