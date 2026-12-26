# System-wide dictation (tray daemon)

Snapshot notes through 2026-12-24; verify current code and dates. Read only relevant headings. See [entry wiki](../wiki.md).

## Process model

```
ScribeHydra.exe [--tray]
  └─ electron/main.cjs
       ├─ Tray (icon, menu, tooltip)
       ├─ workspace window  (dist/index.html#/app)      optional
       ├─ settings window   (dist/settings.html)        on demand
       ├─ pill window       (dist/pill.html)            while recording
       └─ dictation engine  (dist/dictation.html)       hidden, owns mic + Whisper

electron/dictation/hotkey.cjs
  └─ powershell win32-hook.ps1  (WH_KEYBOARD_LL) → JSON lines on stdout
```

- `--tray`, `SCRIBEHYDRA_TRAY_ONLY=1` or the login item start it with no workspace window.
- A single-instance lock is taken unless a smoke mode is running; a second launch focuses the existing window.
- Closing the workspace window does not quit: the tray keeps dictation alive. Tray → Exit quits.
- `SCRIBEHYDRA_SMOKE=dictation` runs the daemon headlessly with Chromium's fake microphone.

## Config schema (`%APPDATA%\ScribeHydra\config.json`)

```json
{
  "version": 2,
  "enabled": true,
  "hotkey": "Ctrl+Shift+Space",
  "launchAtLogin": false,
  "swallowHotkey": true,
  "clipboardRestore": false,
  "insertMethod": "auto",
  "autoStopMinutes": 5,
  "model": { "size": "tiny", "engine": "auto", "language": "en-US", "inputDeviceId": "" },
  "cleanup": {
    "enabled": false,
    "provider": "none",
    "prompt": "",
    "openai": { "apiKey": "", "model": "gpt-4o-mini" },
    "anthropic": { "apiKey": "", "model": "claude-sonnet-4-20250514" },
    "gemini": { "apiKey": "", "model": "gemini-flash-lite-latest" },
    "ollama": { "baseUrl": "http://localhost:11434", "model": "llama3.2" },
    "custom": { "baseUrl": "", "apiKey": "", "model": "" }
  },
  "command": { "enabled": true, "hotkey": "Ctrl+Shift+Enter", "useLlm": true },
  "quickNote": { "enabled": true, "hotkey": "Ctrl+Alt+N" },
  "dictionary": [],
  "snippets": [],
  "perApp": { "enabled": true },
  "vocabulary": []
}
```

Constants: `MODEL_SIZES = ["tiny", "base", "small", "medium", "turbo"]`, `MODEL_ENGINES = ["auto", "gpu", "cpu"]`,
`PROVIDERS = ["none", "openai", "anthropic", "gemini", "ollama", "custom"]`,
`INSERT_METHODS = ["auto", "paste", "type"]`.

`sanitize()` merges over defaults, clamps `autoStopMinutes` to 1–30, rejects hotkeys without a modifier (except F-keys,
Pause and ScrollLock), validates `insertMethod`/provider/model size/model engine, trims strings and dedupes vocabulary
to 200 entries. `command.hotkey` falls back through `Ctrl+Shift+Enter`, `Ctrl+Alt+Enter`, `Ctrl+Shift+F9` when it would
collide with the dictation hotkey; `quickNote.hotkey` falls through `Ctrl+Alt+N`, `Ctrl+Alt+M`, `Ctrl+Shift+Alt+N`
until it differs from both other chords. Provider API keys are encrypted with Electron `safeStorage` (DPAPI on Windows)
as `safe:<base64>`; older plain-text values still load, and a machine without an OS keystore keeps plain text rather
than dropping the key. Dictionary entries (500 max) and snippets (100 max) drop empty rows; `language: "auto"` joins the
55 explicit languages. Writes go to `config.json.tmp` and are renamed, so a crash cannot leave half a config. Existing
v1 files are merged forward — no field is lost and no migration step is needed.

`model.engine`: `auto` uses the graphics card when WebGPU is usable and falls back to the CPU; `gpu` asks for the
graphics card first; `cpu` uses WASM only. See [speech.md](speech.md) and the Settings → Speech "Speech engine" select.

## Hotkey state machine (`electron/dictation/controller.cjs`)

```
idle ──down──▶ recording(hold) ──up ≥280 ms──▶ transcribing ──▶ idle
                   │  └─up <280 ms─▶ wait 420 ms ──down──▶ recording(handsfree)
                   │                              └─timeout──▶ transcribing
                   ├─down while handsfree ─────────────────────▶ transcribing
                   ├─Esc ────────────────────────▶ idle (cancel worker, abort LLM)
                   └─autoStopMinutes timer ──────▶ transcribing
transcribing ──Esc──▶ idle (result dropped)
```

- Taps shorter than `TAP_MAX_MS` (280) wait `DOUBLE_TAP_WINDOW_MS` (420) for a partner; a second press upgrades the
  same take to hands-free instead of stopping it.
- Hands-free stops with one tap (down while `mode === "handsfree"`).
- `toggle()` exists only for the `globalShortcut` fallback, where a tap starts/stops hands-free.
- Esc during transcription aborts the LLM request and ignores the worker result; Whisper generation itself cannot be
  interrupted mid-pass.
- Key-down auto-repeat while recording is ignored.

## Flow

1. `worker.request("start", { language, size, engine, inputDeviceId })` — the hidden page opens the microphone and
   starts MediaRecorder (200 ms chunks, opus 64 kbps). The stream stays open for `WARM_MS` (30 s) after a take, so a
   follow-up take starts recording immediately instead of losing its first words to `getUserMedia`; a device change or
   a dead track opens a fresh stream, and Esc closes it at once. A configured `inputDeviceId` is requested exactly; if
   the device was unplugged the engine retries with the system default. `language: "auto"` loads the multilingual model
   and lets Whisper detect the language.
2. The pill shows `recording` with mode, hint and `startedAt`; it renders its own elapsed timer. Once capture is live,
   `pill.chime()` plays a short two-note WebAudio cue, so the user knows that speaking now will be heard.
3. On stop: `requestData()` + `stop()` → `Blob` → `decodeToMono16k` → `transcribeBlob(..., size, engine)` in the hidden
   window. Anything over 25 s is transcribed in overlapping windows and merged, so a hands-free take keeps its full
   length.
4. `deterministicCleanup(raw, { vocabulary, dictionary, snippets, tone })` — dictionary and snippet expansion run
   first, then filler removal and spacing. It never capitalises the first word or appends a full stop, because the
   caret can be mid-sentence in someone else's document. `tone` comes from the foreground app when `perApp.enabled`.
5. Optional LLM pass (`cleanup.enabled && provider !== "none"`), 30 s timeout, AbortController wired to Esc, app hint
   included in the prompt.
6. `insertText(...)` → clipboard + helper; the pill flashes `Inserted`, `Typed it in`, the cleanup warning or the error.
   The inserted text is appended to `history.json`.
7. `reset()` returns to idle; the pill hides 1.8 s after a flash.

## Command mode

`command.enabled` starts a second `win32-hook.ps1` child for `command.hotkey` (default `Ctrl+Shift+Enter`). On press,
`begin()` starts the microphone and calls `readSelection()` at the same time — the copy must never delay audio capture.
`readSelection()` saves the clipboard, sends Ctrl+C through `win32-insert.ps1 -Mode copy`, polls the clipboard while the
helper is still running (40 ms ticks, 1.4 s cap) and restores the old clipboard. No selection → the pill says "Select
some text first" and that take is cancelled. On release the spoken instruction is cleaned and matched by
`commands.cjs`: `shorter`, `formal`, `casual`, `bullets`, `summarise`, `uppercase`, `lowercase`. An unmatched
instruction goes to `rewriteSelection()` when `command.useLlm` and a provider are configured; otherwise the pill lists
the offline commands. The result is pasted over the selection and stored in history with kind `command`. The two hooks
are independent: a command-hook failure is logged and dictation keeps working.

## Dictionary, snippets and app matching

`dictionary` (spoken → written) and `snippets` (trigger → expansion) run in `cleanup.cjs` before filler removal, so an
expansion can be a sentence or a URL; the written form is then protected like vocabulary. `perApp.enabled` calls
`win32-foreground.ps1` once per dictation (700 ms cache) and maps process/title to `email → formal`, `chat → casual`,
`docs → neutral`; the friendly label also travels into the LLM prompt. Only the process name and window title are read.

## History

`history.cjs` keeps the last 20 inserted transcripts in `%APPDATA%\ScribeHydra\history.json` (text and app label only,
never audio). The tray adds `Recent dictations → <text>` (copies to the clipboard), `Paste last transcript`, `Send last
dictation to a note` and `Clear recent dictations`; the settings panel lists the last 10 with Copy, Insert and Note.
"Send to note" opens (or reuses) the workspace and pushes `workspace:capture` through the preload bridge; captures that
arrive before the page has loaded are queued in the main process and flushed on `did-finish-load`. File shape:
`{ version: 1, items: [{ id, text, kind: "dictation"|"command", app, at }] }`, newest first.

## Tray menu

Pause/resume, current hotkey (disabled row), cleanup provider summary, command-mode shortcut (disabled row), hook error
(only when present), Open ScribeHydra, Quick note (the registered chord), Settings…, Recent dictations / Paste last
transcript / Send last dictation to a note / Clear recent dictations (only once history exists), Start at login, About,
Open logs, Exit. The quick-note chord is registered with `globalShortcut` and re-registered after any
`unregisterAll()` (the dictation fallback path and quit); a taken chord is written to the log instead of failing
silently. `Open logs` shows `%APPDATA%\ScribeHydra\logs\`, where uncaught exceptions, rejections and renderer crashes
land in `main.log` (rotated to `main.log.old` past 512 KB). "Start at login" uses `app.setLoginItemSettings` with
`--tray`, and `PORTABLE_EXECUTABLE_FILE` instead of `process.execPath` for a portable build (which runs from a temp
folder).

## Windows

| Window | Flags | Notes |
| --- | --- | --- |
| pill | frameless, transparent, 320×84, `alwaysOnTop("screen-saver")`, `skipTaskbar`, `focusable: false`, `showInactive()` | Bottom-centre of the display under the cursor; never takes focus; plays the WebAudio mic-ready chime |
| engine | hidden, `backgroundThrottling: false` | Owns mic + model; commands are serialized |
| settings | 860×920, normal | React panel with four tabs (Shortcuts, Speech, Cleanup, Output); edits a draft and saves over IPC |

## IPC (whitelisted in `electron/preload.cjs`)

| Channel | Direction | Purpose |
| --- | --- | --- |
| `dictation:state` | invoke | Snapshot: config, provider summary, key list, model sizes, paths, history, runtime status |
| `dictation:config:save` | invoke | Sanitize + persist, re-register hotkey/login item/quick note, preload model on model change, push snapshot |
| `dictation:provider:test` | invoke | `testProvider` against the unsaved draft |
| `dictation:model:download` | invoke | Ask the engine to load/download (`prepare`) with size, language and engine |
| `dictation:model-cache:read/write` | invoke | File-backed Transformers.js cache (`%APPDATA%\ScribeHydra\models`) |
| `dictation:history:list`, `dictation:history:clear` | invoke | Recent transcripts / clear them |
| `dictation:history:insert` | invoke | Paste a stored transcript at the caret |
| `dictation:worker:command` | main → engine | `{ id, command, payload }` (`start`, `stop`, `cancel`, `prepare`, `preload`, `selftest`, smoke-only `transcribe`) |
| `dictation:worker:reply` | engine → main | `{ id, ok, result/error }` |
| `dictation:worker:event` | engine → main | Progress messages |
| `dictation:pill` | main → pill | `{ status, mode, label, hint, startedAt }` |
| `dictation:chime` | main → pill | Play the mic-ready cue (no payload) |
| `dictation:config` | main → settings | Refreshed snapshot after saves/state changes |
| `dictation:model:progress` | main → settings | Download/load messages |
| `dictation:open-settings`, `open-workspace`, `reveal-config`, `quit` | invoke | Window/app actions |
| `workspace:capture` | main → workspace | `{ text, source }` for tray "send to note" and the quick-note chord |
| `workspace:capture:enqueue` | invoke | Settings panel sends a transcript to a note |
| `workspace:llm:status` | invoke | Provider label/configured/keyPresent (never the key) for the tools panel |
| `workspace:llm:edit` | invoke | `{ instruction, text }` → `{ ok, text, detail, provider }`; `cleanText` when the instruction is empty |
| `workspace:open-logs` | invoke | Open the crash-log folder |

## Vocabulary, dictionary and snippets

`vocabulary` is enforced twice: it is added to the LLM prompt as "keep exactly as written", and the deterministic pass
replaces occurrences with placeholder tokens before cleanup so filler/casing rules cannot damage them. `dictionary`
and `snippets` run as whole-word, case-insensitive replacements (`applyPairs` in `cleanup.cjs`) before fillers; their
written forms are then protected by the same placeholder mechanism. The settings panel edits all three as `a => b`
lines.
