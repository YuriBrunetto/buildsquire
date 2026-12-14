# BuildSquire

BuildSquire is a movable, always-on-top overlay for **Age of Empires II: Definitive Edition**. Import a build order from AoE Companion and follow it one step at a time during a match.

**[Download BuildSquire for Apple Silicon Macs](https://github.com/YuriBrunetto/buildsquire/releases/latest).** BuildSquire uses an ad-hoc signature and is not notarized. If macOS blocks the first launch, open **System Settings → Privacy & Security** and select **Open Anyway**. Windows is experimental: [download the Windows x64 test build](https://github.com/YuriBrunetto/buildsquire/releases/download/v0.1.0-windows.1/BuildSquire_0.1.0_x64-setup.exe). You can also [run BuildSquire from source](#run-from-source).

![BuildSquire's Scout Rush overlay near the upper-right corner of a fullscreen Age of Empires II match, clear of the game controls and minimap.](docs/assets/buildsquire-fullscreen.webp)

## Install on macOS

1. Download the DMG from the [latest release](https://github.com/YuriBrunetto/buildsquire/releases/latest).
2. Open the DMG and drag **BuildSquire** to **Applications**.
3. Open BuildSquire. If macOS blocks the first launch, open **System Settings → Privacy & Security** and select **Open Anyway**.
4. Check the SHA-256 on the release page if you want to verify the download.

macOS support is limited to Apple Silicon Macs. The app is not notarized because the project does not have an Apple Developer Program membership.

## Windows (experimental)

Windows is under test and not supported. The current test build is [v0.1.0-windows.1](https://github.com/YuriBrunetto/buildsquire/releases/tag/v0.1.0-windows.1): [download BuildSquire_0.1.0_x64-setup.exe](https://github.com/YuriBrunetto/buildsquire/releases/download/v0.1.0-windows.1/BuildSquire_0.1.0_x64-setup.exe).

- Use Windows 10 or 11 on x64. Windows 11 includes WebView2. The installer installs the [WebView2 Runtime](https://developer.microsoft.com/microsoft-edge/webview2/) when it is missing.
- The installer is unsigned. If Windows shows a SmartScreen warning, select **More info**, then **Run anyway**.
- Full screen mode may hide the overlay. Test Windowed mode first.

Follow the [Windows test steps](docs/windows-testing.md) and send a [Windows test report](https://github.com/YuriBrunetto/buildsquire/issues/new?template=windows-test.yml).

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
cargo test --locked --manifest-path src-tauri/Cargo.toml -- --test-threads=1
```

The browser tests use local fixtures and mocked Tauri calls. The Rust transport tests use loopback sockets. Run the Rust tests serially so the socket tests do not compete. Both suites run without access to live guides.

## Project links

- [Project homepage](https://yuribrunetto.github.io/buildsquire/)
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

The homepage uses the Asul typeface under the SIL Open Font License 1.1. [Asul license](docs/assets/fonts/asul-OFL.txt)
