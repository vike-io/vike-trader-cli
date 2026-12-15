'use strict';
// ONLINE, before a publish: the pinned mirror release lists both platforms' programs in its SHA256SUMS, so no
// published version of this package points at a release a user's first run would refuse.
const L = require('../lib/launcher.js');
const { vikeTraderRelease: tag } = require('../package.json');

(async () => {
  const sums = L.parseSums((await L.download(`${L.MIRROR}/${tag}/SHA256SUMS`)).toString('utf8'));
  const want = [...L.assetsFor('linux', 'x64'), ...L.assetsFor('win32', 'x64')];
  const missing = want.filter((n) => !sums.has(n));
  if (missing.length) {
    console.error(`${tag} on the mirror does not list ${missing.join(', ')}: pin a release that carries all of ${want.join(', ')}`);
    process.exitCode = 1;
    return;
  }
  console.log(`${tag}: ${want.join(', ')} listed in SHA256SUMS`);
})().catch((e) => {
  console.error(e.message);
  process.exitCode = 1; // not exit(): see bin/vike-trader.js
});
