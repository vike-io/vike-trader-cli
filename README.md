# @vike-io/trader-cli

The Vike Trader CLI: backtests, your own server and trading from your terminal.

```sh
npm install -g @vike-io/trader-cli
vike-trader --help
```

It installs two commands:

- `vike-trader`: the CLI.
- `vike-relay`: its tunnel client.

At install time, the package downloads both programs from the [vike-trader release](https://github.com/vike-io/vike-trader/releases) with the package's own version number (package 0.1.107 → release v0.1.107). It installs a file only if its SHA-256 matches that release's `SHA256SUMS`. If you installed with `--ignore-scripts`, the download happens the first time you run a command.

Platforms:

- **Linux x64.** Node 18 or newer.
- **Windows x64.** Comes with the next release: the Windows programs of v0.1.107 do not start.

Connect to your own server: `vike-trader backend connect <host> --server-project <folder>`.

See https://vike.io.
