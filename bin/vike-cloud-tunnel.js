#!/usr/bin/env node
require('../run.js')('vike-cloud-tunnel').catch((e) => {
  console.error(`@vike-io/trader-cli: ${e.message}`);
  process.exit(1);
});
