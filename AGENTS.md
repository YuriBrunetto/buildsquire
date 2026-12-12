# Working on BuildSquire

BuildSquire is a Tauri desktop companion for following Age of Empires II build orders in an overlay. [SPEC.md](SPEC.md) defines the MVP and tracks its development checklist.

## Required ASD-STE100 review

1. Read the [asd-ste100 skill](https://github.com/danyuchn/asd-ste100-skill) at the start of each chat that uses this repository. Keep a local copy in `~/.agents/skills/asd-ste100` when the skill is not available. Apply it throughout the chat, including when the user does not name the skill.
2. Review every incoming prompt with the skill before you act. Use the review to clarify the request internally. Preserve its intent, requirements, limits, and degree of certainty.
3. Review every prompt you write and every response before you send it. This includes prompts for subagents, progress updates, and final answers. Use the mode that the skill specifies for each type of text.

Apply the ASD-STE100 rules to English prose. Use the same clarity principles in other languages and keep the requested language and format. Preserve code, commands, paths, identifiers, and text that must retain its exact wording. Apply the skill's scope limits when the text depends on voice or nuance.

## Work from the checklist

1. Read the relevant scope and acceptance criteria in [SPEC.md](SPEC.md#development-checklist). For roadmap work, start with the first open task whose dependencies are met. Follow the user's priority when they name a task.
2. Implement the task through the launcher, overlay, or Tauri entry point it affects. Reuse the existing window lifecycle and build model where they fit. Update the spec when an agreed product decision changes.
3. Run the task's verification. Check off each task after its acceptance criteria pass, and record the result with the change. Leave a failed or unavailable manual check open with a short note about what remains.

## Repository map

- [React entry point](src/main.tsx#L7) selects the launcher or the `/overlay` view. [Launcher](src/App.tsx#L4) and [overlay](src/pages/overlay/index.tsx#L5) own their respective UI.
- [Build types](src/domain/build.types.ts#L1) define the shared model. [Scout Rush fixture](src/mocks/build.mock.ts#L3) supports reproducible development and verification.
- [Tauri entry point](src-tauri/src/lib.rs#L62) owns native commands and window lifecycle. Check the window's capability when changing a native call. [Main capability](src-tauri/capabilities/default.json#L3) · [Overlay capability](src-tauri/capabilities/overlay.json#L3)
- [Shared stylesheet](src/styles.css#L1) loads Tailwind theme and utilities and layers the existing application CSS. Follow that setup for both windows.
- Keep task-specific plans outside the repository. Keep roadmap priorities and completion status in [SPEC.md](SPEC.md#development-checklist).

## Development and verification

Run these commands from the repository root. Use `pnpm install --frozen-lockfile` to install the frontend dependencies for a fresh checkout. [Package scripts](package.json#L6) · [Tauri build configuration](src-tauri/tauri.conf.json#L6)

| Command | Use |
| --- | --- |
| `pnpm dev` | Preview web UI changes in Vite. |
| `pnpm build` | Type-check and build the frontend. |
| `cargo check --locked --manifest-path src-tauri/Cargo.toml` | Check Rust, native configuration, and IPC registration changes. |
| `pnpm tauri dev` | Exercise the native launcher, overlay, and IPC during development. |
| `pnpm tauri build` | Produce the app for packaged smoke tests. |

Use deterministic fixtures for parsing and navigation regressions. Exercise native behavior through Tauri. For gameplay checks, record the OS, game window mode, app build, and outcome. [Release checklist](SPEC.md#4-verify-the-packaged-mvp)

## Agent skills

### Issue tracker

Issues live in the repo's GitHub Issues at YuriBrunetto/buildsquire. See `docs/agents/issue-tracker.md`.

### Triage labels

Default triage vocabulary: `needs-triage`, `needs-info`, `ready-for-agent`, `ready-for-human`, `wontfix`. See `docs/agents/triage-labels.md`.

### Domain docs

Single-context: one `GLOSSARY.md` and `docs/adr/` at the repo root. See `docs/agents/domain.md`.
