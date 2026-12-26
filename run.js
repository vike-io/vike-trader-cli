'use strict';
// Runs one of the downloaded programs with this process's arguments and passes its exit back.
const fs = require('fs');
const { spawnSync } = require('child_process');
const { install, fileOf } = require('./install.js');

module.exports = async function run(program) {
  const file = fileOf(program);
  if (!fs.existsSync(file)) await install();
  const res = spawnSync(file, process.argv.slice(2), { stdio: 'inherit' });
  if (res.error) {
    console.error(`@vike-io/trader-cli: could not start ${file}: ${res.error.message}`);
    process.exit(1);
  }
  if (res.signal) process.kill(process.pid, res.signal);
  process.exit(res.status ?? 1);
};
