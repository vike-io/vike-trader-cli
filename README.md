# @vike-io/trader-cli

The Vike Trader CLI: backtests, the research cloud and trading from your terminal. The command is `vike-trader`.

```sh
npm i -g @vike-io/trader-cli
vike-trader connect https://trader.vike.io   # the Vike research cloud
vike-trader connect user@host                # or your own server
```

Windows x64 and Linux x64 only; on any other platform `vike-trader` says so and exits.

The package itself is a small launcher with no dependencies and no install script. On its first run it downloads
`vike-trader` and its tunnel client `vike-relay` (`.exe` on Windows) from the release of
[vike-io/vike-trader](https://github.com/vike-io/vike-trader/releases) pinned in `package.json`
(`vikeTraderRelease`), checks both against that release's `SHA256SUMS` (a mismatch installs nothing), and keeps
them side by side in your cache folder (`%LOCALAPPDATA%\vike-trader-cli\<release>` on Windows,
`~/.cache/vike-trader-cli/<release>` on Linux). Every later run starts them from there.

## Development

`npm test` runs the platform map, the checksum check and the refusals offline. `npm run check-release` asks the
mirror whether the pinned release lists both platforms' programs. A `v*` tag publishes to npm through
`.github/workflows/release.yml` (npm Trusted Publishing, no token).
