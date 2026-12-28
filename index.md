# ScribeHydra — code locator

Snapshot from 2026-12-28; verify against source. Start with [AGENTS.md](AGENTS.md), then [wiki.md](wiki.md) if needed.
Search named symbols, not whole trees. Topic notes are in `reference/`; load only the one you need (topic table in
[wiki.md](wiki.md#topic-references-only-when-relevant)).

Last updated: **2026-12-28** · App version: **1.2.1**

## Project map

| Path | Role |
| --- | --- |
| `src/main.tsx`, `src/App.tsx`, `src/styles.css` | Landing/workspace React root, route switch, design system |
| `src/components/` | Workspace and landing UI (`AppShell`, `Sidebar`, `Editor`, `InsightsPanel`, `SettingsModal`, `DictationBar`, `BoardHydraAd`, `Brand`, `Icon`, `Landing`) |
| `src/hooks/` | `useDictation` (in-app speech state machine), `useRouter` (hash route) |
| `src/lib/` | Store, types, cleanup, summaries, commands, diff, readability, local ASR, bridges, templates, backup, formatting |
| `src/settings/` | Tray dictation settings panel (`settings.html`) |
| `src/pill/` | Floating recording pill (`pill.html`) |
| `src/dictation/worker.ts` | Hidden speech engine (`dictation.html`): microphone capture, Whisper, model cache |
| `electron/main.cjs`, `electron/preload.cjs` | Electron shell: windows, tray, IPC, permissions, smoke modes, preload bridge |
| `electron/dictation/` | Tray daemon: config, keyboard hook, controller, hidden-worker channel, pill, cleanup, LLM, insertion, history, per-app matching, PowerShell helpers |
| `electron/assets/`, `public/` | App/tray icons (`scripts/make-icons.py`), favicons, master logo, bundled ONNX WASM runtime (`public/ort/`, git-ignored) |
| `scripts/` | `desktop-dev.mjs`, smoke runners, `asr-benchmark.mjs`, `make-icons.py` |
| `installer/scribehydra.iss` | Per-user Inno Setup installer with uninstaller and shortcuts |
| `docs/` | User and developer docs (`FEATURES`, `DATA-AND-PRIVACY`, `LIMITATIONS`, `DEVELOPMENT`, screenshots) |
| `reference/` | Agent topic notes: workspace, speech, dictation, Windows helpers, LLM, architecture, testing, gotchas, history |
| `release-notes/` | One note per version tag, used as the GitHub Release body |
| `LICENSE` | MIT license terms |
| `.github/workflows/` | `build.yml` (typecheck + portable build), `release.yml` (draft release: portable exe, installer, checksums) |
| `index.html`, `settings.html`, `pill.html`, `dictation.html` | Four Vite HTML entries |
| `vite.config.ts`, `tsconfig.json`, `package.json` | Build/dev config, strict TypeScript, scripts, electron-builder config |

Not present: unit tests, linter config, backend, database, env files, secrets. Released under the
[MIT License](LICENSE). Verification is `typecheck`, `build`, `desktop:smoke`, `dictation:smoke`, the GitHub Actions
builds and targeted manual checks; see [reference/testing.md](reference/testing.md).

## Task → exact entry points

| Task | Start at |
| --- | --- |
| Fix system-wide dictation | `electron/dictation/controller.cjs`, `hotkey.cjs`, `worker.cjs`, `src/dictation/worker.ts`; [reference/dictation.md](reference/dictation.md) |
| Command mode (rewrite a selection) | `controller.cjs` (`onCommandDown`, `finishCommand`), `commands.cjs`, `insert.cjs` (`readSelection`), `win32-insert.ps1 -Mode copy` |
| Dictionary / snippets in the tray | `electron/dictation/cleanup.cjs` (`applyPairs`), `config.cjs`, `src/settings/SettingsPanel.tsx` |
| Recent transcripts | `electron/dictation/history.cjs`, `recentMenuItems()` in `electron/main.cjs` |
| Per-app tone / app name in prompts | `electron/dictation/per-app.cjs`, `win32-foreground.ps1`, `llm.cjs` (`appHint`) |
| Microphone choice / auto language | `config.cjs` (`model.inputDeviceId`, `language: "auto"`), `src/dictation/worker.ts`, `src/lib/localAsr.ts` |
| Speech model, GPU/CPU engine, model download | `src/lib/localAsr.ts` (`MODEL_SIZES`, `dtypeFor`, `loadTranscriber`), `src/dictation/worker.ts`, `electron/dictation/config.cjs` (`MODEL_ENGINES`), `src/settings/SettingsPanel.tsx` (Speech tab), `scripts/asr-benchmark.mjs`; [reference/speech.md](reference/speech.md) |
| Hotkey does nothing in another app | `win32-hook.ps1`, `hotkey.cjs` (`materialize`, hook protocol), tray logs |
| Long take loses its end | `src/lib/localAsr.ts` (`chunkAudio`, `mergeTranscripts`, `CHUNK_SECONDS`) |
| First words are clipped / mic feels late | `controller.cjs` (`begin`), `src/dictation/worker.ts` (`WARM_MS`, `liveStream`), `src/pill/pill.ts` (`chime`) |
| Paste lands nowhere / wrong method | `insert.cjs`, `win32-insert.ps1`, settings `insertMethod`; [reference/windows-helpers.md](reference/windows-helpers.md) |
| Change cleanup behavior | `electron/dictation/cleanup.cjs` (system-wide) and `src/lib/cleanup.ts` (workspace); [reference/workspace.md](reference/workspace.md) |
| Add an LLM provider | `electron/dictation/llm.cjs` + settings provider fields + docs; [reference/llm.md](reference/llm.md) |
| Settings panel | `src/settings/SettingsPanel.tsx`; IPC in `electron/main.cjs` |
| Pill appearance | `src/pill/pill.ts`, `src/pill/pill.css`, `pill.cjs` |
| Tray menu / login item | `electron/main.cjs` (`refreshTray`, `applyLoginItem`) |
| Fix in-app dictation | `src/hooks/useDictation.ts`, `src/components/DictationBar.tsx`, `src/lib/localAsr.ts`, `src/lib/shortcuts.ts` (chord matching) |
| Change note storage/schema | `src/lib/types.ts`, `src/lib/store.tsx`, `src/lib/sample.ts`; [reference/workspace.md](reference/workspace.md) |
| Commands/summaries | `src/lib/commands.ts`, `src/lib/summarize.ts` |
| Trash, undo/redo, backup, tags, pinning | `src/lib/store.tsx`, `src/components/AppShell.tsx`, `SettingsModal.tsx` (`Your data`) |
| Meeting templates / speaker names / timestamps | `src/lib/templates.ts`, `src/components/Editor.tsx`, `store.tsx` (`setSpeakerName`) |
| AI edits in the workspace | `InsightsPanel.tsx` (AI edit card), `electron/main.cjs` (`workspace:llm:edit`) |
| Quick note / tray send-to-note / crash log | `electron/main.cjs` (`registerQuickNote`, `sendCapture`, `logLine`), `src/components/AppShell.tsx` |
| Tools panel (scope, preview, undo, recipes) | `src/components/InsightsPanel.tsx`, `src/lib/diff.ts`, `src/lib/readability.ts` |
| Landing page copy/sections | `src/components/Landing.tsx` |
| App/tray icon | `scripts/make-icons.py` (needs Python and Pillow), `package.json` (`build.win.icon`), then `npm run icon` |
| Change window/package behavior | `electron/main.cjs`, `electron/preload.cjs`, `package.json` (`build`), `installer/scribehydra.iss`; [reference/architecture.md](reference/architecture.md) |
| Installer, shortcuts, uninstaller | `installer/scribehydra.iss`, `.github/workflows/release.yml`, [docs/DEVELOPMENT.md](docs/DEVELOPMENT.md) |
| Change desktop workflow / checks | `scripts/desktop-dev.mjs`, `desktop-smoke.mjs`, `dictation-smoke.mjs`; [reference/testing.md](reference/testing.md) |
| Cut a release | `release-notes/v<version>.md`, `.github/workflows/release.yml` |
| Data location and privacy | [docs/DATA-AND-PRIVACY.md](docs/DATA-AND-PRIVACY.md); [reference/workspace.md](reference/workspace.md), [reference/dictation.md](reference/dictation.md) |
| Behaviour change: check the traps first | [reference/gotchas.md](reference/gotchas.md) |

Commands and non-negotiable rules are in [AGENTS.md](AGENTS.md). User and developer docs are in [docs/](docs/).

## Where the data lives

| Data | Location | Owner |
| --- | --- | --- |
| Notes, workspace settings, dictionary, snippets | `localStorage["scribehydra.v1"]` | `src/lib/store.tsx` |
| Per-note undo/redo snapshots | `localStorage["scribehydra.history.v1"]` | `src/lib/store.tsx` |
| System-wide dictation settings and encrypted API keys | `%APPDATA%\ScribeHydra\config.json` | `electron/dictation/config.cjs` |
| Recent dictation transcripts (text only) | `%APPDATA%\ScribeHydra\history.json` | `electron/dictation/history.cjs` |
| Whisper models (tray daemon) | `%APPDATA%\ScribeHydra\models\` | `electron/dictation/worker.cjs` + `src/dictation/worker.ts` |
| Whisper models (in-app workspace dictation) | Chromium Cache Storage under `%APPDATA%\ScribeHydra` | `src/lib/localAsr.ts` |
| Windows helper scripts (copied out of the asar) | `%APPDATA%\ScribeHydra\win32\` | `electron/dictation/hotkey.cjs` (`materialize`) |
| Crash log | `%APPDATA%\ScribeHydra\logs\main.log` (rotated) | `electron/main.cjs` (`logLine`) |
| Build output / packaged app | `dist/`, `release/` (git-ignored) | Vite / electron-builder |

JSON shapes, config fields and migrations are in [reference/workspace.md](reference/workspace.md) and
[reference/dictation.md](reference/dictation.md).
