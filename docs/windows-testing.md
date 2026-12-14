# Windows test build

BuildSquire supports macOS on Apple Silicon. Windows is experimental. This page lists the install steps and the test checks for the Windows test build.

Windows support is not ready for promotion. The test build is a prerelease, and macOS on Apple Silicon remains the supported platform.

## Before you start

You need a Windows 10 or Windows 11 PC on x64, and Age of Empires II: Definitive Edition.

The installer is unsigned. Windows shows a SmartScreen warning. Select **More info**, then **Run anyway**.

Windows 11 includes WebView2. Windows 10 needs the [Evergreen WebView2 Runtime](https://developer.microsoft.com/microsoft-edge/webview2/). The installer installs the runtime when it is missing.

## Install

1. Open the release page for the Windows test build.
2. Download the `.exe` installer.
3. Select **More info**, then **Run anyway** in the SmartScreen prompt.
4. Open BuildSquire from the Start menu.

## Test in a match

1. Open BuildSquire and import `https://aoecompanion.com/build-guides/scout-rush`.
2. Select **Import and open overlay**.
3. Start a match against the AI in **Windowed** mode.
4. Drag the overlay clear of the minimap.
5. Click **Next** two or three times. The game must continue to receive input.
6. Close the overlay, reopen it with **Reopen overlay**, and confirm that it returns to the same step.
7. Repeat steps 3 to 5 in **Full screen** mode.

**Full screen may hide the overlay.** The game can use an exclusive fullscreen surface, and a normal window cannot draw above it. Report what you see. This is a known limit, not a test failure.

## Report the result

Open a [Windows test report](https://github.com/YuriBrunetto/buildsquire/issues/new?template=windows-test.yml). Include these items:

- The build tag, for example `v0.1.0-windows.1`.
- Your Windows version and architecture.
- The game display mode.
- Whether the overlay stayed above the game.
- What happened to game input after you clicked **Next**.
- Your display scaling and monitor count.
- The guide URL and the steps you took.

## Known limits

- The installer is unsigned and not notarized.
- There is no automatic update.
- Saved builds live in your local app data folder. Uninstall removes the app. Delete that folder to remove the saved builds.
- The overlay window keeps game focus with a non-activating window style. A report on focus loss is the most useful result you can send.
