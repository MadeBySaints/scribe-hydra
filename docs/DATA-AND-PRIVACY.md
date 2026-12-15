# Your data and your privacy

See the [README](../README.md) for the short version.

## Privacy

- Speech recognition runs on your computer. Audio never leaves it.
- The app makes no network calls of its own beyond the one-time model download. Google Fonts loads in the page, the
  browser build uses the browser's speech service, and the LLM pass only runs when you configure and enable it.
- If you pick a hosted clean-up provider, the transcript text (not the audio) goes to that provider, using your own key.
  Choose "None" or a local Ollama server to keep everything on the machine.
- No account, no subscription, no telemetry.

## Where things live

| Data | Location |
| --- | --- |
| Notes (tags, pins, trash), dictionary, snippets, workspace settings | `localStorage["scribehydra.v1"]` inside `%APPDATA%\ScribeHydra` (and the browser profile in dev) |
| Per-note undo/redo history | `localStorage["scribehydra.history.v1"]` |
| System-wide dictation settings | `%APPDATA%\ScribeHydra\config.json` |
| Recent dictation transcripts (text only) | `%APPDATA%\ScribeHydra\history.json` |
| Whisper models | `%APPDATA%\ScribeHydra\models\` |
| Windows helper scripts | `%APPDATA%\ScribeHydra\win32\` (copied out of the app bundle so PowerShell can run them) |

Deleting `%APPDATA%\ScribeHydra` resets notes, settings and the cached speech model. Settings, Your data exports the
whole workspace to a JSON file and imports it back.

The index of every data store is in [index.md](../index.md); schemas are in [wiki.md](../wiki.md).
