# Windows helpers: keyboard hook, insertion, foreground lookup

Snapshot notes through 2026-12-24; verify current code and dates. Read only relevant headings. See [entry wiki](../wiki.md).

The source of truth is `electron/dictation/*.ps1`. `hotkey.cjs → materialize()` copies each script into
`%APPDATA%\ScribeHydra\win32\` because PowerShell cannot execute a script inside `app.asar`; the copies refresh on
start when the source changed. Never run them from `__dirname` directly.

## Keyboard hook (`electron/dictation/win32-hook.ps1`)

- `SetWindowsHookEx(WH_KEYBOARD_LL)` runs in a PowerShell process; the C# type is compiled in memory by `Add-Type`.
- `hotkey.cjs` starts it with `-Vk <code> -Ctrl/-Alt/-Shift/-Win 0|1 -Swallow 0|1 -WatchEscape 0|1`.
- Protocol: one JSON object per line — `{"type":"ready","at":…}`, `down`, `up`, `escape`.
- Matching uses `GetAsyncKeyState` for modifiers at key-down. The first matching down sets an `engaged` flag; the key-up
  is matched against that flag, because people usually release Ctrl/Shift before the main key.
- Auto-repeat downs while engaged are swallowed and not re-emitted.
- Only the configured chord is swallowed, and only when `swallowHotkey` is true. Esc is always observed passively and
  always passed to the next hook, so it still reaches the focused app.
- The hook lives as long as the helper process; `stop()` kills the child, which releases the hook.
- Dictation and command mode each own their own hook child; `restartWatcher()` owns both and restarts them when the
  relevant config changes. A failed command hook must never take dictation down.

Why not `RegisterHotKey`: it only reports presses, and hold-to-talk plus the double-tap window need key-up events. If
the helper cannot start, `main.cjs` registers `globalShortcut` as a tap-to-toggle fallback and says so in the tray and
settings status; `registerQuickNote()` is re-run after `globalShortcut.unregisterAll()`.

## Insertion (`electron/dictation/insert.cjs` + `win32-insert.ps1`)

1. Read the previous clipboard text (only when `clipboardRestore` is on).
2. `clipboard.writeText(transcript)` in the main process — the helper never touches the clipboard.
3. Write the text to `%TEMP%\scribehydra-<pid>-<ms>.txt`.
4. Run `powershell -STA -File win32-insert.ps1 -Mode auto|paste|type -TextFile …`:
   - `auto` reads `AutomationElement.FocusedElement` and checks `ValuePattern.Current.IsPassword`; password fields go
     straight to typing.
   - `paste` sends Ctrl+V with `SendInput` (four key events), waits 140 ms, then reads the focused element's
     `ValuePattern` value and looks for the first 24 characters. If the value is readable and lacks the text, it checks
     once more after 180 ms (Chromium/React fields can lag) and only then falls back to typing.
   - `type` sends each UTF-16 unit with `KEYEVENTF_UNICODE` (newlines → `VK_RETURN`, tabs → `VK_TAB`), 2 ms per pair.
5. Return JSON `{ mode, ok, typed, length }`; `insert.cjs` leaves the transcript on the clipboard unless restoring.
6. Restore the previous clipboard 700 ms after a successful insert; delete the temp file ~2 s later.
7. `-Mode copy` sends Ctrl+C instead of pasting. `readSelection()` uses it for command mode, restores the previous
   clipboard and returns "" when nothing was selected or the app refused.

The helper's `INPUT` struct must match Windows' size (40 bytes on x64, 28 on x86). It declares both the keyboard and
mouse arms of the union so `Marshal.SizeOf` is correct; declaring only the keyboard arm gave 32 bytes, which made
`SendInput` reject every call with `ERROR_INVALID_PARAMETER` (87) in every app. Failures now carry the Windows error in
the helper JSON, are written to `main.log` under the `insert` scope with the helper's mode and raw output, and `-Probe`
reports `{ inputSize, expected }` without injecting input.

Limits: elevated foreground windows reject `SendInput` from a non-elevated process (UIPI), so nothing is inserted and
the pill reports that the paste was refused. UIA reads can fail on cross-process providers; the helper then trusts the
paste rather than risk typing a duplicate. Terminal emulators often expose no `ValuePattern`, so verification is
skipped there.

## Foreground lookup (`electron/dictation/win32-foreground.ps1` + `per-app.cjs`)

`win32-foreground.ps1` prints `{ process, title }` for the focused window; `per-app.cjs → foregroundApp()` calls it with
a 700 ms cache and maps the text to a category and tone: `email → formal`, `chat → casual`, `docs → neutral`, else
`other → neutral`. The label and category also travel into the LLM prompt (`appHint` in `llm.cjs`). Only the process
name and window title are read — never the window contents.
