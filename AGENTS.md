# AGENTS.md — working on ScribeHydra

This is the first file to read in a new session. Read it top to bottom, then open [`index.md`](./index.md) for the code
locator (project map, task → entry points, data locations) and [`wiki.md`](./wiki.md) for the current state and topic
map. Load only the linked `reference/` note you need, then the named code and functions. Do not preload
`reference/history.md` or scan the whole repo. Code is truth; the wiki is a dated snapshot.

Last updated: **2026-12-26** · App version: **1.2.1**

## What this project is

ScribeHydra is a free dictation and notetaker app for Windows with a BoardHydra-inspired dark violet/gold design.

- **Two surfaces, one executable.** The workspace window (`#/app`) holds notes, meetings and summaries. The tray
  daemon runs a system-wide dictation tool: global hotkey, on-device transcription, optional LLM cleanup, paste at the
  caret in any app.
- **Tray-only is supported.** `ScribeHydra.exe --tray` (and the login item) starts the daemon with no window.
- **Browser build still works:** the Vite app at `http://127.0.0.1:5173` uses the browser's Web Speech API. The tray
  features only exist inside Electron.
- **No backend:** notes live in `localStorage`; dictation settings live in `%APPDATA%\ScribeHydra\config.json`; models
  in `%APPDATA%\ScribeHydra\models`. There is no server, database, account system or analytics of our own. Network use
  is limited to Google Fonts, the one-time Whisper model/WASM download, the browser's speech service (web build only),
  and the LLM provider **the user configures**.

## Non-negotiable product rules

1. **Everything is free.** No paid tiers, limits, upgrade prompts, trials, billing, "Pro" copy or feature gates. The
   only house ad is the BoardHydra card.
2. **Keep the ad exact.** `src/components/BoardHydraAd.tsx` renders the headline **"Level up your notes with
   BoardHydra"** and links to `https://boardhydra.com`. Do not reword, relink or remove it.
3. **Local-first privacy.** Audio is transcribed on the device and never uploaded. No telemetry, tracking, remote
   logging or audio upload path. The LLM cleanup is opt-in, uses the user's own key, and must stay skippable.
4. **No new backend, auth, database or hosted service** unless the user explicitly asks for one.
5. **Desktop is the shipping target; the browser is a dev/preview surface.** Desktop detection is
   `isDesktopApp()` / `useLocalSpeech()` from `src/lib/desktop.ts`, never user-agent sniffing.
6. **The tray daemon must not steal focus.** The pill is `focusable: false` and shown with `showInactive()`; the ASR
   window is hidden. Insertion depends on the previously focused window staying focused.
7. **A note is never destroyed by one click.** Delete is a soft delete into Trash; the toast offers Undo and the Trash
   keeps Restore/Delete forever. Never turn `deleteNote` back into a filter, and never re-seed the workspace over an
   empty one.
8. **Nothing is written until Apply.** Tools-panel changes, including AI edits, stage a diff first, and undo/redo lives
   in the store (`scribehydra.history.v1`), not in component state.

## Commands

| Command | What it does |
| --- | --- |
| `npm install` | Install dependencies (Node + npm required). |
| `npm run dev` | Vite dev server at `http://127.0.0.1:5173` (strict host, port 5173). |
| `npm run typecheck` | `tsc --noEmit`. Run after every code change. |
| `npm run build` | Typecheck + production build into `dist/` (four HTML entries). |
| `npm run desktop` | Vite + Electron together with hot reload; opens the workspace + tray. |
| `npm run desktop:tray` | Same, but Electron starts with `--tray` (no window). |
| `npm run desktop:build` | Build + portable Windows executable into `release/`. |
| `npm run desktop:smoke` | Launch the built app hidden, assert preload/workspace/mic load, exit 0. Needs a build. |
| `npm run dictation:smoke` | Launch the tray daemon hidden with a fake microphone; assert tray, config, pill, settings UI, capture, model cache and hotkey hook. Needs a build. |
| `npm run icon` | Regenerate the tray icon and the multi-size app icon (`electron/assets/tray.png`, `icon.ico`, `icon.png`). |
| GitHub Actions | `.github/workflows/build.yml` typechecks and builds on Windows for pushes and PRs. `.github/workflows/release.yml` (public) builds the UNSIGNED portable exe, the installer and `SHA256SUMS.txt`, and attaches them to a draft GitHub Release. |

The installer is `installer/scribehydra.iss` (Inno Setup 6); CI compiles it with `iscc` after `npm run desktop:build`. Both Windows files are unsigned; the README tells users to choose More info, then Run anyway.

The shell is **Git Bash on Windows** for this workspace. Use POSIX commands and forward slashes.

## Architecture in one screen

```
index.html ─ src/main.tsx ─ src/App.tsx
  ├─ Landing (#/) 
  └─ AppShell (#/app)
       ├─ Sidebar + BoardHydraAd
       ├─ Editor ← useDictation ← localAsr.ts / Web Speech
       ├─ InsightsPanel ← cleanup | summarize | commands | readability | diff
       └─ SettingsModal

settings.html ─ src/settings/            tray settings panel (preload bridge)
pill.html     ─ src/pill/                floating recording pill
dictation.html─ src/dictation/worker.ts  hidden mic + local Whisper engine

electron/main.cjs
  ├─ workspace / settings windows
  ├─ Tray menu, single-instance lock, IPC
  ├─ dictation/config.cjs      config.json read/write + defaults
  ├─ dictation/hotkey.cjs      spawns win32-hook.ps1 (WH_KEYBOARD_LL) → down/up/escape
  ├─ dictation/controller.cjs  hold / double-tap / Esc / auto-stop state machine
  ├─ dictation/worker.cjs      hidden BrowserWindow request/response
  ├─ dictation/pill.cjs        frameless, non-focusable pill window
  ├─ dictation/commands.cjs    offline rewrite commands (command mode)
  ├─ dictation/history.cjs     last 20 transcripts (history.json)
  ├─ dictation/per-app.cjs     foreground app → tone/LLM hint
  ├─ dictation/powershell.cjs  spawns + parses every .ps1 helper
  ├─ dictation/cleanup.cjs     deterministic cleanup (no LLM)
  ├─ dictation/llm.cjs         provider requests + rewriteSelection + Test Connection
  └─ dictation/insert.cjs      clipboard + win32-insert.ps1 (paste/type/copy)
```

## Where the data lives (short version)

| Data | Location | Owner file |
| --- | --- | --- |
| Notes + workspace settings (incl. the in-app dictation shortcut), dictionary, snippets | `localStorage["scribehydra.v1"]` | `src/lib/store.tsx` |
| Per-note undo/redo snapshots | `localStorage["scribehydra.history.v1"]` | `src/lib/store.tsx` |
| Note/settings TypeScript schema | — | `src/lib/types.ts` |
| System-wide dictation settings + API keys (safeStorage-encrypted) | `%APPDATA%\ScribeHydra\config.json` | `electron/dictation/config.cjs` |
| Crash log | `%APPDATA%\ScribeHydra\logs\main.log` (rotated) | `electron/main.cjs` (`logLine`) |
| Recent dictation transcripts (text only) | `%APPDATA%\ScribeHydra\history.json` | `electron/dictation/history.cjs` |
| Whisper model files (tray dictation) | `%APPDATA%\ScribeHydra\models\` (custom Transformers.js cache) | `electron/dictation/worker.cjs` + `src/dictation/worker.ts`, IPC in `electron/main.cjs` |
| Whisper model files (in-app workspace dictation) | Chromium Cache Storage under `%APPDATA%\ScribeHydra` | `src/lib/localAsr.ts` (`useBrowserCache`) |
| Windows helper scripts | `%APPDATA%\ScribeHydra\win32\` (copied out of asar) | `electron/dictation/hotkey.cjs` (`materialize`) |
| Build output | `dist/` (git-ignored) | Vite |
| Packaged app | `release/` (git-ignored) | electron-builder |

Full detail, including JSON shapes and every channel, is in [`index.md`](./index.md), [`wiki.md`](./wiki.md) and the
topic notes in `reference/` (see the topic table in the wiki).

## Code conventions

- **TypeScript, React 18, Vite 5.** `strict`, `noUnusedLocals`, `noUnusedParameters` are on. No `any` unless an API
  forces it. Electron code is plain CommonJS (`electron/**/*.cjs`).
- **No router library, no state library, no UI/CSS library.** Routing is `useRouter`; workspace state is
  `StoreProvider`; the settings panel keeps draft state locally and saves over IPC.
- **Design tokens:** `--bg: #0d0b14`, `--gold: #f2c35b`, `--violet: #c69bff`, `--cyan: #5ee0ff`; Cinzel for display,
  Inter for body. The tray windows repeat the tokens in `src/settings/settings.css` and `src/pill/pill.css` because they
  load without the full app stylesheet.
- **Component files are PascalCase** in `src/components`; hooks are `use*.ts` in `src/hooks`; pure logic is in
  `src/lib` or `electron/dictation`.
- Keep copy honest: desktop speech is local; the LLM pass is opt-in; browser speech is handled by the browser.

**The tools panel stages changes.** `InsightsPanel` previews every cleanup, command and recipe as a word diff and only
writes after Apply, refuses when the note body changed since the snapshot, and keeps a twelve-step undo stack per note
(keyed by `note.id`). Do not go back to rewriting the body straight from a button.
- Comments are sparse and explain *why*, not *what*.

## Desktop rules

1. **Hash routing only.** `#/app` is the workspace; anything else is the landing page. Never add history routing.
2. **Keep `base: "./"` in `vite.config.ts`.** Absolute asset paths break the packaged app, including the three new
   pages.
3. **Renderer dependencies stay in `devDependencies`.** `package.json → build.files` must stay `dist/**/*`,
   `electron/**/*`, `package.json`, `!node_modules/**/*`. Moving React/Transformers.js to `dependencies` pushes
   `node_modules` into the asar.
4. **External links open in the system browser.** `harden()` in `electron/main.cjs` handles every window.
5. **Microphone permission is granted in the main process** (`setPermissionRequestHandler`/`setPermissionCheckHandler`
   for `media`). Removing it breaks `getUserMedia` in the packaged app — including the hidden dictation engine.
6. **PowerShell helpers must be copied out of the asar before running.** Windows cannot execute a `.ps1` inside
   `app.asar`; `hotkey.cjs → materialize()` writes them to `%APPDATA%\ScribeHydra\win32` and refreshes on change.
   Never run them from `__dirname` directly.
7. **The hotkey uses a low-level hook, not `RegisterHotKey`.** Hold-to-talk needs key-up events, which
   `RegisterHotKey`/`globalShortcut` do not report. `globalShortcut` is only a fallback (tap to start/stop) when the
   hook cannot start. Do not remove the hook without replacing hold-to-talk.
8. **Never swallow keys other than the configured hotkey.** `win32-hook.ps1` passes Esc through and consumes only the
   chord (and only while `swallowHotkey` is on). Anything else would break typing system-wide.
9. **Insertion must preserve clipboard semantics.** Default is to leave the transcript on the clipboard; restore only
   when `clipboardRestore` is on, and restore after the paste, not before. The helper's `INPUT` struct must stay 40
   bytes on x64 (it declares the mouse union member for size); a 32-byte struct makes `SendInput` fail for every app.
   `win32-insert.ps1 -Probe` reports `inputSize`.
10. **Never kill processes by name pattern.** Dev helpers use recorded PIDs with `taskkill /PID … /T /F`. Pattern kills
    can terminate the agent or unrelated processes.
11. **The app icon is ours.** `npm run icon` draws `electron/assets/icon.ico` (seven sizes, used by `build.win.icon`)
    and `icon.png` (window icon in dev). Never ship the default Electron icon or a hand-edited binary with no
    generator.
12. **Command mode reads the selection with Ctrl+C.** `insert.cjs → readSelection()` is the only caller; keep it
    limited to command mode and always restore the previous clipboard. In a terminal that keystroke can interrupt a
    running command — the settings hint says so. `begin()` starts the microphone and the copy at the same time; never
    await the selection before `worker.request("start")`, or the first words are lost.
13. **Two hook processes, one chord each.** Dictation and command mode own separate `win32-hook.ps1` children; both are
    restarted when `hotkey`, `command.hotkey` or `command.enabled` changes, and a failed command hook must never take
    dictation down.
14. **Per-app matching reads only the process name and window title** (`win32-foreground.ps1`). Never read window
    contents for context; if that ever changes it must be opt-in and local.
15. **The pill chimes when the microphone is live.** `controller.begin()` calls `pill.chime()` only after
    `worker.request("start")` resolves; the two-note cue is synthesised in `src/pill/pill.ts` (no audio file).
    Chromium's autoplay policy is relaxed in `main.cjs` for that window.
16. **The engine keeps the microphone warm for 30 s after a take** (`WARM_MS` in `src/dictation/worker.ts`) so the next
    hotkey press records instantly instead of losing its first words to `getUserMedia`. Esc closes it immediately and a
    device change opens a fresh stream.
17. **Provider keys belong to the main process.** `safeStorage` encrypts them on write (`safe:<base64>`), older plain
    values still load, and the workspace only ever receives `{ provider, label, configured, model }` over
    `workspace:llm:status`. Never send a key to a renderer or put one in the workspace's storage.
18. **The quick-note chord is the only global shortcut outside the hook.** `registerQuickNote()` must be re-run after
    every `globalShortcut.unregisterAll()` (the dictation fallback path). Tray capture payloads are queued until
    `did-finish-load`, so a note never opens empty because the window was still loading.
19. **Long audio is chunked, never truncated.** `transcribeAudio` splits anything over 25 s into 25 s windows with a
    12 s overlap (`chunkAudio` in `src/lib/localAsr.ts`) and merges them with `mergeTranscripts`. Whisper's decoder
    window is 30 s; raising `CHUNK_SECONDS` past ~29 brings the silent cutoff back. The overlap must stay longer than
    a window's lead-in, which Whisper can silently drop: a cut inside a word made a measured 3-minute take skip twelve
    seconds of speech, which the earlier 4 s overlap could not cover, so it is 12 s now. Merging compares letters,
    tolerates one misheard word in overlaps of six words or more, and otherwise keeps every word; a repeat is fixable,
    a gap is not.

## Verification before saying a change is done

- Run `npm run typecheck`; for anything that touches the bundle, run `npm run build`.
- Workspace/Electron changes: `npm run build && npm run desktop:smoke`, confirm `SMOKE:{"desktop":true,…}` and exit 0.
  The workspace smoke does not click the trash, tags, backups or the AI card; say so rather than claiming those were
  exercised.
- Tray/dictation changes: `npm run build && npm run dictation:smoke`, confirm tray, `settingsUi.mounted`,
  `settingsUi.command`, `pillUi.pill`, `pillAudio:"running"`, `worker.mic`, `worker.cache`, `worker.warm`,
  `hookReady` and exit 0.
- Long-audio chunking: synthesize about 3 minutes of known speech (Windows `System.Speech`, 16 kHz mono WAV) and run
  `SCRIBEHYDRA_ASR_AUDIO=<wav> SCRIBEHYDRA_ASR_EXPECT=<marker,words> npm run dictation:smoke`; `longAsr.missing` and
  `longAsr.repeated` must both be empty and the exit code 0, and `longAsr.text` should have as many words as the script
  (a 3-minute take is 14 windows, so it exercises thirteen seams). Words are spread through the script so a 30 s cutoff
  fails the check, and `repeated` fails it when a seam is stitched twice (keep the script free of repeated phrases).
- To test the Windows helpers directly:
  `powershell -NoProfile -ExecutionPolicy Bypass -File electron/dictation/win32-hook.ps1 -Vk 32 -Ctrl 1 -Shift 1`
  prints `{"type":"ready"}`; `win32-insert.ps1 -Mode auto -DryRun -TextFile <file>` prints JSON without typing, and
  `win32-insert.ps1 -Probe` reports the computed `INPUT` size (40 on x64).
- If you repackage: confirm the portable exe exists and the asar contains only `dist/`, `electron/`, `package.json`.
- CI: `.github/workflows/build.yml` runs `npm ci`, `npm run typecheck` and `npm run desktop:build` on
  `windows-latest` for pushes and PRs. `.github/workflows/release.yml` builds the unsigned portable exe and installer,
  writes `SHA256SUMS.txt` and creates a draft release; a maintainer reviews and publishes it. Workflows use only the
  workflow `GITHUB_TOKEN`; never add provider keys to them.
- This repo is public: never put key-file paths, board ids, personal names or other personal details in a tracked file.
- Do not run broad browser click-throughs or commit a packaged exe. There is no unit-test suite; do not pretend there
  is one.
- Report what was actually verified and what was not (real microphone, real hotkey in another app, real LLM key,
  another machine, code signing).

## Documentation contract — these files must stay current

The user requires the docs to be updated **in the same change** as the code. `index.md` is the code locator (project
map, task → entry points, data locations); `wiki.md` is the short current state and topic map; `reference/*.md` hold
the topic notes; `docs/` holds the user and developer docs. When you touch the project, apply this table:

| If you change… | Update… |
| --- | --- |
| A file/folder is added, moved, renamed or deleted | `index.md` project map / data map; `README.md` layout if top-level; `docs/DEVELOPMENT.md` layout |
| `Note`, `Settings`, `DictionaryEntry`, `Snippet` or persisted fields | this file's data table; `index.md` data map; `reference/workspace.md` schema + migration notes |
| `config.json` fields, defaults, validation or provider list | this file's data table; `index.md` data map; `reference/dictation.md` config schema |
| Model size/language/engine options, model cache location, ASR pipeline | `reference/speech.md`; `docs/FEATURES.md` speech table; `index.md` data map |
| Hotkey handling, hook protocol, pill, insertion, tray menu | this file's desktop rules; `index.md` task table; `reference/dictation.md`; `reference/windows-helpers.md` |
| LLM prompt or provider support | `reference/llm.md`; `docs/FEATURES.md` provider table |
| Routes, Vite config, Electron main/preload, packaging, installer | this file's desktop rules; `index.md`; `reference/architecture.md`; `docs/DEVELOPMENT.md` |
| `package.json` scripts, dependencies, build config | the entry files' command/build references, `reference/architecture.md`, plus `README.md` and `docs/DEVELOPMENT.md` |
| Design tokens, global styles, major UI anatomy | `reference/workspace.md` styling/UI map; `index.md` project map |
| Ad copy/link, free-only rules, privacy model | this file's product rules; `reference/architecture.md` invariants; `docs/DATA-AND-PRIVACY.md` |
| Verification scripts, smoke output, receipts | `reference/testing.md`; this file's verification section |
| Cut a release (`v*` tag) | `release-notes/v<version>.md` (the GitHub Release body); `README.md` download table; `reference/history.md` |

Also update the **"Last updated"** date at the top of `AGENTS.md`, `index.md` and `wiki.md`, and add a dated line to the
changelog in `reference/history.md` (linked from `wiki.md`). Keep links between the files working.

## Common tasks — start here

The task → exact entry points table is in [`index.md`](./index.md); the topic table in [`wiki.md`](./wiki.md) points to
the matching `reference/` note. Load only what the task needs.


## Planning board (BoardHydra)

Plans and the running log live on the owner's private BoardHydra board **ScribeHydra**. Read its "Running log" card before you start, and update it when you finish a step. The board id, the API address and where the agent key is kept are in `AGENTS.local.md`, which is not committed (this repository is public); ask the owner if it is missing. Never copy a key into this repository, a card or a chat.

