# History, decisions and older notes

Snapshot notes through 2026-12-28; verify current code and dates. See [entry wiki](../wiki.md). Do not preload; search
this file when you need prior evidence or an older decision.

## Decisions and notes

- **15 Dec 2026** — Releases are an unsigned installer plus portable exe built by the release workflow on a `v*` tag
  into a draft; verify `SHA256SUMS.txt` before publishing.
- **15 Dec 2026** — Speech runs on-device with Whisper through `@huggingface/transformers` 4: WebGPU on a graphics card
  with automatic CPU fallback; Settings has a Speech engine choice; the default model size stays `tiny`.
- **15 Dec 2026** — Rebranded to ScribeHydra (Dec 2026): clean break, no migration or legacy support; nothing may
  reference the previous name. Repo slug `scribe-hydra`; logo `public/scribehydra-logo.png`; icons built by
  `scripts/make-icons.py`; version 1.1.0 was the first release under the new name. The in-app dictation shortcut was
  committed first as its own commit.

## Changelog

- **2026-12-28 (v1.2.1 released)** — PR #6 merged into `main`; tag `v1.2.1` pushed and the GitHub Release published
  with the unsigned portable exe, installer and `SHA256SUMS.txt`. `release-notes/v1.2.1.md` is the release body.

- **2026-12-28 (post-1.2.1 fixes)** — Bug-report form placeholder updated to 1.2.1. `package.json` declares
  `engines.node >= 22.12.0` (required by Electron's build tooling) and the developer docs state it. Landing page promo
  copy now matches the app: the hero CTA says "See what’s included" (there are no plans), the shortcut stat shows the
  system-wide `Ctrl+Shift+Space` and dictation into other apps, the dictation card mentions the tray and the in-app
  `Ctrl+Space` chord, the FAQ states there is no phone app, and the personalization title no longer says the app
  learns. The README landing screenshot was retaken. No app behavior or data changed.

- **2026-12-28 (1.2.1, pre-release fixes)** — Corrected privacy and deletion copy in the seeded welcome note, landing
  page and Settings: speech stays local, optional LLM cleanup and AI edits use only the provider the user configures,
  delete moves a note to Trash, and the Whisper model downloads on first use. Added the MIT license, expanded
  `.gitignore` for local agent/tool files and `dist-release/`, removed the private planning-board notes from public
  docs, and updated `release-notes/v1.2.1.md` to match. No data migration.

- **2026-12-26 (1.2.1, docs housekeeping)** — Version bumped to 1.2.1 for the documentation restructure (root
  `index.md` and `wiki.md`, topic notes in `reference/`, `.brainhydra` memory and hooks removed); no code or app
  behavior changed. `release-notes/v1.2.1.md` is the future tag body.

- **2026-12-24 (docs housekeeping)** — Restored root `index.md` (code locator: project map, task → entry points, data
  locations) and root `wiki.md` (current state and topic map), and split the detailed engineering notes into
  `reference/` (workspace, speech, dictation, windows helpers, LLM, architecture, testing, gotchas, this history).
  Removed the generated `.brainhydra` memory and its agent hooks/config (`.mcp.json`, `.agents/mcp.json`,
  `.claude/settings.local.json`) and the BrainHydra blocks in `AGENTS.md` and `.gitignore`; added `CLAUDE.md`. Content
  was checked against source; stale notes (GPU engine, bundled WASM runtime, history depth, empty-workspace seeding,
  storage banner) were corrected. No code or app behavior changed.

- **2026-12-15 (1.2.0, GPU speech)** — Whisper can run on the graphics card through WebGPU with automatic CPU
  fallback and a new Speech engine setting (Automatic, Graphics card, CPU only). Added the `turbo` model
  (large-v3-turbo), background preload of an already-downloaded model at start and on model-setting changes, and
  updated to Transformers.js 4 with the ONNX WASM runtime bundled under `public/ort/` instead of fetched from a CDN.
  Medium and Turbo are multilingual only; `scripts/asr-benchmark.mjs` (`npm run bench:asr`) times every model and
  engine. `release-notes/v1.2.0.md` is the tag body.

- **2026-12-15 (1.1.0, ScribeHydra rebrand)** — The app was renamed from its earlier working name to ScribeHydra, a
  Hydra Software product: ids, data folder (`%APPDATA%\ScribeHydra`), storage keys (`scribehydra.v1`,
  `scribehydra.history.v1`), env names (`SCRIBEHYDRA_*`), appId `dev.hydrasoftware.scribehydra` and artifact names. No
  legacy support or migration, because nobody had downloaded the earlier build. Releases are unsigned Windows files
  built by a public workflow into a draft release with checksums. The user-facing README was shortened and the
  technical detail moved to `docs/`.

- **2026-12-08 (settings tabs)** — The tray dictation panel is split into four tabs — Shortcuts, Speech, Cleanup and
  Output — instead of twelve cards in one long scroll. Only the active tab's cards are mounted, the tab bar is sticky
  and the save bar stays pinned. The cards themselves are unchanged; `src/settings/SettingsPanel.tsx` groups them and
  `.tabs` / `.tab-panel` join `settings.css`.
- **2026-12-08 (dictation shortcut)** — The in-app dictate chord is now a setting. `Settings` gains
  `dictationShortcut` (default `Ctrl+Space`), recorded by pressing the keys in Settings → General, matched by
  `src/lib/shortcuts.ts`, and shown in the dock, the editor placeholder and the shortcut list.
- **2026-12-06 (1.0.0)** — Version 1.0.0, the first stable release. No feature or schema changes: `config.json` stays
  at version 2, notes stay at `scribehydra.v1`/`scribehydra.history.v1`, and the artifact is
  `release/ScribeHydra-1.0.0-portable.exe`. The release audit found no tracked secrets, no production dependency
  advisories (`npm audit --omit=dev`: 0) and no renderer injection paths; the 19 `npm audit` advisories are all in the
  build toolchain (`tar` via electron-builder, `vite`, `@xenova/transformers` transitives), which never ships in the
  asar, and had no non-breaking fix at the time. `release-notes/v1.0.0.md` is the tag body, and the optional Inno
  Setup script now matches the app version.
- **2026-12-06 (release notes and screenshots)** — The v0.2.0 body moved from GitHub's auto-generated "Full
  Changelog" link into `release-notes/v0.2.0.md`, and the tag-gated release job now checks out the repo and passes
  `release-notes/${GITHUB_REF_NAME}.md` to `gh release create --notes-file` when it exists, falling back to
  `--generate-notes` for a tag without a notes file. `README.md` gained screenshots in `docs/screenshots/` captured
  from the packaged app over the DevTools protocol: the workspace with the tools panel, a staged Tidy-draft diff, the
  settings modal and the landing page.
- **2026-12-05 (public repo + CI)** — Published the repository at `MadeBySaints/scribe-hydra` after a credential audit
  of the tracked tree: no key-like strings, `.env`/key files, encrypted `safe:` values, or private registry URLs;
  lockfile hosts are public npm/GitHub/funding domains, and the icon binaries carry no paths or secrets. Removed the
  local Windows paths from the generated memory section, widened `.gitignore` for signing material and copied
  `config.json`/`history.json`, and added `.github/workflows/build.yml` to typecheck and build the portable exe on
  Windows, uploading the artifact and attaching it to `v*` tag releases.
- **2026-12-05 (0.2.0)** — Version 0.2.0. Dictation insertion was confirmed working in Freebuff and other Chromium
  fields after the `INPUT` sizing fix; a failed insert now logs its mode, Windows error and raw helper output under the
  `insert` scope in `main.log`. The build is `release/ScribeHydra-0.2.0-portable.exe`, and the installed per-user copy
  plus Start Menu and desktop shortcuts point at it.
- **2026-12-05 (paste refused fixed)** — `win32-insert.ps1` declared only the keyboard arm of the `INPUT` union, so
  `Marshal.SizeOf` reported 32 bytes on x64 while Windows requires 40; every `SendInput` call was rejected with error
  87 and dictation reported "The paste was refused" in every app, Freebuff included. The struct now includes the mouse
  arm for correct sizing, failures carry the Windows error and are logged under the `insert` scope, and `-Probe`
  reports the size. Paste verification also rechecks once before the typing fallback so Chromium/React fields are not
  typed twice.
- **2026-12-05 (current Gemini default)** — New configs default `cleanup.gemini.model` to `gemini-flash-lite-latest`
  instead of `gemini-2.0-flash`, which Google has retired (it now answers HTTP 404). The sanitizer fallback and the
  settings model placeholder use the same value. Existing configs keep whatever model they already store.
- **2026-12-05 (never lose a note)** — Notes now soft-delete into a Trash with Restore/Delete forever, an Undo action on
  the toast, and `Empty trash` in Settings → Your data. Undo/redo moved from the tools panel's component state into the
  store (`scribehydra.history.v1`, 12 snapshots per note) so it survives a reload and supports redo. A failed
  `localStorage` write now raises a workspace banner with an export button instead of failing silently, and Settings →
  Your data exports the whole workspace to JSON and merges an import back by note id. The loader no longer re-seeds over
  a deliberately emptied workspace, and old notes are migrated through `migrateNote()`.
- **2026-12-05 (organise and capture)** — Tags, pinning, sort (recent/created/title), All/Meetings/Pinned/Trash views
  and match-aware search snippets in the sidebar; tag chips in the editor. Meeting notes gained speaker renaming (which
  rewrites existing `Name:` lines), a timestamp button, and three templates (`src/lib/templates.ts`). The tray can send
  the last dictation to a note, and a quick-note chord (`Ctrl+Alt+N`, configurable in the tray panel) opens a fresh
  note from anywhere. The workspace gained Ctrl+N / Ctrl+Shift+N / Ctrl+/ shortcuts, listed in Settings → Dictation.
- **2026-12-05 (keys and AI edits)** — Provider API keys are encrypted with Electron `safeStorage` (DPAPI) as
  `safe:<base64>`; older plain-text keys still load. The tools panel can now send the selection or whole note to the
  configured provider for a free-form AI edit or AI clean-up, previewed as a diff and only written on Apply. The key
  stays in the main process; the renderer only sees a provider label. The Inno Setup script installs per-user
  (`{localappdata}\Programs`, `PrivilegesRequired=lowest`) and uncaught errors, rejections and renderer crashes go to
  `%APPDATA%\ScribeHydra\logs\main.log`, reachable from the tray's Open logs.
- **2026-11-29 (tools panel)** — The workspace tools drawer now says whether an action targets the selection or the whole
  note, stages every cleanup, command and recipe as a word diff with Apply/Discard instead of rewriting in place, keeps
  an undo stack per note, adds Meeting minutes and Tidy draft recipes (`runRecipe`), and reports reading
  time, speaking pace, sentence length and fillers (`readability.ts`). Staged edits reset per note and Apply refuses a
  snapshot whose body changed underneath it.
- **2026-11-29 (3-minute smoke, 12 s overlap)** — The long-audio smoke was run on a 176 s synthesised take for the first
  time, and it failed: one window began inside a word and Whisper skipped twelve seconds of speech, which the 4 s
  overlap could not recover, so "silver" went missing. The overlap is now 12 s (14 windows for that take). The same take
  then passed with `missing: []`, `repeated: []`, 489 words in and 489 out, in 33 s of transcription.
- **2026-11-29 (seam checks)** — The long-audio smoke now fails when a four-word phrase repeats within 24 words, which
  is what an undeduped seam looks like, and merging tolerates one misheard word in overlaps of six words or more
  instead of repeating the whole phrase.
- **2026-11-29 (chunking cleanup)** — Reviewed the first cut of long-audio chunking. `chunkAudio` dropped an
  unreachable short-tail guard, `transcribeAudio` now has one transcribe call site instead of two, and the smoke fails
  on any harness error. The merge compares the overlap as letters and digits instead of whole words, because Whisper wrote
  "cut off" in one window and "cutoff" in the next, which defeated word alignment and duplicated eighteen words.
  The overlap went from 2 s to 4 s after an 81 s take lost a phrase at the final seam: transcribing the last window's
  audio on its own showed Whisper discarding four seconds of lead-in, so the overlap is now longer than that loss.
- **2026-11-29 (long takes)** — Whisper's 30-second decoder window used to end a hands-free take at the first half
  minute, silently. Audio is now transcribed in overlapping 25-second windows and stitched by `mergeTranscripts`, which
  removes the words both windows heard. Verified end to end with a 90-second synthesised take whose marker words all
  survive, through a smoke-only `transcribe` worker command.
- **2026-11-29 (latency and cues)** — Command mode now opens the microphone while it copies the selection instead of
  before it, and `readSelection()` polls the clipboard while the copy helper is still running, so command takes no
  longer lose their first words. The engine keeps the stream warm for 30 s between takes so hotkey dictation records
  immediately, and the pill plays a short WebAudio chime once capture is live. Removed dead exports
  (`commands.cjs` internals, `modelOverrideFor`) and merged the duplicated release handlers in `controller.cjs`.
- **2026-11-29 (Wispr Flow parity)** — Added system-wide Command mode (second hotkey, selection copy, offline rewrite
  commands, optional LLM instruction), dictionary and snippet expansion in the tray daemon, per-app tone matching from
  the foreground window, a local 20-item transcript history with tray copy/re-insert, a microphone picker, automatic
  language detection, `config.json` v2 (merged over v1), the matching settings cards, IPC channels, PowerShell helpers
  and smoke assertions.
- **2026-11-29 (branding)** — Removed the footer support/mailto column from the landing page (three-column footer).
  Added a drawn app icon (`electron/assets/icon.ico`, 7 sizes, plus `icon.png`) via `scripts/make-app-icon.mjs`,
  wired it to `build.win.icon` and the BrowserWindow options, and documented `npm run icon`.
- **2026-11-29 (system-wide dictation)** — Added the tray daemon: `WH_KEYBOARD_LL` hotkey with hold-to-talk and
  double-tap hands-free, passive Esc cancel, 5-minute auto-stop, hidden Whisper engine window, frameless pill,
  `config.json` settings panel with model download and pluggable LLM cleanup (OpenAI/Anthropic/Gemini/Ollama/OpenAI-
  compatible), clipboard + SendInput insertion with password-field typing fallback, tray menu with login item, optional
  Inno Setup script, `desktop:tray` and `dictation:smoke` scripts, and a file-backed model cache in
  `%APPDATA%\ScribeHydra\models`.
- **2026-11-29** — Created `AGENTS.md`, `index.md`, `wiki.md` and linked them from `README.md`. Documents the 0.1.0
  desktop app: Electron shell, hash routing, local Whisper dictation, portable packaging, storage schema and known
  limitations.
- **2026-11-29 (0.1.0)** — Standalone Windows app: Electron main/preload, on-device Whisper transcription, desktop-aware
  copy, relative asset base, portable build at `release/ScribeHydra-0.1.0-portable.exe`.
