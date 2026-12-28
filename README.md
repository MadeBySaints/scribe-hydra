<p align="center">
  <img src="public/scribehydra-logo.png" alt="ScribeHydra logo" width="180">
</p>

# ScribeHydra

**Hold a key, speak, and clean text appears where your cursor is.**

ScribeHydra is a free dictation and notetaker app for Windows. It also keeps your notes and meetings in one workspace
with summaries and action items. It needs no account, and speech recognition runs on your own computer.

[Download](https://github.com/MadeBySaints/scribe-hydra/releases/latest) ·
[Report a problem](https://github.com/MadeBySaints/scribe-hydra/issues/new) ·
[Product page](https://hydrasoftware.dev/scribehydra)

## Download

Get the newest files from the [latest release](https://github.com/MadeBySaints/scribe-hydra/releases/latest).

| You use | Download |
| --- | --- |
| **Windows 10 or 11** (most people) | `ScribeHydra-<version>-setup.exe`. Open it and follow the steps. No administrator rights needed. |
| **Windows, without installing** | `ScribeHydra-<version>-portable.exe`. A single file you can run from anywhere. |

> [!NOTE]
> **Windows may warn you the first time.** The files are not code-signed, so Windows can show
> "Windows protected your PC". Choose **More info**, then **Run anyway**.

Each release also has a `SHA256SUMS.txt` file so you can check a download is intact. The files are built on GitHub
from this source code by a public workflow ([release.yml](.github/workflows/release.yml)).

## What it looks like

![The ScribeHydra workspace: notes and tags on the left, the editor in the middle, the tools panel on the right](docs/screenshots/workspace.png)

| Staged edit | Settings |
| --- | --- |
| ![A tidy-draft edit shown as a word diff with Apply and Discard](docs/screenshots/diff.png) | ![The settings window on its Dictation tab](docs/screenshots/settings.png) |

![The ScribeHydra landing page](docs/screenshots/landing.png)

## What you can do

- **Dictate anywhere:** hold `Ctrl+Shift+Space` in any app, speak, let go, and the text is pasted at your cursor.
  Double-tap for hands-free, and press `Esc` to cancel.
- **Clean-up:** filler words and punctuation are tidied. Optionally let your own AI provider polish the text.
- **Edit by voice:** select text, hold `Ctrl+Shift+Enter` and say "make it shorter" or "more formal".
- **Keep notes and meetings:** tags, pinning, search, meeting templates, named speakers, summaries, decisions and
  action items.
- **Make it yours:** a dictionary, snippets, tones and 55 languages.
- **Hard to lose a note:** a trash, undo and redo, and a one-click export of everything to a file.
- **Free:** every feature is open to everyone.

The full list is in [docs/FEATURES.md](docs/FEATURES.md).

## Your voice and your privacy

- Your voice is turned into text **on your computer**. Audio never leaves it.
- The speech model downloads once (from about 40 MB for the smallest; a graphics card is used automatically when available) and then works offline.
- Only if you choose a hosted clean-up provider (OpenAI, Anthropic or Google Gemini, with your own key) does the
  transcript **text** go to that provider. Choose none, or a local Ollama server, and nothing leaves your computer.
- No account, no subscription, no telemetry.

Details, including where each file is kept, are in [docs/DATA-AND-PRIVACY.md](docs/DATA-AND-PRIVACY.md).

## Good to know

- Windows 10 and 11 are supported.
- Windows must allow microphone access for desktop apps; see [docs/FEATURES.md](docs/FEATURES.md#microphone-access).
- Windows cannot see the `Fn` key, so the default shortcut is `Ctrl+Shift+Space`. You can change it in Settings.
- Some limits are listed in [docs/LIMITATIONS.md](docs/LIMITATIONS.md).

## Help and contributing

- **Something wrong?** Open an [issue](https://github.com/MadeBySaints/scribe-hydra/issues/new). Please do not paste
  API keys or private notes into it.
- **Want to help?** Building from source needs Node.js 22.12 or newer and npm. Developers can find the commands in
  [docs/DEVELOPMENT.md](docs/DEVELOPMENT.md), the rules in [AGENTS.md](AGENTS.md), the file map in [index.md](index.md)
  and notes in [wiki.md](wiki.md).

## License and credits

ScribeHydra is a [Hydra Software](https://hydrasoftware.dev) product, built with [Electron](https://www.electronjs.org/),
React and [Transformers.js](https://github.com/xenova/transformers.js) running Whisper.

The source code is released under the [MIT License](./LICENSE).
