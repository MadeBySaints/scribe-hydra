# ScribeHydra features

The full list of what ScribeHydra does. For a short overview, see the [README](../README.md).

## What it does

- **System-wide dictation**: a tray app with a global hotkey (default `Ctrl+Shift+Space`). Hold it to record, release
  to transcribe and paste into whatever window has focus. Double-tap for a hands-free session, tap again to stop, or
  press `Esc` to cancel, including a transcription that is already running.
- **On-device speech**: Whisper runs locally through [Transformers.js](https://github.com/xenova/transformers.js)
  (ONNX; WebGPU on your graphics card, WASM on the CPU). Audio never leaves the machine. The model downloads once (from about 40 MB for `tiny`) into
  `%APPDATA%\ScribeHydra\models\` and then works offline.
- **Optional LLM cleanup**: pluggable, with OpenAI, Anthropic, Google Gemini, Ollama, or any OpenAI-compatible endpoint
  (Together AI, Groq, LM Studio, vLLM). It removes fillers, fixes punctuation and resolves self-corrections
  ("meet at 5... actually 6pm" becomes "meet at 6pm"). With no provider configured, a deterministic pass strips fillers
  and extra spaces and pastes the raw transcript.
- **Command mode in any app**: select text, hold the command shortcut (default `Ctrl+Shift+Enter`), say "make it
  shorter", "more formal", "turn it into bullets" or "summarise this", and the selection is replaced. The built-in
  commands run offline; free-form instructions use the LLM you configured.
- **Dictation workspace**: notes and meeting notes, tags, pinning, search, meeting templates, named speakers,
  summaries, decisions, action items, command mode with undo/redo, dictionary, snippets, tones and 55 languages.
- **Hard to lose a note**: delete moves a note to the trash (restore it, or delete it for good), tools-panel changes
  keep a per-note undo/redo history that survives a reload, and Settings, Your data exports the whole workspace to a
  JSON file and imports it back. A full storage quota shows a warning with an export button instead of failing
  silently.
- **Free**: every feature is available to everyone. No limits, no card, no upsell. The only house ad is the
  BoardHydra card.

Every tool change is staged. The tools panel previews the result as a word diff and waits for Apply, so nothing is
written until you say so.

## System-wide dictation

The app always runs the dictation daemon alongside its window. Launched with `--tray`, or from "Start with Windows",
it runs with no window at all, just the tray icon.

| Action | What happens |
| --- | --- |
| Hold the shortcut | Records while held. Releasing transcribes, cleans and pastes at the caret. |
| Double-tap the shortcut | Hands-free: keeps recording with nothing held. The next tap stops it. |
| `Esc` | Cancels: drops the recording, or kills a transcription in progress. It is watched passively and still reaches the app you are typing in. |
| Auto-stop | A hands-free session stops by itself after 5 minutes (configurable 1 to 30). |
| Command shortcut | Select text, hold `Ctrl+Shift+Enter`, say what to do, release. The result replaces the selection. |
| Tray menu | Pause/resume dictation, start at login, open the workspace, settings, recent dictations, about, exit. |
| Recent dictations | Tray, Recent dictations copies one; "Paste last transcript" inserts it again; "Send last dictation to a note" opens it in the workspace. |
| Quick note | `Ctrl+Alt+N` opens a fresh note in the workspace from anywhere (changeable in dictation settings). |
| Workspace shortcuts | `Ctrl+N` new note, `Ctrl+Shift+N` new meeting, `Ctrl+/` tools panel. `Ctrl+Space` dictates while a note has focus; Settings, General records a different chord. |

While recording, a small always-on-top pill shows the mode and a timer. It never takes focus, so the paste still goes
to the window you were typing in. A short two-note chime plays the moment the microphone is actually live, so you know
when to start speaking instead of talking into a mic that is still opening.

Insertion is clipboard + `SendInput(Ctrl+V)`. The transcript is left on the clipboard so you can paste it again; turn
on "Restore my previous clipboard" in settings to put the old clipboard back instead. If the focused control is a
password field or refuses the paste, ScribeHydra types the text with `SendInput` instead.

Settings (tray, **Settings...**): dictation and command hotkeys, Whisper model size and language (or automatic
language detection), microphone picker, model download, LLM provider and keys with **Test connection**, dictionary and
snippets, app-matched tone (mail to formal, chat to casual), custom vocabulary, recent transcripts, insertion method,
clipboard restore, hands-free auto-stop, and start at login. Everything is stored in
`%APPDATA%\ScribeHydra\config.json`; transcripts in `history.json` next to it.

## Microphone access

Windows blocks desktop apps from the microphone until you allow it:

1. Open **Settings, Privacy & security, Microphone** (Windows 10: **Settings, Privacy, Microphone**).
2. Turn on **Microphone access** and **Let desktop apps access your microphone**.
3. If ScribeHydra appears in the app list, switch it on as well.

No accessibility or automation permission is needed: text is inserted with `SendInput`, not with UI automation or a
keyboard hook that types on your behalf. The only hook ScribeHydra installs is a passive one for the hotkey and `Esc`,
and it passes every key through except the shortcut you chose (which can be unblocked in settings).

## Cleanup providers

| Provider | Needs | Notes |
| --- | --- | --- |
| None | none | Deterministic cleanup only; no text leaves the machine. |
| OpenAI | API key + model (`gpt-4o-mini`) | `POST /v1/chat/completions`. |
| Anthropic | API key + model (`claude-sonnet-4-20250514`) | `POST /v1/messages`. |
| Google Gemini | API key + model (`gemini-flash-lite-latest`) | `generateContent`. |
| Ollama | Base URL (default `http://localhost:11434`) + model | Local, no key. |
| OpenAI-compatible | Base URL + optional key + model | Together AI, Groq, LM Studio, vLLM, llama.cpp. |

Keys are encrypted with the operating system's keystore through Electron `safeStorage` (DPAPI on Windows). A machine
where the keystore is unavailable keeps plain text rather than dropping the key. Requests go only to the provider you
chose, and only when you enable the LLM pass or click an AI edit in the workspace.

## How speech works

| Build | Engine | Audio |
| --- | --- | --- |
| Desktop (Electron) | Whisper via Transformers.js (WebGPU on a graphics card, WASM on the CPU), models from Hugging Face | Stays on the machine |
| Web browser | Web Speech API | Handled by the browser (in Chrome, Google's speech service) |

Model sizes: `tiny`, `base`, `small`, `medium` and `turbo` (large-v3-turbo). Downloads are about 40 / 75 / 240 / 940 /
1000 MB for the CPU and 115 / 200 / 560 / 650 / 720 MB for a graphics card. Bigger is more accurate.

Speech engine (Settings): Automatic uses the graphics card when WebGPU is available and falls back to the CPU;
Graphics card and CPU only force one. Measured on an RTX 4060 Ti with a 20-second clip, Turbo took about 1.6 s on the
graphics card and 33 s on the CPU. The model loads onto the graphics card in the background when the app starts.
`npm run bench:asr` (see DEVELOPMENT.md) reproduces the comparison.
