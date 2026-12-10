# Contributing to BuildSquire

BuildSquire officially supports macOS on Apple Silicon. Contributions for other platforms are welcome. Support for a new platform requires testing the overlay in a match.

Follow the [README](README.md#run-from-source) to run the app. Before submitting a pull request, run the [regression tests](README.md#regression-tests) and `pnpm build`. For an overlay change, describe what you tested in a Tauri run or a packaged build.

When reporting an overlay bug, include the macOS version, the game window mode, and the steps to reproduce it. Include the BuildSquire version or commit if you can. For problems advancing a step, describe what happened when you clicked **Next** and whether the game lost focus.
