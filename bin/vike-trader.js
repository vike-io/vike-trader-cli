#!/usr/bin/env node
'use strict';
const { spawn } = require('node:child_process');
const launcher = require('../lib/launcher.js');
const { vikeTraderRelease: tag } = require('../package.json');

async function main() {
  const names = launcher.assetsFor(process.platform, process.arch);
  if (!names) {
    console.error(launcher.unsupportedLine(process.platform, process.arch));
    process.exit(1);
  }
  let exe;
  try {
    [exe] = await launcher.ensureInstalled({
      dir: launcher.cacheDir(tag),
      tag,
      names,
      log: (line) => console.error(line),
    });
  } catch (e) {
    console.error(`vike-trader: ${e.message}. Nothing was installed.`);
    // exitCode, not exit(): exiting while fetch's sockets close trips a libuv assertion on Windows.
    process.exitCode = 1;
    return;
  }
  const child = spawn(exe, process.argv.slice(2), { stdio: 'inherit' });
  // Ctrl-C already reaches the child from the terminal; a TERM or HUP aimed at this launcher is passed on.
  process.on('SIGINT', () => {});
  for (const sig of ['SIGTERM', 'SIGHUP']) process.on(sig, () => child.kill(sig));
  child.on('error', (e) => {
    console.error(`vike-trader: could not start ${exe}: ${e.message}`);
    process.exit(1);
  });
  child.on('exit', (code, signal) => {
    if (signal) {
      process.removeAllListeners(signal);
      process.kill(process.pid, signal);
    }
    process.exit(code ?? 1);
  });
}

main();
