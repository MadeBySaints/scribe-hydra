# Good to know and limits

- Windows apps cannot see the `Fn` key (it is handled by keyboard firmware), so the default shortcut is
  `Ctrl+Shift+Space`.
- The Windows files are unsigned, so SmartScreen shows "Windows protected your PC" on first run. Choose **More info**,
  then **Run anyway**. The app carries ScribeHydra's own icon (`electron/assets/icon.ico`; regenerate with `npm run icon`).
- Long recordings are transcribed in overlapping 25-second windows, so a hands-free take runs to the 5-minute limit
  without losing the end.
- The microphone channel stays open for 30 seconds after a dictation so the next one starts instantly; `Esc` closes it
  immediately.
- `Medium` and `Turbo` are slow on a CPU and need a graphics card with WebGPU for quick results (see [FEATURES.md](FEATURES.md#how-speech-works)).
- The browser build uses the browser's speech service instead of on-device Whisper.
- The app makes no network calls of its own beyond the one-time model download (see
  [DATA-AND-PRIVACY.md](DATA-AND-PRIVACY.md)).
