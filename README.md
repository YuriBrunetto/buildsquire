# Floaty

Floaty is a desktop overlay for following Age of Empires II build orders from AoE Companion, one step at a time.

## Homepage

Preview the [homepage](docs/index.html) with `python3 -m http.server 4173 --directory docs`, then open [localhost:4173](http://localhost:4173). The static files in `docs/` can be published with GitHub Pages. The page shows **Download coming soon** for the Apple Silicon Mac build. Track the public release checks in the [distribution checklist](SPEC.md#5-prepare-public-distribution).

## Recommended IDE Setup

- [VS Code](https://code.visualstudio.com/) + [Tauri](https://marketplace.visualstudio.com/items?itemName=tauri-apps.tauri-vscode) + [rust-analyzer](https://marketplace.visualstudio.com/items?itemName=rust-lang.rust-analyzer)

## Regression tests

From the repository root, install the locked dependencies and the Playwright WebKit browser, then run the browser and Rust suites.

```sh
pnpm install --frozen-lockfile
pnpm exec playwright install webkit
pnpm test
cargo test --locked --manifest-path src-tauri/Cargo.toml
```

The browser suite starts Vite on `127.0.0.1:1421` and exercises the launcher, overlay, and AoE Companion parser with local fixtures and mocked Tauri calls. The Rust transport tests also use loopback sockets. Both suites run without access to live guides. Follow the [release checklist](SPEC.md#4-verify-the-packaged-mvp) for real Tauri IPC, packaged macOS, and gameplay checks.
