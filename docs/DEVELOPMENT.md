# Development

Rules and conventions for coding agents are in [AGENTS.md](../AGENTS.md), the code locator in [index.md](../index.md)
and the current state with the topic map in [wiki.md](../wiki.md). Detailed engineering notes live in `reference/`. Keep
them current whenever code or data locations change.

## Run it

You need Node.js 22.12 or newer and npm. `package.json` declares this in `engines`.

```bash
npm install
npm run dev            # website + workspace at http://127.0.0.1:5173
```

Desktop shell with hot reload (opens the workspace window plus the tray daemon):

```bash
npm run desktop
npm run desktop:tray   # same, but starts in the tray with no window
```

## Build the Windows app

```bash
npm run desktop:build
```

The portable executable is written to `release/ScribeHydra-1.2.1-portable.exe`. It needs no installer: double-click to
run; notes, settings and models live in `%APPDATA%\ScribeHydra`.

The optional installer (Start Menu entry, uninstaller, optional startup shortcut) installs per user, so there is no
administrator prompt:

```bash
npm run desktop:build
# Inno Setup 6 (free, jrsoftware.org):
iscc installer\scribehydra.iss
# -> release\ScribeHydra-1.2.1-setup.exe
```

## Releases

A public GitHub Actions workflow (`.github/workflows/release.yml`) builds the unsigned portable exe and installer from
the source, writes `SHA256SUMS.txt` and attaches all three to a draft release. `build.yml` typechecks and builds on
every push and pull request.

## Checks

`npm run desktop:smoke` checks the workspace window; `npm run dictation:smoke` checks the tray daemon (tray, hotkey
hook, pill, settings panel, fake-microphone capture, model cache). Both need `npm run build` first.

`npm run bench:asr` runs every model size on the graphics card and the CPU through the real app, using a scratch profile
(`SCRIBEHYDRA_BENCH_PROFILE`), and prints load and transcribe times. It downloads several GB of models.

## Project layout

```
electron/           Electron main + preload, the tray daemon (dictation/) and the app/tray icons
installer/          Inno Setup script
scripts/            Dev runners, smoke tests, app and tray icon generators
src/components/     Landing page and workspace UI
src/dictation/      Hidden engine window: microphone capture + local Whisper
src/pill/           Floating recording pill
src/settings/       System-wide dictation settings panel
src/lib/            Cleanup, summaries, commands, languages, local ASR, bridges
src/styles.css      BoardHydra-inspired design system
reference/          Agent topic notes (schemas, tray daemon, speech, LLM, testing, gotchas, history)
```
