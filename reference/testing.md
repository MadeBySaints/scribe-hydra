# Testing and verification

Snapshot notes through 2026-12-24; verify current code and dates. Read only relevant headings. See [entry wiki](../wiki.md).

There is no unit-test suite and no linter config. Verification is `typecheck`, `build`, the two smoke scripts, the
GitHub Actions builds and targeted manual checks. Always report what was actually verified and what was not (real
microphone, real hotkey in another app, real LLM key, another machine, code signing). Do not run broad browser
click-throughs or commit a packaged exe.

## Verification before saying a change is done

- Run `npm run typecheck`; for anything that touches the bundle, run `npm run build`.
- Workspace/Electron changes: `npm run build && npm run desktop:smoke`; confirm `SMOKE:{"desktop":true,…}` and exit 0.
  The workspace smoke does not click the trash, tags, backups or the AI card; say so rather than claiming those were
  exercised.
- Tray/dictation changes: `npm run build && npm run dictation:smoke`; confirm tray, `settingsUi.mounted`,
  `settingsUi.command`, `pillUi.pill`, `pillAudio:"running"`, `worker.mic`, `worker.cache`, `worker.warm`, `hookReady`
  and exit 0. The script exits 0 only when there is no error, `tray`, `configFile`, `pill`, `pillUi.pill`,
  `settingsUi.mounted`, `settingsUi.title`, `settingsUi.command`, `pillAudio === "running"`, `worker.mic`,
  `worker.cache`, `worker.warm` and any `longAsr` check pass; `hookReady` is reported separately and AGENTS asks to
  confirm it is true.
- Long-audio chunking: synthesize about 3 minutes of known speech (Windows `System.Speech`, 16 kHz mono WAV) and run
  `SCRIBEHYDRA_ASR_AUDIO=<wav> SCRIBEHYDRA_ASR_EXPECT=<marker,words> npm run dictation:smoke`; `longAsr.missing` and
  `longAsr.repeated` must both be empty and the exit code 0, and `longAsr.text` should have as many words as the script
  (a 3-minute take is 14 windows, so it exercises thirteen seams). Words are spread through the script so a 30 s cutoff
  fails the check, and `repeated` fails it when a seam is stitched twice (keep the script free of repeated phrases).
- To test the Windows helpers directly:
  `powershell -NoProfile -ExecutionPolicy Bypass -File electron/dictation/win32-hook.ps1 -Vk 32 -Ctrl 1 -Shift 1`
  prints `{"type":"ready"}`; `win32-insert.ps1 -Mode auto -DryRun -TextFile <file>` prints JSON without typing, and
  `win32-insert.ps1 -Probe` reports the computed `INPUT` size (40 on x64).
- If you repackage: confirm the portable exe exists and the asar contains only `dist/`, `electron/` and `package.json`.
- CI: `.github/workflows/build.yml` runs `npm ci`, `npm run typecheck` and `npm run desktop:build` on `windows-latest`
  for pushes to `main`, pull requests and manual runs. `.github/workflows/release.yml` builds the unsigned portable exe
  and installer, runs both smoke checks, writes `SHA256SUMS.txt` and creates a draft release; a maintainer reviews and
  publishes it. Workflows use only the workflow `GITHUB_TOKEN`; never add provider keys to them.
- This repo is public: never put key-file paths, board ids, personal names or other personal details in a tracked file.
- See [gotchas.md](gotchas.md) for the traps that repeatedly bite changes.

## Verification recipes

### Reset app data (browser preview)

```js
localStorage.removeItem("scribehydra.v1");
location.reload();
```

Reseeds the three starter notes. For desktop, delete `%APPDATA%\ScribeHydra` instead (this also clears the model cache).

### Check the free-only/ad invariants

Search for paywall leftovers, then confirm the ad:

```bash
grep -riE "upgrade|pro plan|billing|pricing plan" src
```

`BoardHydraAd.tsx` must contain the exact headline and `https://boardhydra.com`.

### Exercise local dictation without a microphone

The temporary scaffolding was removed, but the approach is reproducible in `electron/main.cjs` when needed:

1. Append Chromium switches before `app.whenReady()`: `use-fake-ui-for-media-stream`, `use-fake-device-for-media-stream`,
   and `use-file-for-fake-audio-capture` pointing at a short 16 kHz mono WAV.
2. Load the app, click `.mic-btn`, wait ~6 s, click again.
3. Poll `.editor-body` until text appears (allow extra time for the first model download) and check
   `.mic-btn.working` / `.dock-transcript` for errors.

### Tray daemon smoke

```bash
npm run build
npm run dictation:smoke
```

Expect exit 0 and JSON like
`SMOKE:{"tray":true,"hotkey":"Ctrl+Shift+Space","commandHotkey":"Ctrl+Shift+Enter","configFile":true,…,"pill":true,"pillAudio":"running","pillUi":{"pill":true,…},"settingsUi":{"mounted":true,"title":true,…,"command":true},"worker":{"mic":true,"bytes":…,"cache":true,"warm":true,"asr":true},"hookReady":true,"hookError":null}`.
The fake microphone switches are added by `electron/main.cjs` only when `SCRIBEHYDRA_SMOKE=dictation`. The smoke waits up
to 12 s (48 × 250 ms) for `hookReady`.

### Long-audio chunking

Synthesize about 3 minutes of known speech with the offline Windows voice (16 kHz mono WAV), keeping the script text,
then ask the smoke to transcribe it and check that every marker word survived:

```bash
SCRIBEHYDRA_ASR_AUDIO="C:/Users/me/AppData/Local/Temp/scribehydra-long-180.wav" \
SCRIBEHYDRA_ASR_EXPECT="orange,hammer,silver,window,tunnel,pillow,meadow,farmhouse" \
  npm run dictation:smoke
```

Exit 0 with `"longAsr":{"seconds":…,"size":"tiny","engine":{…},"loadMs":…,"transcribeMs":…,"missing":[],"repeated":[],"text":…}`
means the end of a 3-minute take was transcribed; 176 s of speech is 14 windows, so the run crosses thirteen seams in
about 33 s with `tiny`. Compare the word count of `longAsr.text` with the script's: equal counts mean nothing was lost
or duplicated at a seam. The markers are spread through the script, so a 30-second cutoff leaves most of them missing.
`repeated` lists four-word phrases that appear twice within 24 words — the signature of a seam the merge failed to
dedupe — and a non-empty list fails the smoke, so the script itself must not repeat a phrase. `main.cjs` reads the file
and sends the bytes to the worker's smoke-only `transcribe` command; nothing is recorded in real time. A 90 s take is
the quick check; 3 minutes is the one that finds unlucky cuts. `SCRIBEHYDRA_ASR_SIZE` and `SCRIBEHYDRA_ASR_ENGINE`
(`auto`, `gpu`, `cpu`) pick the model and engine for the run.

### Benchmark every model and engine

```bash
npm run build
npm run bench:asr -- speech.wav tiny,base,small,turbo cpu,gpu
```

Uses a scratch profile (`SCRIBEHYDRA_BENCH_PROFILE` or a temp folder) and prints load time, transcribe time, the engine
that actually ran and the transcript for each pair. It downloads every requested model; delete the scratch folder when
done.

### Keyboard hook by hand

```bash
powershell -NoProfile -ExecutionPolicy Bypass -File electron/dictation/win32-hook.ps1 -Vk 32 -Ctrl 1 -Shift 1
```

Prints `{"type":"ready",...}` and waits. Ctrl+Shift+Space prints `down`/`up`, Esc prints `escape`, Ctrl+C ends it.
With `-Swallow 0` nothing is consumed.

### Insertion helper without typing

```bash
printf 'hello from ScribeHydra' > /tmp/sn.txt
powershell -NoProfile -STA -ExecutionPolicy Bypass -File electron/dictation/win32-insert.ps1 \
  -Mode auto -TextFile "$(cygpath -w /tmp/sn.txt)" -DryRun
```

Prints `{"mode":"auto","ok":true,"dryRun":true,...}` without touching the clipboard or the focused window.

### Packaged tray check

```bash
npm run desktop:build
SCRIBEHYDRA_SMOKE=dictation ./release/win-unpacked/ScribeHydra.exe
```

Runs the daemon from inside the asar, including the copy of the helper scripts to `%APPDATA%\ScribeHydra\win32`.

## Automation selectors

| Selector | Where | Meaning |
| --- | --- | --- |
| `.app` | workspace | Workspace shell mounted |
| `.editor-title` / `.editor-body` | workspace | Active note title / body |
| `.mic-btn` | workspace | In-app dictation button |
| `.note-item` | workspace | Sidebar rows |
| `.ad-card strong` | workspace | BoardHydra headline |
| `.settings` | settings | Panel mounted |
| `.chip-button` | settings | Modifier chips (dictation and command chords) |
| `.tabs` / `.tab` / `.tab-panel` | settings | Tab bar, active tab and panel (Shortcuts, Speech, Cleanup, Output) |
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

## Manual release checklist

- [ ] `npm run typecheck` and `npm run build` pass.
- [ ] `npm run desktop:smoke` exits 0 with the bridge/workspace/mic all true.
- [ ] `npm run dictation:smoke` exits 0 with `hookReady: true`.
- [ ] Packaged exe launches, opens the workspace, and can dictate with a real microphone.
- [ ] First dictation downloads the model; second dictation works with networking disabled.
- [ ] Notes survive quitting and relaunching.
- [ ] After returning to the landing page, `#/pricing`/`#/faq` anchors still work.
- [ ] BoardHydra ad opens the system browser.
- [ ] Asar contains no `node_modules`, secrets or source maps.
- [ ] Installer: per-user install works without an administrator prompt; Start Menu group has app, dictation settings
      and uninstaller; uninstaller removes the app folder, shortcuts and Apps & features entry and keeps
      `%APPDATA%\ScribeHydra`.
- [ ] `--tray` launch shows only a tray icon; Settings opens from the menu.
- [ ] Hotkey dictation pastes into Notepad at the caret; Esc cancels a recording and a transcription.
- [ ] Double-tap starts hands-free and the auto-stop fires at the configured limit.
- [ ] A password field receives typed text rather than a paste.
- [ ] Saving settings applies a new hotkey immediately.
- [ ] Command mode rewrites a selection with "make it shorter" (offline) and replaces it in place.
- [ ] Command mode's first word is captured (the selection copy runs alongside the mic, not before it).
- [ ] A short chime plays when the microphone goes live, and a take started within 30 s of the previous one records
      the first word.
- [ ] A 3-minute take keeps every word (see the long-audio recipe above); no 30-second cutoff and no gap at a seam.
- [ ] With nothing selected, the command shortcut shows "Select some text first" and records nothing.
- [ ] Dictionary and snippet entries survive a restart and apply on the next dictation.
- [ ] With no provider configured, no cleanup request is made; Test Connection fails with a readable error.
- [ ] Docs (`AGENTS.md`, `index.md`, `wiki.md`, affected `reference/*.md`, `docs/`) match the change.
