# index.md — repository and data index

A map of every source file, its job, and where runtime data actually lives. Read
[`AGENTS.md`](./AGENTS.md) first for rules and commands, and [`wiki.md`](./wiki.md) for behavior and gotchas.

Last updated: **2026-12-08** · App version: **1.2.0**

## Read order for a new session

1. [`AGENTS.md`](./AGENTS.md) — product rules, commands, conventions, documentation contract.
2. `index.md` (this file) — find the file or data store you need.
3. [`wiki.md`](./wiki.md) — schemas, pipelines, Electron behavior, verification recipes.

## Repository tree

```
ScribeHydra/
├─ AGENTS.md                  agent rules + doc maintenance contract
├─ index.md                   this file (paths + data map)
├─ wiki.md                    engineering reference
├─ README.md                  user-facing overview, microphone setup, build instructions
├─ index.html                 Vite entry for landing (#/) and workspace (#/app)
├─ settings.html              system-wide dictation settings window
├─ pill.html                  floating recording pill window
├─ dictation.html             hidden dictation engine window
├─ package.json               scripts, deps, Electron entry, electron-builder config
├─ package-lock.json          npm lockfile
├─ tsconfig.json              strict TS config (src + vite.config.ts)
├─ vite.config.ts             React plugin, base "./", four HTML inputs, 127.0.0.1:5173
├─ .gitignore                 ignores node_modules/, dist/, release/, env, logs
├─ release-notes/             one markdown file per tag, used as the GitHub Release body
│  ├─ v0.2.0.md               notes for the v0.2.0 tag
│  └─ v1.0.0.md               notes for the v1.0.0 tag
├─ docs/                       (FEATURES, DATA-AND-PRIVACY, LIMITATIONS, DEVELOPMENT)
│  └─ screenshots/            README screenshots (workspace, diff, settings, landing)
├─ public/
│  ├─ scribehydra-logo.png    master logo, 1024 px, transparent (also the in-app header logo)
│  └─ favicon.png / .ico      browser tab icons
├─ installer/
│  └─ scribehydra.iss         optional Inno Setup 6 script
├─ electron/
│  ├─ main.cjs                tray, windows, IPC, config plumbing, smoke modes
│  ├─ preload.cjs             window.scribehydra + window.scribehydraDictation
│  ├─ assets/
│  │  ├─ icon.ico             app icon, seven sizes (scripts/make-icons.py)
│  │  ├─ icon.png             256px window icon for dev (same script)
│  │  └─ tray.png             tray icon, the logo at 32 px (scripts/make-icons.py)
│  └─ dictation/
│     ├─ config.cjs           config.json defaults, sanitizing, read/write
│     ├─ commands.cjs         offline rewrite commands for Command mode
│     ├─ history.cjs          last 20 transcripts (history.json)
│     ├─ per-app.cjs          foreground app → tone + LLM hint
│     ├─ powershell.cjs       spawn/parse wrapper for every .ps1 helper
│     ├─ keys.cjs             hotkey parsing + virtual-key table
│     ├─ cleanup.cjs          deterministic cleanup for inserts
│     ├─ llm.cjs              provider requests, prompt, Test Connection
│     ├─ hotkey.cjs           spawns/monitors the PowerShell keyboard hook
│     ├─ controller.cjs       hold / double-tap / Esc / auto-stop state machine
│     ├─ worker.cjs           hidden-window request/response channel
│     ├─ pill.cjs             frameless, non-focusable pill window
│     ├─ insert.cjs           clipboard + paste/type helper
│     ├─ win32-hook.ps1       WH_KEYBOARD_LL hook (C# via Add-Type)
│     ├─ win32-foreground.ps1 foreground process name + window title
│     └─ win32-insert.ps1     SendInput paste/typing/copy + UIA password detection
├─ scripts/
│  ├─ desktop-dev.mjs         Vite + Electron dev runner with PID-tree cleanup
│  ├─ desktop-smoke.mjs       workspace smoke (hidden window)
│  ├─ dictation-smoke.mjs     tray daemon smoke (fake microphone)
│  └─ make-icons.py           builds every icon from public/scribehydra-logo.png (Pillow)
└─ src/
   ├─ main.tsx                React root (workspace/landing)
   ├─ App.tsx                 route switch + StoreProvider
   ├─ styles.css              workspace + landing design system
   ├─ components/             workspace/landing UI (see table)
   ├─ hooks/                  useDictation, useRouter
   ├─ lib/                    state, speech, text engines, types, bridges
   ├─ dictation/
   │  └─ worker.ts            hidden engine: mic capture + Whisper + model cache
   ├─ pill/
   │  ├─ pill.ts              renders recording/transcribing states
   │  └─ pill.css             pill-only styles
   └─ settings/
      ├─ main.tsx             settings React root
      ├─ SettingsPanel.tsx    hotkey, model, LLM, vocabulary, insertion, startup
      └─ settings.css         settings-only styles
```

Not present: unit tests, linter config, license file, backend, database, env files, secrets. Verification is
`typecheck`, `build`, `desktop:smoke`, `dictation:smoke`, the GitHub Actions build and targeted manual checks.

## Entry points and configuration

| Path | Role | Notes |
| --- | --- | --- |
| `index.html` | Workspace/landing entry | Loads `/src/main.tsx`; fonts + meta description. |
| `settings.html` | Tray settings window | Loads `/src/settings/main.tsx`; no Google Fonts (system fallback). |
| `pill.html` | Floating pill | Static markup + `/src/pill/pill.ts`; transparent body. |
| `dictation.html` | Hidden ASR engine | Loads `/src/dictation/worker.ts`; never shown. |
| `src/main.tsx` | React bootstrap | `createRoot` + `StrictMode`; imports `styles.css`. |
| `src/App.tsx` | Route switch | `StoreProvider` around `Landing`/`AppShell` by hash. |
| `vite.config.ts` | Build/dev config | `base: "./"` required for `file://`; `build.rollupOptions.input` lists all four pages. |
| `tsconfig.json` | TypeScript | `strict`, `noUnusedLocals`, `noUnusedParameters`, `noEmit`. |
| `package.json` | Scripts + packaging | `main: electron/main.cjs`; electron-builder config under `build`. |
| `installer/scribehydra.iss` | Optional installer | Consumes `release/win-unpacked`; Start Menu/desktop/startup shortcuts. |
| `.github/workflows/build.yml` | GitHub Actions | `windows-latest` typecheck + portable build on pushes/PRs. |
| `.github/workflows/release.yml` | GitHub Actions | Public release workflow: unsigned portable exe + installer + `SHA256SUMS.txt` attached to a draft release. |

## Components (`src/components/`)

| File | Renders | Key data / behavior |
| --- | --- | --- |
| `Landing.tsx` | Marketing page | Sections `dictation`, `cleanup`, `personalize`, `notetaker`, `command`, `privacy`, `pricing`, `faq`; free-only pricing. |
| `AppShell.tsx` | Workspace frame | Toasts with an Undo action, storage-quota banner + export, settings modal, mobile drawers, top bar, Ctrl+N / Ctrl+Shift+N / Ctrl+/ shortcuts, tray capture listener. |
| `Sidebar.tsx` | Note list | All/Meetings/Pinned/Trash views, tag filters, sort (recent/created/title), search with match snippets, pinned group, BoardHydra ad at the bottom. |
| `BoardHydraAd.tsx` | House ad | Exact headline + `https://boardhydra.com`. |
| `Editor.tsx` | Note editor + dock | Owns `useDictation`; appends cleaned text, auto-titles, tracks `durationSec`; pin, tags, undo/redo buttons, trash banner with Restore/Delete forever, meeting speaker renaming, timestamp insert and templates. |
| `DictationBar.tsx` | Bottom dock | Mic, status/wave, language, sample; desktop vs browser copy. |
| `InsightsPanel.tsx` | Tools drawer | Scope badge (selection vs whole note), staged diff preview + Apply/Discard, clean up, summaries/actions/decisions, recipes, AI edit card (provider from config.json), command mode, store-backed undo/redo history, readability and note stats. |
| `SettingsModal.tsx` | Workspace settings | Language, tone, auto-clean, hold-to-dictate, dictation-shortcut recorder, shortcut list, dictionary, snippets, and Your data (usage, export/import backup, empty trash). Separate from tray settings. |
| `Brand.tsx` | Logo/wordmark | Shared by landing and workspace. |
| `Icon.tsx` | Inline SVG set | mic, stop, sparkle, shield, lock, note, meeting, menu, settings, wand, copy, download, trash, check, close, search, arrow, command, plus, pin, tag, undo, redo. |

## Windows beyond the workspace

| File | Window | Purpose |
| --- | --- | --- |
| `src/settings/SettingsPanel.tsx` | `settings.html` | Four tabs (Shortcuts, Speech, Cleanup, Output). Cards: hotkey chips + key list, quick-note chord + toggle, command mode, Whisper size/language (incl. auto-detect) + download, microphone picker, LLM provider form, dictionary/snippets, per-app matching, vocabulary, recent transcripts (Copy/Insert/Note), insertion, startup, save bar. |
| `src/settings/main.tsx` | — | React root for the panel. |
| `src/settings/settings.css` | — | Self-contained tokens and panel styles. |
| `src/pill/pill.ts`, `pill.css` | `pill.html` | Recording/transcribing/hands-free/result states, elapsed timer, Esc hint, two-note WebAudio mic-ready chime. |
| `src/dictation/worker.ts` | `dictation.html` (hidden) | `getUserMedia`, MediaRecorder, decode to 16 kHz, `transcribeBlob`, model downloads, self-test, disk cache adapter, 30 s warm-stream reuse, smoke-only `transcribe` command. |
| `src/lib/dictationBridge.ts` | — | Typed `window.scribehydraDictation` bridge and config/snapshot types. |

## Hooks (`src/hooks/`)

| File | Purpose | Data touched |
| --- | --- | --- |
| `useDictation.ts` | In-app dictation state machine | Web Speech or local Whisper; returns `listening`, `transcribing`, `status`, `mode`, `interim`, `seconds`, `supported`, `start`, `startDemo`, `stop`, `toggle`. |
| `useRouter.ts` | Hash router | `#/app` → workspace, else landing. |

## Libraries (`src/lib/`)

| File | Purpose | Important exports |
| --- | --- | --- |
| `types.ts` | Workspace schema | `Note`, `NoteKind`, `Tone`, `Settings`, `DictionaryEntry`, `Snippet`, `CleanupImpact`. |
| `shortcuts.ts` | In-app dictate chord | `parseShortcut`, `matchesShortcut`, `matchesShortcutKey`, `shortcutFromEvent`, `shortcutValue`, `formatShortcut`; a modifier is required unless the key is an F-key, Pause or ScrollLock. |
| `store.tsx` | Workspace source of truth | `StoreProvider`, `useStore`; `scribehydra.v1` + `scribehydra.history.v1`; notes/dictionary/snippets CRUD, soft delete/trash, tags, pinning, speaker names, undo/redo, backup export/import, storage-error state. `migrateNote` fills fields added after v1. |
| `sample.ts` | Seeds + demos | `seedNotes`, `DEMO_SCRIPT`, `DEMO_MEETING`, `LANDING_DEMO_TEXT`. |
| `templates.ts` | Meeting skeletons | `MEETING_TEMPLATES` (standup, 1:1, client call), `meetingTemplate`. |
| `backup.ts` | Workspace backup helpers | `downloadBackup`, `formatBytes`. |
| `cleanup.ts` | Workspace transcript cleanup | `cleanTranscript`, `describeImpact`, `countFillers`, `countWords`, `formatDuration`. |
| `summarize.ts` | Extractive intelligence | `splitSentences`, `summarize`, `extractActions`, `extractDecisions`, `titleFromText`. |
| `commands.ts` | Command mode + recipes | `runCommand`, `runRecipe`, `RECIPES`. |
| `diff.ts` | Word diff for the tools preview | `diffWords`, `diffSnippet` (context-trimmed, LCS with a size cap). |
| `readability.ts` | Deterministic note stats | `readabilityStats`: words, sentences, avg/longest sentence, reading time, speaking pace, fillers. |
| `languages.ts` | 55 languages | `LANGUAGES`, `languageLabel`. |
| `localAsr.ts` | On-device Whisper | `MODEL_SIZES`, `prepareModel`, `transcribeAudio` (25 s windows with 12 s overlap via `chunkAudio` + `mergeTranscripts`), `transcribeBlob`, `decodeToMono16k`, `useAsrDiskCache`. |
| `desktop.ts` | Environment detection + workspace bridge types | `isDesktopApp`, `isLocalEngineForced`, `useLocalSpeech`, `DesktopBridge` (`onCapture`, `llmStatus`, `llmEdit`, `openLogs`), `CapturePayload`, `LlmStatus`. |
| `dictationBridge.ts` | Tray IPC types | `DictationConfig`, `DictationSnapshot`, `PillState`, `getDictationBridge`. |
| `format.ts` | Formatting | `formatDate`, `formatTime`, `groupLabel`, `excerpt`, `readingMinutes`. |

## Tray daemon (`electron/dictation/`)

| File | Role | Notes |
| --- | --- | --- |
| `config.cjs` | Reads/writes `config.json` | `defaults`, `sanitize`, `loadConfig`, `saveConfig`, `describeProvider`, `modelsDir`, `configPath`. |
| `keys.cjs` | Hotkey ⇄ virtual key | `parseHotkey` rejects bare letters/digits; `KEY_LIST` is sent to the settings panel over IPC. |
| `controller.cjs` | Dictation state machine | `begin` (mic + selection read in parallel), `release`, `onHotkeyDown`, `onHotkeyUp`, `onCommandDown`, `onCommandUp`, `cancel`, `toggle`, `toggleCommand`, `finish`, `finishCommand`, `insertAgain`; `TAP_MAX_MS=280`, `DOUBLE_TAP_WINDOW_MS=420`. |
| `commands.cjs` | Offline command rewrites | `runDeterministicCommand` (shorter/formal/casual/bullets/summarise/upper/lower). |
| `history.cjs` | Recent transcripts | `History` (`add`, `list`, `last`, `clear`) → `history.json`, 20 items, text only. |
| `per-app.cjs` | Foreground app awareness | `foregroundApp()` → `{ process, title, category, tone, label }`, 700 ms cache. |
| `powershell.cjs` | Helper runner | `runPowerShell(script, args, timeout)`, `parseJsonLine(stdout)`. |
| `worker.cjs` | Hidden engine channel | Serialized `request()` queue, timeout, `sendCancel()`, reply/event routing. |
| `pill.cjs` | Pill window | `focusable: false`, `showInactive()`, bottom-center of the cursor's display, 1.8 s flash, `chime()` for the mic-ready cue. |
| `hotkey.cjs` | Keyboard hook supervisor | `startWatcher`, `materialize` (copies `.ps1` out of asar), restart on config change. |
| `cleanup.cjs` | Deterministic cleanup | `deterministicCleanup` (snippets, dictionary, fillers, spacing, spoken time correction, per-app tone, vocabulary protection). |
| `llm.cjs` | Provider client | `cleanText`, `rewriteSelection`, `testProvider`, `buildUserPrompt`, `appHint`, `stripFormatting`. |
| `insert.cjs` | Text insertion + selection read | `insertText` (clipboard + helper), `readSelection` (Ctrl+C copy for command mode). |
| `win32-hook.ps1` | WH_KEYBOARD_LL hook | Emits `{"type":"ready"/"down"/"up"/"escape"}` lines; swallows only the chord. |
| `win32-insert.ps1` | SendInput helper | Ctrl+V, `-Mode copy` (Ctrl+C), UIA password check, paste verification, Unicode typing fallback, `-DryRun`, `-Probe` (INPUT size check). |
| `win32-foreground.ps1` | Foreground lookup | Prints `{process,title}` for the focused window. |

## Desktop and tooling

| Path | Role |
| --- | --- |
| `electron/main.cjs` | Creates the workspace (1280×860) and settings maps windows, tray menu, single-instance lock, permission handlers, link handling, dictation IPC, workspace `SCRIBEHYDRA_SMOKE=1` and tray `SCRIBEHYDRA_SMOKE=dictation` modes. Starts the daemon unless `--tray`. |
| `electron/preload.cjs` | Exposes `window.scribehydra` (`onCapture`, `llmStatus`, `llmEdit`, `openLogs`) and the whitelisted `window.scribehydraDictation` bridge (`state`, `save`, `testProvider`, `downloadModel`, `history`/`clearHistory`/`insertHistory`/`sendToNote`, cache read/write, worker reply/emit, `onCommand`/`onConfig`/`onPill`/`onChime`/`onModelProgress`). |
| `scripts/desktop-dev.mjs` | Starts Vite on 5173, waits for HTTP, launches Electron with `VITE_DEV_SERVER_URL`; passes extra args (`--tray`); kills both process trees. |
| `scripts/desktop-smoke.mjs` | `SCRIBEHYDRA_SMOKE=1`, hidden workspace window, exits with Electron's code. |
| `scripts/dictation-smoke.mjs` | `SCRIBEHYDRA_SMOKE=dictation`, fake microphone switches, asserts tray/pill/settings (incl. command card)/hook/cache. |
| `scripts/make-icons.py` | Builds the app icon (7-size `.ico` plus a 256 px PNG), the 32 px tray icon and the favicons from the master logo `public/scribehydra-logo.png`. Needs Python and Pillow. |
| `electron/assets/tray.png` | 32×32 tray icon; regenerate with `npm run icon`. |
| `electron/assets/icon.ico` | App/exe icon (16–256). Wired through `package.json → build.win.icon`. |
| `electron/assets/icon.png` | 256px PNG used as the BrowserWindow icon in dev. |

## Data map — where the data resides

### 1. Workspace notes and settings

| | |
| --- | --- |
| **Keys** | `localStorage["scribehydra.v1"]` (notes/settings), `localStorage["scribehydra.history.v1"]` (undo/redo) |
| **Value** | `{ notes: Note[], settings: Settings }`; history `Record<noteId, { past: Snapshot[], future: Snapshot[] }>` |
| **Note fields** | `id`, `title`, `body`, `kind`, `createdAt`, `updatedAt`, `durationSec`, `tags[]`, `pinned`, `deletedAt`, `speakerNames[]` |
| **Read/write** | `src/lib/store.tsx` |
| **Desktop location** | `%APPDATA%\ScribeHydra\Local Storage` (Chromium LevelDB) |
| **Not persisted** | `activeId`, drawers, settings tab, insight results, staged previews, audio |
| **Limits** | Normal `localStorage` quota; text only. A failed write raises the workspace storage banner instead of failing silently. |

### 2. System-wide dictation config (`config.json`)

| | |
| --- | --- |
| **Path** | `%APPDATA%\ScribeHydra\config.json` |
| **Owner** | `electron/dictation/config.cjs` |
| **Written by** | Settings panel (`dictation:config:save`), tray toggles, first launch (defaults) |
| **Fields** | `enabled`, `hotkey`, `launchAtLogin`, `swallowHotkey`, `clipboardRestore`, `insertMethod`, `autoStopMinutes`, `model { size, language, inputDeviceId }`, `cleanup { enabled, provider, prompt, openai, anthropic, gemini, ollama, custom }`, `command { enabled, hotkey, useLlm }`, `quickNote { enabled, hotkey }`, `dictionary[{spoken,written}]`, `snippets[{trigger,expansion}]`, `perApp { enabled }`, `vocabulary[]` |
| **Secrets** | Provider API keys encrypted with Electron `safeStorage` (DPAPI) as `safe:<base64>`; legacy plain values still load, and a missing OS keystore falls back to plain text |
| **Rejected input** | Bare-letter hotkeys, command/quick-note hotkeys that collide with another chord (each falls back through a fixed list), unknown providers/model sizes, out-of-range auto-stop (clamped 1–30), empty vocabulary/dictionary/snippet entries |

### 3. Speech models

| | |
| --- | --- |
| **Directory** | `%APPDATA%\ScribeHydra\models\<host>\<repo path>` |
| **Owner** | `src/dictation/worker.ts` (`useAsrDiskCache`) + IPC `dictation:model-cache:read/write` in `electron/main.cjs` |
| **Repos** | `onnx-community/whisper-{tiny,base,small}[.en]`, `whisper-medium-ONNX`, `whisper-large-v3-turbo`; selected by `model.size` + whether the language starts with `en` |
| **Cache mechanism** | Transformers.js `env.useCustomCache` with a Cache-shaped adapter backed by files |
| **Hosts allowed** | `huggingface.co`, `hf.co`, `cdn-lfs.huggingface.co` |
| **Size** | CPU: ~40 MB (tiny) to ~1 GB (turbo); graphics card: ~115 MB (tiny) to ~720 MB (turbo); first use only |
| **Reset** | Delete `%APPDATA%\ScribeHydra\models` (settings re-downloads); in-app workspace dictation also caches in Chromium Cache Storage |

### 4. Windows helper scripts

| | |
| --- | --- |
| **Directory** | `%APPDATA%\ScribeHydra\win32\` |
| **Written by** | `materialize()` in `electron/dictation/hotkey.cjs` |
| **Files** | `win32-hook.ps1`, `win32-insert.ps1`, `win32-foreground.ps1` (source of truth is `electron/dictation/`) |
| **Why** | PowerShell cannot execute a script inside `app.asar` |

### 5. Clipboard and temporary files

| | |
| --- | --- |
| **Clipboard** | Transcript is written before pasting and left there unless `clipboardRestore` is on; restoration happens 700 ms later |
| **Temp file** | `%TEMP%\scribehydra-<pid>-<ms>.txt` holds the text for the helper, deleted ~2 s after the call |
| **Audio** | In-memory `Blob` only, inside the hidden engine window; never written or uploaded |

### 6. Recent dictations (`history.json`)

| | |
| --- | --- |
| **Path** | `%APPDATA%\ScribeHydra\history.json` |
| **Owner** | `electron/dictation/history.cjs` |
| **Contents** | `{ version: 1, items: [{ id, text, kind: "dictation"\|"command", app, at }] }`, newest first, 20 items, text only |
| **Written by** | Every successful insertion (`controller.finish*`) |
| **Read by** | Tray menu (`recentMenuItems`), settings panel snapshot (`history`) |
| **Reset** | Tray → Clear recent dictations, or delete the file |

### 7. Exports and build artifacts

| Path | Produced by | Contents |
| --- | --- | --- |
| `<slug>.md` | Editor download | Note as Markdown |
| `scribehydra-backup-YYYY-MM-DD.json` | Settings → Your data → Export | Whole workspace (`format`, `version`, `exportedAt`, `notes`, `settings`) |
| `dist/` | `npm run build` | Four HTML pages, hashed JS/CSS, the logo and favicons |
| `release/win-unpacked/` | electron-builder | Packaged runtime + `resources/app.asar` (dist + electron + package.json) |
| `release/ScribeHydra-1.2.0-portable.exe` | `npm run desktop:build` | Portable app |
| `release/ScribeHydra-1.2.0-setup.exe` | Inno Setup | Optional installer |
| `ScribeHydra-windows-x64` | GitHub Actions | Portable exe artifact for each push/PR |
| `release-notes/v<version>.md` | git (tracked) | Release body for that tag |

## Feature → code path

| Feature | UI | Logic | Data |
| --- | --- | --- | --- |
| Landing page | `components/Landing.tsx` | — | `lib/sample.ts` |
| Workspace routing | `App.tsx`, `AppShell.tsx` | `hooks/useRouter.ts` | URL hash |
| Notes CRUD/search | `Sidebar.tsx`, `Editor.tsx` | `lib/format.ts` | `lib/store.tsx` |
| Trash + undo/redo | `Editor.tsx`, `AppShell.tsx`, `InsightsPanel.tsx` | `lib/store.tsx` (`deleteNote`, `restoreNote`, `purgeNote`, `undoNote`, `redoNote`) | `scribehydra.v1`, `scribehydra.history.v1` |
| Tags, pinning, sort, views | `Sidebar.tsx`, `Editor.tsx` | `lib/store.tsx` (`addTag`, `togglePin`) | `Note.tags`, `Note.pinned` |
| Backup export/import | `SettingsModal.tsx`, storage banner | `lib/backup.ts`, `store.importWorkspace` | Workspace JSON file |
| Meeting templates / speaker names / timestamps | `Editor.tsx` | `lib/templates.ts`, `store.setSpeakerName` | `Note.speakerNames`, `Note.body` |
| Tray send-to-note / quick note | tray, settings panel | `main.cjs` (`sendCapture`, `registerQuickNote`), `AppShell.tsx` | `workspace:capture` IPC |
| AI edit (workspace) | `InsightsPanel.tsx` | `main.cjs` (`workspace:llm:edit`) → `llm.cjs` | `config.json` provider + key |
| In-app dictation | `DictationBar.tsx` | `useDictation` + `localAsr.ts` | In-memory audio; model cache |
| System-wide dictation | pill + tray | `hotkey.cjs` → `controller.cjs` → `worker.ts` | `config.json`, model cache |
| Hold / double-tap / Esc | `pill.html` | `controller.cjs`, `win32-hook.ps1` | Config hotkey |
| Command mode (any app) | `settings.html` | `controller.cjs` + `commands.cjs` + `llm.cjs` (`rewriteSelection`) | `command`, `dictionary` in config |
| Dictionary & snippets (tray) | `settings.html` | `cleanup.cjs` (`applyPairs`) | `config.json` |
| Per-app tone | — | `per-app.cjs`, `win32-foreground.ps1` | Foreground window |
| Recent transcripts | tray + `settings.html` | `history.cjs` | `history.json` |
| Microphone / auto language | `settings.html` | `src/dictation/worker.ts`, `localAsr.ts` | `model.inputDeviceId`, `model.language` |
| Mic-ready chime / instant start | pill | `controller.cjs` (`begin` → `pill.chime`), `src/pill/pill.ts`, `src/dictation/worker.ts` (`WARM_MS`) | — |
| Text insertion | — | `insert.cjs`, `win32-insert.ps1` | Clipboard + temp file |
| LLM cleanup | `SettingsPanel.tsx` | `llm.cjs` | `config.json` provider block |
| Tray menu/login | tray | `main.cjs` (`refreshTray`, `applyLoginItem`) | `config.json`, OS login item |
| Cleanup (workspace) | `InsightsPanel.tsx`, `Editor.tsx` | `lib/cleanup.ts` | Workspace settings |
| Summaries/commands/recipes | `InsightsPanel.tsx` | `summarize.ts`, `commands.ts` (`runCommand`, `runRecipe`), `diff.ts`, `readability.ts` | `note.body` |
| Free offer | `Landing.tsx`, settings | — | Static copy |
| BoardHydra ad | `BoardHydraAd.tsx` | — | Link |

## Useful selectors for automated checks

| Selector | Where | Meaning |
| --- | --- | --- |
| `.app` | workspace | Workspace shell mounted |
| `.editor-title` / `.editor-body` | workspace | Active note title / body |
| `.mic-btn` | workspace | In-app dictation button |
| `.note-item` | workspace | Sidebar rows |
| `.ad-card strong` | workspace | BoardHydra headline |
| `.settings` | settings | Panel mounted |
| `.chip-button` | settings | Modifier chips (dictation and command chords) |
| `.tabs` / `.tab` | settings | Tab bar and the active tab (Shortcuts, Speech, Cleanup, Output) |
| `.toggle-row` | settings | Toggles (LLM, insert, startup) |
| `.notice` | settings | Save / test results |
| `.hotkey` | settings | Current shortcut label |
| `.card-command` | settings | Command-mode card (asserted by `dictation:smoke`) |
| `.history-item` | settings | Recent-transcript rows |
| `.filter-row` / `.tag-chip` | workspace | View chips and tag filters in the sidebar |
| `.trash-bar` | workspace | Restore / Delete forever banner on a trashed note |
| `.storage-warning` | workspace | Storage-quota banner with Export backup |
| `.data-actions` | workspace settings | Export / Import / Empty trash buttons |
| `.ai-card` | workspace tools | AI edit card |
| `.pill` / `#pill-label` | pill | Pill root / status label |

## External endpoints

| Endpoint | Used for | Config |
| --- | --- | --- |
| `https://huggingface.co/onnx-community/whisper-*/…` | Model + tokenizer files | Model choice in settings |
| `https://cdn.jsdelivr.net/npm/@xenova/transformers@2.17.2/dist/` | ONNX WASM runtime | Transformers.js default |
| `https://api.openai.com/v1/chat/completions` | OpenAI cleanup | User key |
| `https://api.anthropic.com/v1/messages` | Anthropic cleanup | User key |
| `https://generativelanguage.googleapis.com/v1beta/models/<model>:generateContent` | Gemini cleanup | User key |
| `http://localhost:11434/api/chat`, `/api/tags` | Ollama cleanup + test | Local, no key |
| Any configured base URL + `/chat/completions` | OpenAI-compatible provider | User-supplied |
| `https://boardhydra.com` | House ad | `BoardHydraAd.tsx` |

No analytics, no project-owned API, no audio upload.

<!-- lore:start -->
<!-- lore:managed -->
_Generated by Lore on 15 Dec 2026 · 85 files · 24119 lines_

## Start here

- Node package `scribehydra`
- `README.md`
- `AGENTS.md`
- `package.json`
- `index.html`

## Packages

- `root` — Free desktop dictation and notetaker, with on-device Whisper transcription.

## Commands

- `npm run dev`
- `npm run build`

## Git

- Branch `chore/scribehydra-rebrand`
- `bc5de65` Add an in-app dictation shortcut · 15 Dec 2026
- `2fce5fc` Ship 1.0.0 with matching notes, installer version and audit fixes. · 6 Dec 2026
- `c469274` Use per-tag release notes in the release job · 5 Dec 2026
- `4cd623d` Ship versioned release notes and README screenshots · 5 Dec 2026
- `a099f72` Document the Windows CI workflow and harden ignores for publication. · 5 Dec 2026

## Languages

- TypeScript — 35 files
- JavaScript — 18 files
- Markdown — 14 files
- HTML — 4 files
- CSS — 3 files
- JSON — 3 files

## Layout

- `src/` — 37 files, 11373 lines
- `electron/` — 18 files, 3681 lines
- `root files` — 15 files, 8371 lines
- `docs/` — 4 files, 203 lines
- `scripts/` — 4 files, 184 lines
- `.github/` — 3 files, 172 lines
- `release-notes/` — 3 files, 73 lines
- `installer/` — 1 files, 62 lines

## Recently changed

- `README.md` — today
- `src/components/DictationBar.tsx` — 8 Dec 2026
- `src/components/Editor.tsx` — today
- `src/components/SettingsModal.tsx` — today
- `src/lib/shortcuts.ts` — 8 Dec 2026
- `src/lib/store.tsx` — today
- `src/lib/types.ts` — 8 Dec 2026
- `src/settings/SettingsPanel.tsx` — today
- `src/settings/settings.css` — 8 Dec 2026
- `src/styles.css` — today

## Sessions

- No captured sessions yet.
- 1 chat(s) ran in Freebuff Cloud and have no local transcript.

<!-- lore:end -->
