# Gotchas and invariants

Snapshot notes through 2026-12-24; verify current code and dates. Read only relevant headings. See [entry wiki](../wiki.md).

1. **An empty workspace is a valid saved state.** `loadState()` seeds starter notes only when there is no saved value
   (or it is corrupt). Never re-seed over a deliberately emptied workspace. See [workspace.md](workspace.md).
2. **Shallow settings merge** — new settings need defaults in `defaultSettings`; persisted `dictionary`/`snippets`
   arrays replace the defaults entirely.
3. **No active-note persistence** — launch selects the first note in the array.
4. **Storage failures show a banner** (`storageError` with an export button) and notes keep working in memory only;
   they still do not persist, so tell the user before they close the app.
5. **Browser vs desktop storage are different origins** — notes do not migrate. `?engine=local` tests the local engine
   in a browser but does not make it a desktop app.
6. **`base: "./"` and hash routing are load-bearing** for `file://`.
7. **Rebuild before packaging/smoke** — Electron loads `dist/`, not `src/`.
8. **Whisper first run needs network** unless the model is already cached; the UI shows download progress.
9. **Long takes are chunked, not truncated** — 25 s windows with a 12 s overlap, merged by `mergeTranscripts`. Raising
   `CHUNK_SECONDS` past ~29 in `src/lib/localAsr.ts` brings back the silent cutoff, and a shorter `OVERLAP_SECONDS`
   brings back lost phrases: Whisper drops the start of a short clip, sometimes far more than a second. A measured
   3-minute take lost twelve seconds of speech where a window began inside a word — a 4 s overlap could not cover
   that, so the overlap is 12 s and costs about a fifth of real time. Merging compares letters and digits, requires a
   three-word match, tolerates one misheard word in overlaps of six words or more, and keeps every word when unsure.
10. **Tiny-model accuracy** — proper nouns may be misheard; dictionary entries are exact phrase matches.
11. **`sample.ts` welcome note still says "Nothing here leaves your browser"** — inaccurate on desktop; adjust when
    touching seed copy.
12. **Free-only copy** — no plan/billing types or upgrade UI, by design.
13. **Ad copy is exact** — do not "improve" it.
14. **External links rely on the main-process handlers** — don't convert them to `window.location` navigation.
15. **Never kill Node/Electron by name pattern** — track PIDs; use `taskkill /PID … /T /F`.
16. **Vite transformer warnings are expected** — an >500 kB lazy chunk and onnxruntime's `eval` warning.
17. **No unit-test suite** — verification is typecheck, build, smoke checks and targeted manual checks. Say what was
    not tested.
18. **Unsigned Windows files** — SmartScreen may warn. The icon is ours (`npm run icon` → `scripts/make-icons.py` →
    `electron/assets/icon.ico`), but no code-signing certificate is configured.
19. **Model downloads from `file://` rely on remote CORS** — verified working, but a future Hugging Face/CDN policy
    change could break desktop speech; test local ASR when touching model URLs.
20. **GPU engine and fallback** — `auto` uses WebGPU when `navigator.gpu.requestAdapter()` returns an adapter, else
    WASM; a WebGPU pipeline failure falls back to WASM for that load and records `fellBack`. `gpu` asks for WebGPU
    first, `cpu` uses WASM only. All ONNX WASM variants are bundled under `public/ort/` because ONNX Runtime picks one
    at run time; the runtime is not fetched from a CDN.
21. **The system-wide hotkey defaults to `Ctrl+Shift+Space`.** The workspace's own shortcut defaults to `Ctrl+Space`
    and is changeable in Settings, where it must carry a modifier unless it is an F-key; it is often taken by IMEs and
    editor completion. They are independent settings.
22. **Fn cannot be a hotkey** on standard Windows keyboards; firmware handles it before Windows sees a key.
23. **A hotkey without a modifier is rejected** (`parseHotkey`) unless it is an F-key, Pause or ScrollLock — a bare
    letter would swallow typing system-wide.
24. **PowerShell cold start** can take 1–4 s while `Add-Type` compiles the helper. The app waits 6 s before enabling the
    `globalShortcut` fallback; `dictation:smoke` waits up to 12 s and expects `hookReady`.
25. **`.ps1` files must be copied out of the asar** (`materialize`). Editing the source does not update an already
    running app; the copy refreshes on next start.
26. **Elevated apps reject SendInput** (UIPI), so dictation into an admin window reports a refused paste.
27. **The pill must stay non-focusable.** `focusable: true`, or showing it with `show()` instead of `showInactive()`,
    can steal focus and paste into the pill instead of the target app.
28. **`turbo` and `medium` are slow on a CPU** and need a graphics card with WebGPU for quick results. The engine
    setting (auto/graphics card/CPU) picks WebGPU or WASM, with automatic fallback. `tiny` stays the default.
29. **In-app workspace dictation always uses `tiny` and `auto`.** Only the tray daemon follows `config.json` model
    size, engine and language.
30. **Deleting `%APPDATA%\ScribeHydra\models`** forces a re-download; deleting `config.json` resets the hotkey, provider
    and keys; deleting `%APPDATA%\ScribeHydra` resets notes, settings, history and models.
31. **The transcript stays on the clipboard** unless "Restore my previous clipboard" is on. Do not change that default
    silently.
32. **Smoke tests install a real keyboard hook** for a few seconds. They never synthesise keystrokes; the only script
    exercised automatically is `win32-insert.ps1 -DryRun`.
33. **`--tray` shows no window.** Use the tray menu or run without the flag if you think the app did not start.
34. **Command mode sends Ctrl+C** to copy the selection. In a terminal that can interrupt the running command; the
    settings hint says so, and the previous clipboard is restored afterwards.
35. **Two keyboard hooks run at once** for dictation and command mode. `restartWatcher()` owns both; killing one
    PowerShell child must not take the other down.
36. **`language: "auto"` loads the multilingual model** (`whisper-{size}`, not `.en`) and relies on Whisper's own
    language detection. If detection fails the worker retries that take in English instead of dropping it.
37. **The chime fires only after capture is live**, so the cue itself sits in the first ~400 ms of the recording.
    Whisper ignores the tone; moving the chime before `worker.request("start")` would make it a lie.
38. **The microphone stays open for 30 s after a take** (`WARM_MS`). That is the fix for clipped first words, not a
    bug: Esc releases the device immediately and a device change reopens it.
