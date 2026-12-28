# Architecture, Electron shell and packaging

Snapshot notes through 2026-12-28; verify current code and dates. Read only relevant headings. See [entry wiki](../wiki.md).

## Product shape

- Free forever, no accounts, no tiers, no limits. The BoardHydra house ad is the only monetization-adjacent element.
- Desktop is the shipping target: a Windows Electron app that loads the built assets from `file://` and opens `#/app`.
- The same executable is also a system-wide dictation tool: tray icon, global hotkey, on-device transcription and
  paste-at-the-caret in any app. `--tray` runs it with no workspace window.
- The same React app runs in a browser for development. Browser dictation uses Web Speech; desktop dictation uses a
  local Whisper model that downloads on first use and is cached on the device.
- Notes, deterministic cleanup and the other workspace tools run locally; optional LLM cleanup and AI edits send text
  only to the provider the user configures. There is no backend.
- Network use is limited to Google Fonts (`index.html`), the Whisper model/tokenizer files (Hugging Face) on first use,
  the browser's speech service in the web build, the LLM provider the user configures for cleanup (off by default) and
  the BoardHydra ad link.

**Invariants**

1. Never add paywalls, trials, plan types, "Pro" copy or feature gates.
2. Keep the ad headline and link exact: **"Level up your notes with BoardHydra"** → `https://boardhydra.com`.
3. No audio upload, telemetry or remote persistence.
4. Keep `base: "./"` and hash routing; otherwise the packaged app breaks.
5. Renderer dependencies stay in `devDependencies`; `node_modules` must not enter the asar.
6. The tray daemon must never take focus: the pill is non-focusable and the engine window is hidden.
7. Only the configured hotkey chord may be swallowed. Esc is watched passively and always reaches the focused app.
8. LLM cleanup is opt-in, uses the user's key, and must degrade to deterministic cleanup on any failure.

## Runtime architecture

```
electron/main.cjs
  ├─ Tray
  │    └─ dictation/controller.cjs ── dictation/worker.cjs ── dist/dictation.html
  │           ├─ cleanup.cjs → llm.cjs → insert.cjs          (src/dictation/worker.ts
  │           └─ pill.cjs ── dist/pill.html                   → src/lib/localAsr.ts)
  ├─ dictation/hotkey.cjs ── powershell win32-hook.ps1 (WH_KEYBOARD_LL)
  ├─ BrowserWindow workspace ── dist/index.html#/app
  │    └─ src/main.tsx → src/App.tsx
  │         ├─ StoreProvider (src/lib/store.tsx)  ←→ localStorage["scribehydra.v1"]
  │         └─ route
  │              ├─ Landing (components/Landing.tsx)
  │              └─ AppShell (components/AppShell.tsx)
  │                   ├─ Sidebar → BoardHydraAd
  │                   ├─ Editor → useDictation → localAsr.ts | Web Speech
  │                   ├─ InsightsPanel → cleanup | summarize | commands | readability | diff
  │                   └─ SettingsModal → store settings
  └─ BrowserWindow settings ── dist/settings.html (src/settings)
```

`StoreProvider` wraps both routes, so settings/notes survive navigation between landing and workspace in memory (and in
storage).

## Routing (`src/hooks/useRouter.ts`)

- `routeFromHash()`: `window.location.hash.startsWith("#/app")` → `"app"`, else `"home"`.
- `navigate("app")` pushes `#/app`; `navigate("home")` pushes `#/`. `setRoute` runs immediately; `hashchange` also
  updates the route for back/forward/deep links.
- Navigation scrolls to the top.
- Landing anchor hashes (`#dictation`, `#cleanup`, `#privacy`, `#pricing`, `#faq`, …) do not match `#/app`, so they keep
  the landing page mounted and scroll to the section.
- Electron always loads `dist/index.html` with `hash: "/app"`, so the app never flashes the landing page on launch.
- Do not add `react-router` or history-based routes.

## Electron shell

### Main process (`electron/main.cjs`)

- Workspace window: 1280×860, min 940×640, `backgroundColor: "#0d0b14"`, menu removed, `show: false` until
  `ready-to-show`.
- Settings window: 860×920, min 680×600, opened from the tray or `dictation:open-settings`; loaded from
  `dist/settings.html`.
- Web prefs on every window: preload `electron/preload.cjs`, `contextIsolation: true`, `nodeIntegration: false`.
- Permissions: grants `media` and `clipboard-sanitized-write` for requests and checks. Without this, `getUserMedia`
  fails in the packaged app — including the hidden engine window.
- `harden()` applies `setWindowOpenHandler` (http(s) → `shell.openExternal`) and `will-navigate` (dev origin/`file://`
  allowed) to each window.
- Loads `${VITE_DEV_SERVER_URL}/index.html#/app` in dev, otherwise `loadFile(dist/index.html, { hash: "/app" })`.
- `--tray` / `SCRIBEHYDRA_TRAY_ONLY=1` skip the workspace window. `npm run desktop` and a normal double-click show it.
- Single-instance lock (skipped in smoke modes); a second launch focuses the workspace window.
- `window-all-closed` does not quit while the tray is alive; the tray's Exit sets `quitting` and quits.
- Owns the tray, the dictation controller, the hidden engine, the pill, the keyboard-hook supervisor, the login item
  and every dictation IPC handler. See [dictation.md](dictation.md).
- Queues `workspace:capture` payloads (tray "send to note", settings "Note", quick-note chord) until the workspace
  reports `did-finish-load`, then flushes them to the renderer.
- `registerQuickNote()` owns the single non-hook global shortcut (`config.quickNote.hotkey`) and is re-run after any
  `globalShortcut.unregisterAll()`.
- `preloadSpeechModel()` asks the hidden engine to load an already-downloaded model at start (2 s after boot) and after
  model size/engine/language changes; see [speech.md](speech.md).
- `logLine()` appends uncaught exceptions, unhandled rejections and `render-process-gone` details to
  `%APPDATA%\ScribeHydra\logs\main.log` (rotated at 512 KB to `main.log.old`); `workspace:open-logs` opens the folder.
- `SCRIBEHYDRA_SMOKE=1` keeps the workspace hidden, waits ~1.2 s after load, evaluates bridge/workspace/title/mic,
  prints `SMOKE:{...}`, and exits 0 only if `desktop`, `.app` and `.mic-btn` are present.
- `SCRIBEHYDRA_SMOKE=dictation` adds fake microphone switches, starts no workspace, runs the engine self-test, mounts
  the settings and pill pages hidden, prints the JSON and exits 0 only when tray/config/pill/settings/mic/cache pass.
- `SCRIBEHYDRA_ASR_AUDIO`, `SCRIBEHYDRA_ASR_EXPECT`, `SCRIBEHYDRA_ASR_SIZE`, `SCRIBEHYDRA_ASR_ENGINE` and
  `SCRIBEHYDRA_ASR_LANGUAGE` drive the long-audio check and the ASR benchmark through the dictation smoke mode.

### Preload (`electron/preload.cjs`)

Exposes `window.scribehydra = { desktop, platform, electron, version, onCapture, llmStatus, llmEdit, openLogs }` for
the workspace, and a whitelisted `window.scribehydraDictation` bridge (`state`, `save`, `testProvider`, `downloadModel`,
cache read/write, `sendToNote`, worker `reply`/`emit`, `onCommand`, `onConfig`, `onPill`, `onChime`,
`onModelProgress`, window actions). `llmStatus`/`llmEdit` return only a provider label and text — never a key. No Node
APIs and no raw `ipcRenderer` in any renderer.

## Packaging, installer and release

### Electron builder (`package.json → build`)

```json
{
  "appId": "dev.hydrasoftware.scribehydra",
  "productName": "ScribeHydra",
  "asar": true,
  "directories": { "output": "release" },
  "files": ["dist/**/*", "electron/**/*", "package.json", "!node_modules/**/*"],
  "win": {
    "target": ["portable"],
    "icon": "electron/assets/icon.ico",
    "artifactName": "ScribeHydra-${version}-portable.exe"
  }
}
```

- Portable artifact: `release/ScribeHydra-1.2.1-portable.exe`.
- Unpacked runtime: `release/win-unpacked/`; the asar contains only `dist/`, `electron/` and `package.json` —
  including the four HTML pages, `public/` (logo, favicons and the bundled `ort/` WASM runtime) and
  `electron/assets/tray.png` plus the `.ps1` helpers (copied out at runtime).
- App icon: `electron/assets/icon.ico` (seven sizes, 16–256), `electron/assets/icon.png` (dev window icon) and
  `electron/assets/tray.png` (32 px tray glyph), all generated from `public/scribehydra-logo.png` by
  `scripts/make-icons.py` through `npm run icon` (needs Python and Pillow). The same script regenerates
  `public/favicon.ico` and `public/favicon.png`. Never ship the default Electron icon or a hand-edited binary with no
  generator.
- No code signing: the Windows files are unsigned and Windows SmartScreen shows "protected your PC" on first run (More
  info, then Run anyway). Users can check downloads against `SHA256SUMS.txt`.
- Renderer libraries stay in `devDependencies`; otherwise the build copies `node_modules` into the package (625 MB
  unpacked in the earlier misconfiguration). The `!node_modules/**/*` glob is the backstop for the asar.
- `release/` and `dist/` are git-ignored.

### Installer (`installer/scribehydra.iss`)

- Inno Setup 6 script; optional because the portable exe needs no installer.
- Installs per-user into `{localappdata}\Programs\ScribeHydra` with `PrivilegesRequired=lowest`, so there is no
  administrator prompt (and no UAC failure for a standard account). Consumes `release\win-unpacked\*`.
- Creates the Start Menu group `ScribeHydra` with the app, `ScribeHydra dictation settings` (`ScribeHydra.exe --tray`)
  and `Uninstall ScribeHydra`; optional tasks create a desktop shortcut and a startup shortcut (`ScribeHydra.exe --tray`,
  unchecked by default).
- Writes an Apps & features (Uninstall registry) entry with `UninstallDisplayIcon`; the uninstaller
  (`unins000.exe`) removes the app folder, shortcuts and Apps & features entry. It keeps `%APPDATA%\ScribeHydra` (notes,
  dictation settings, model cache, logs) so an uninstall/reinstall does not erase user data.
- Output: `release\ScribeHydra-<version>-setup.exe`; the release workflow passes the real version with
  `/DAppVersion=<version>`.
- Verified on Windows 11 on 2026-12-24: silent install (`/VERYSILENT /SUPPRESSMSGBOXES /NORESTART`), uninstaller run
  (`/VERYSILENT /SUPPRESSMSGBOXES /NORESTART`), and silent uninstall removed the app folder, Start Menu folder, desktop
  shortcut and Apps & features entry while keeping `%APPDATA%\ScribeHydra`. Startup shortcut was unchecked.

### CI (`.github/workflows/`)

- `build.yml`: on pushes to `main`, pull requests and `workflow_dispatch` on `windows-latest` (Node 22; `engines`
  requires 22.12 or newer): `npm ci`,
  `npm run typecheck`, `npm run desktop:build`, then uploads `release/*-portable.exe` as the `ScribeHydra-windows-x64`
  artifact (14 days). It uses only the workflow `GITHUB_TOKEN`.
- `release.yml`: on a `v*` tag or manual dispatch with an existing tag. Checks that the tag equals
  `package.json` version, `npm ci`, `npm run typecheck`, `npm run desktop:build`, `npm run desktop:smoke`,
  `npm run dictation:smoke`, builds the installer with `iscc /DAppVersion=<version>` (Inno Setup 6 is preinstalled on
  GitHub's Windows runners), copies the portable exe and setup exe into `dist-release/`, writes `SHA256SUMS.txt`, uploads
  the files as an artifact, and creates a **draft** GitHub Release with `release-notes/<tag>.md` when present (else
  generated notes). It replaces an earlier draft for the same tag and refuses to touch a published release. A maintainer
  reviews and publishes the draft. Workflows use no secrets beyond `GITHUB_TOKEN`; never add provider keys to them.

## Dev, smoke and benchmark scripts

### Dev runner (`scripts/desktop-dev.mjs`)

- Starts Vite directly (`node_modules/vite/bin/vite.js --port 5173 --strictPort`) so there is a single PID to clean up.
- Waits for `http://127.0.0.1:5173` to answer, then launches Electron with `VITE_DEV_SERVER_URL`; extra args (such as
  `--tray`) are passed through.
- On exit/SIGINT it kills the recorded process trees (Windows: `taskkill /PID <pid> /T /F`, synchronous). It never
  kills by name.
- `--strictPort` means a second instance fails visibly instead of silently moving to 5174.

### Smoke runners

- `scripts/desktop-smoke.mjs`: spawns Electron with `SCRIBEHYDRA_SMOKE=1` and forwards its exit code. Loads `dist/`, so
  run `npm run build` first.
- `scripts/dictation-smoke.mjs`: spawns Electron with `SCRIBEHYDRA_SMOKE=dictation` (fake microphone switches, fake
  audio capture when `SCRIBEHYDRA_ASR_AUDIO` is set) and forwards its exit code. See [testing.md](testing.md).

### ASR benchmark (`scripts/asr-benchmark.mjs`)

`npm run bench:asr -- <audio.wav> [sizes] [engines] [expected,words]` (defaults `tiny,base,small` and `cpu,gpu`)
runs the real app headlessly with a scratch profile (`SCRIBEHYDRA_BENCH_PROFILE` or a folder in the system temp dir)
for each size/engine pair, times model load and transcription, reports the engine that actually ran and the transcript,
and prints a table. It downloads every requested model into the scratch profile; delete the folder afterwards.

## External endpoints

| Endpoint | Used for | Config |
| --- | --- | --- |
| `https://huggingface.co/onnx-community/whisper-*/…` | Model + tokenizer files | Model choice in settings |
| `https://api.openai.com/v1/chat/completions` | OpenAI cleanup | User key |
| `https://api.anthropic.com/v1/messages` | Anthropic cleanup | User key |
| `https://generativelanguage.googleapis.com/v1beta/models/<model>:generateContent` | Gemini cleanup | User key |
| `http://localhost:11434/api/chat`, `/api/tags` | Ollama cleanup + test | Local, no key |
| Any configured base URL + `/chat/completions` | OpenAI-compatible provider | User-supplied |
| `https://fonts.googleapis.com` / `fonts.gstatic.com` | Cinzel and Inter in `index.html` | None |
| `https://boardhydra.com` | House ad | `BoardHydraAd.tsx` |

The ONNX Runtime WASM files are bundled in the app (`public/ort/`), not fetched from a CDN. No analytics, no
project-owned API, no audio upload.
