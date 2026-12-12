# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

BuildSquire ships as a Tauri desktop app with a web interface. The launcher and the in-match overlay run in separate desktop windows.

## Users

BuildSquire prioritizes Age of Empires II players who are learning a build order. They need to see what to do next while continuing to play.

## Product Purpose

Help players follow a build order during a match. A player should be able to glance at the current instruction, understand what to do, and return attention to the game.

## Positioning

BuildSquire turns a public AoE Companion guide into a movable, always-on-top overlay. The player imports the guide in the launcher and follows it one step at a time beside the game.

## Operating Context

- Before play, paste a supported AoE Companion guide URL into the launcher and select **Import and open overlay**, or start a saved build from the library.
- During play, place the overlay clear of the minimap and game controls. Read the current actions and use **Back** and **Next** to move through the guide.
- The packaged MVP passed practice matches in both Windowed and Full screen mode in the native macOS edition of Age of Empires II: Definitive Edition. The overlay stayed visible while the game had focus, and a single click advanced the guide in both modes. [Release checklist](SPEC.md#4-verify-the-packaged-mvp)

## Capabilities and Constraints

- The MVP imports public AoE Companion community and essential guides. The overlay shows one step at a time with its ordered actions and follow-ups, step position, villager count or range, and age when available.
- Imported builds are saved to a local library. The library lists each build with its step count, survives a restart, and starts a saved build at step 1.
- One guide and its progress live in memory. Reopening the overlay resumes the same step. Importing a replacement starts at step 1. Quitting BuildSquire clears the session.
- A failed import preserves the active guide and its progress. If the overlay fails to open after a successful import, the launcher offers **Reopen overlay** without fetching the guide again.
- Global shortcuts, additional guide sources, and exclusive fullscreen on other platforms are deferred. [MVP behavior](SPEC.md#mvp-behavior)
- macOS on Apple Silicon is the supported platform. Windows is under test through an unsigned build. Windows support depends on a non-activating overlay window that keeps game input when the player clicks **Next**. [Windows checklist](SPEC.md#7-test-an-experimental-windows-build)

## Evidence on Hand

The Scout Rush fixture provides local practice content for development. The MVP specification records the two verified import samples, the packaged import smoke test, and both macOS gameplay checks. [Scout Rush fixture](src/mocks/build.mock.ts) · [Release checklist](SPEC.md#4-verify-the-packaged-mvp)

## Product Principles

- Prioritize the current action so a player learning the build can find it quickly.
- Keep the overlay compact and quiet enough to leave game controls visible and minimize interruptions.
- Keep instructions legible over bright and dark terrain, including steps with long actions or follow-ups.
- Preserve guide progress through recoverable failures so the player can pick up where they left off.
