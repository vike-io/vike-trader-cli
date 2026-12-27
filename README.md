# @vike-io/trader-cli

The Vike Trader CLI: backtests, your own server and trading from your terminal.

```sh
npm install -g @vike-io/trader-cli
vike-trader --help
```

It installs one command, `vike-trader`. The research cloud's tunnel runs inside it; there is no second program.

At install time, the package downloads `vike-trader` from the [vike-trader release](https://github.com/vike-io/vike-trader/releases) with the package's own version number (package 0.1.110 → release v0.1.110). It installs the file only if its SHA-256 matches that release's checksum list (`SHA256SUMS`; on a Mac, `SHA256SUMS.desktop`). If you installed with `--ignore-scripts`, the download happens the first time you run a command.

Platforms:

- **Linux x64.** Node 18 or newer.
- **Windows x64.** Node 18 or newer.
- **macOS.** Node 18 or newer. The Mac build is for Intel; an Apple Silicon Mac runs it through Rosetta 2.

Connect to your own server: `vike-trader backend connect <host> --server-project <folder>`.

See https://vike.io.
