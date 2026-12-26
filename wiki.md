# ScribeHydra wiki — current state and topic map

Source snapshot: 2026-12-26. Rules: [AGENTS.md](AGENTS.md). Code locator: [index.md](index.md). This is a routing
document, not a full wiki dump. Read only the relevant linked file or heading. Historical notes and counts are not
current measurements.

## Current state (2026-12-26)

- App version **1.2.1** (`package.json`), a documentation-only bump from 1.2.0. Latest published release **v1.2.0**:
  on-device speech on the graphics card (WebGPU with automatic CPU fallback), the Turbo model, a Speech engine setting
  and Transformers.js 4; see [release-notes/v1.2.0.md](release-notes/v1.2.0.md). The `v1.2.1` tag is not cut yet; when
  cut, its release body is [release-notes/v1.2.1.md](release-notes/v1.2.1.md). Windows files are unsigned; SmartScreen
  warns on first run.
- Release files come from the public `release.yml` workflow on a `v*` tag as a **draft**: portable exe, Inno Setup
  installer and `SHA256SUMS.txt`. A maintainer reviews and publishes the draft.
- Installer checked on Windows 11 on 2026-12-24: silent install under `%LOCALAPPDATA%\Programs\ScribeHydra`; Start Menu
  group with the app, dictation settings and uninstaller; optional desktop and startup shortcuts; entry in Apps &
  features. Silent uninstall removed the app folder, shortcuts and Apps & features entry and kept `%APPDATA%\ScribeHydra`
  (notes, settings, models). The pinned taskbar shortcut and `--tray` launch were also checked.
- Checks available: no unit-test suite. `npm run typecheck`, `npm run build`, `npm run desktop:smoke`,
  `npm run dictation:smoke`; the release workflow runs both smoke checks before it builds the installer. This docs pass
  checked the paths below against source; it did not rerun the smoke checks.
- Not verified in this pass: real microphone dictation, a real hotkey in another app, real LLM provider keys, another
  machine and code signing. The manual release checklist is in [reference/testing.md](reference/testing.md).
- Docs reorganized on 2026-12-24: root `index.md` (code locator), root `wiki.md` (this file) and topic notes under
  `reference/`; the generated `.brainhydra` memory and its agent hooks were removed. See
  [reference/history.md](reference/history.md).
- Known stale copy: the seeded welcome note in `src/lib/sample.ts` still says "Nothing here leaves your browser", which
  is wrong for desktop (speech is local there; the browser build is not the only surface).

## Architecture essentials

- One Electron executable, two surfaces: the workspace window (`#/app`) with notes, meetings and tools, and the tray
  daemon for system-wide dictation. `--tray` starts with no window.
- No backend, accounts, database or telemetry. Notes live in `localStorage`; dictation settings, model cache,
  transcripts, helper copies and logs live in `%APPDATA%\ScribeHydra`.
- Speech: on-device Whisper through `@huggingface/transformers` 4, WebGPU when a graphics card is usable with automatic
  CPU (WASM) fallback. Long audio is transcribed in 25 s windows with a 12 s overlap and merged. LLM cleanup is opt-in,
  uses the user's own key and provider, and falls back to the transcript on any failure.
- Tray daemon: low-level PowerShell keyboard hook for hold-to-talk, double-tap hands-free and passive Esc; hidden engine
  window; non-focusable pill; clipboard + `SendInput` insertion; a second hook process for command mode.
- `base: "./"` and hash routing are load-bearing for `file://`. Renderer dependencies stay out of the asar:
  `build.files` ends with `!node_modules/**/*` and the asar holds only `dist/`, `electron/` and `package.json`.
- Details: [reference/architecture.md](reference/architecture.md), [reference/speech.md](reference/speech.md),
  [reference/dictation.md](reference/dictation.md).

## Topic references (only when relevant)

| Task | Load |
| --- | --- |
| Workspace data model, notes lifecycle, tools panel, cleanup/summaries/commands, styling, UI anatomy | [reference/workspace.md](reference/workspace.md) |
| In-app dictation, local Whisper, GPU/CPU engine, model sizes and cache, chunking, benchmark | [reference/speech.md](reference/speech.md) |
| Tray daemon: config.json, hotkey state machine, command mode, history, tray menu, windows, IPC | [reference/dictation.md](reference/dictation.md) |
| Keyboard hook, insertion helpers, foreground lookup | [reference/windows-helpers.md](reference/windows-helpers.md) |
| LLM cleanup and AI edits: prompts, providers, workspace bridge | [reference/llm.md](reference/llm.md) |
| Electron shell, routing, packaging, installer, CI, dev/smoke/benchmark scripts, external endpoints | [reference/architecture.md](reference/architecture.md) |
| Verification recipes, smoke output, automation selectors, manual release checklist | [reference/testing.md](reference/testing.md) |
| Gotchas, invariants, failure modes | [reference/gotchas.md](reference/gotchas.md) |
| Dated changelog, decisions, older notes | [reference/history.md](reference/history.md) |
| User and developer docs | [docs/FEATURES.md](docs/FEATURES.md), [docs/DATA-AND-PRIVACY.md](docs/DATA-AND-PRIVACY.md), [docs/LIMITATIONS.md](docs/LIMITATIONS.md), [docs/DEVELOPMENT.md](docs/DEVELOPMENT.md) |

## Pending and open checks

- Owner/hardware checks from the current release: real microphone dictation, a real hotkey in another app, real LLM
  provider keys, the graphics-card path on another machine, and code signing (files are unsigned).
- Seed copy in `src/lib/sample.ts` ("Nothing here leaves your browser") should be corrected when the seed note is next
  touched.
- No shelved features are recorded here. Be careful not to revive old plans without the owner's request.

## History and older notes

Do not preload. The dated changelog, durable decisions and older notes are in
[reference/history.md](reference/history.md). The user-facing release bodies are in `release-notes/`; `docs/` holds the
current user and developer guides.
