# BuildSquire

BuildSquire is a movable, always-on-top overlay for **Age of Empires II: Definitive Edition**. Import a build order from AoE Companion and follow it one step at a time during a match.

**Download coming soon for Apple Silicon Macs.** You can [run BuildSquire from source](#run-from-source) today.

![BuildSquire's Scout Rush overlay near the upper-right corner of a fullscreen Age of Empires II match, clear of the game controls and minimap.](docs/assets/buildsquire-fullscreen.webp)

## Quick start

1. Copy the URL of a public AoE Companion guide. The [Scout Rush guide](https://aoecompanion.com/build-guides/scout-rush) shown above is a good first test. You can also try the [Franks 19 pop scouts community guide](https://aoecompanion.com/b/zhqw0x6kjq8) or the [Drush → Archers essential guide](https://aoecompanion.com/build-guides/dark-age-rush-archers).
2. Paste the URL into BuildSquire and select **Import and open overlay**. If the import form is hidden, select **Import build** first.
3. Drag the overlay clear of the minimap and game controls. Use **Back** and **Next** to move through the build at your own pace.

BuildSquire saves imported builds on your device. Choose a build under **Saved builds** to start at step 1, even offline. If you close the overlay during a session, use **Resume at step N** to reopen it at your current step.

The packaged app was tested in **Windowed** and **Full screen** modes in the native macOS edition of the game on Apple Silicon. [Gameplay verification](SPEC.md#4-verify-the-packaged-mvp)

## Run from source

On macOS, install Node.js 22.12 or later, pnpm, Rust, and the Xcode Command Line Tools. [Tauri prerequisites for macOS](https://v2.tauri.app/start/prerequisites/#macos)

Run these commands from the repository root.

```sh
pnpm install --frozen-lockfile
pnpm tauri dev
```

## Regression tests

After installing dependencies, run these commands from the repository root.

```sh
pnpm exec playwright install webkit
pnpm test
cargo test --locked --manifest-path src-tauri/Cargo.toml
```

The browser tests use local fixtures and mocked Tauri calls. The Rust transport tests use loopback sockets. Both suites run without access to live guides.

## Project links

- [Development checklist](SPEC.md#development-checklist) and [public distribution status](SPEC.md#5-prepare-public-distribution)
- [Contributor guide](CONTRIBUTING.md) and [development commands](AGENTS.md#development-and-verification)

To preview the [project homepage](docs/index.html) locally, run the following from the repository root and then open [localhost:4173](http://localhost:4173).

```sh
python3 -m http.server 4173 --directory docs
```

## Credits

BuildSquire's original code is available under the [MIT License](LICENSE). Third-party materials retain their respective terms.

Age of Empires II: Definitive Edition © Microsoft Corporation. The gameplay imagery in the BuildSquire documentation uses assets from the game under Microsoft's Game Content Usage Rules. Microsoft does not endorse BuildSquire and is not affiliated with the project. [Microsoft Game Content Usage Rules](https://www.xbox.com/en-US/developers/rules)

Thanks to the build-order authors who share guides on AoE Companion. The Scout Rush test fixture is based on the guide of the same name. [AoE Companion credits](https://aoecompanion.com/about) · [Scout Rush guide](https://aoecompanion.com/build-guides/scout-rush)

The homepage uses the Asul typeface under the SIL Open Font License 1.1. The bundled ASD-STE100 skill includes its own MIT license. [Asul license](docs/assets/fonts/asul-OFL.txt) · [ASD-STE100 skill license](.agents/skills/asd-ste100/LICENSE)
