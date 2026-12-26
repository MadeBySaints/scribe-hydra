# Speech recognition (local Whisper)

Snapshot notes through 2026-12-24; verify current code and dates. Read only relevant headings. See [entry wiki](../wiki.md).

## In-app dictation engines (`src/hooks/useDictation.ts`)

Engine choice:

```
useLocalSpeech() === true  → local Whisper (desktop, or ?engine=local)
else if SpeechRecognition  → browser Web Speech
else                       → demo sample
```

`useLocalSpeech()` is `isDesktopApp() || ?engine=local`. `isDesktopApp()` checks `window.scribehydra?.desktop`, injected
by `electron/preload.cjs`.

Returned state: `listening`, `transcribing`, `status`, `mode` (`"mic" | "local" | "demo" | null`), `interim`, `seconds`,
`supported`, and actions `start`, `startDemo`, `stop`, `toggle`.

### Browser path (Web Speech)

- `continuous = true`, `interimResults = true`, `lang = settings.language`.
- Final chunks are appended; interim text is shown live.
- On `end` while still listening, restarts after 250 ms (Chrome sometimes ends spontaneously).
- Maps errors (`not-allowed`, `service-not-allowed`, `audio-capture`, `network`, `language-not-supported`) to toasts;
  fatal ones call `finish()`.
- If the constructor is missing, `startMic()` falls back to `startDemo()`.

### Desktop path (local Whisper)

1. `getUserMedia({ audio: { channelCount: 1, echoCancellation, noiseSuppression } })`.
2. `MediaRecorder` with `audio/webm;codecs=opus` when supported, 250 ms chunks.
3. Stop → blob → `transcribeBlob(blob, language, onProgress)`.
4. `Editor` cleans and inserts the text; `durationSec` uses recorded time.
5. Model download progress is surfaced as dock status; mic is disabled while transcribing.

The workspace's in-app dictation calls `transcribeBlob` with its defaults: model `tiny`, engine `auto`. It does not read
the tray daemon's `config.json`; the model size, engine and language choices in the tray Settings apply to the tray
daemon.

`pendingStartRef` handles a quick hold-and-release while the permission prompt is still open: releasing (or clicking
again) cancels the pending start, and a resolved stream is stopped immediately if the start was cancelled.

### Demo path

- "Play a sample" streams `DEMO_SCRIPT` word pairs into the dock every 130 ms, then finishes with a 900 ms pause.
- Demo text goes through the same cleanup pipeline and is marked `demo: true` for the toast copy.
- Demo works on desktop too and is the fallback when speech is unavailable.

### Hotkeys (`Editor.tsx`)

- The dictation shortcut defaults to `Ctrl + Space` and is recorded in Settings (any modifier + key, or a bare F-key).
- `holdToDictate` on → keydown starts, keyup stops. Off → shortcut toggles.
- Hotkeys are disabled while the settings modal is open.
- A release while starting cancels the pending start (see above).

These are the workspace's in-app shortcuts. The system-wide hotkey is separate: it lives in `config.json` (`hotkey`,
default `Ctrl+Shift+Space`) and is handled by the tray daemon, so it works with no workspace window open. Changing one
does not change the other.

## Local ASR (`src/lib/localAsr.ts`)

| | |
| --- | --- |
| Library | `@huggingface/transformers` 4 (Transformers.js) |
| Models | `onnx-community/whisper-{tiny,base,small}[.en]`, `whisper-medium-ONNX` and `whisper-large-v3-turbo` |
| Engines | `auto` (WebGPU when a graphics card is usable, else WASM), `gpu` (WebGPU first, WASM fallback), `cpu` (WASM only); `config.model.engine` for the tray daemon, `auto` for in-app dictation |
| Model choice | `modelFor(language, size)`: `.en` checkpoints for English (not `auto`); `medium` and `turbo` are multilingual only |
| Source | Hugging Face model/tokenizer files; the ONNX Runtime WASM files ship inside the app under `public/ort/` (no CDN) |
| Cache | Tray dictation engine: `env.useCustomCache` + file cache in `%APPDATA%\ScribeHydra\models`; workspace page and web build: `env.useBrowserCache` (Chromium Cache Storage) |
| Pipeline | Singleton `transcriber` + `loading` promise keyed by `model|engine`; one model at a time; `useAsrDiskCache()` resets it |
| Audio format | 16 kHz mono `Float32Array` |

`decodeToMono16k(blob)`:

1. `arrayBuffer()` → `OfflineAudioContext.decodeAudioData`.
2. If already 16 kHz, return channel 0.
3. Otherwise render through an `OfflineAudioContext(1, frames, 16000)`.

`transcribeAudio` calls the pipeline with `{ task: "transcribe" }` and adds `language` only for the multilingual model
(and only when it is not `"auto"`; Whisper then detects the language itself). Progress messages: `Downloading the
on-device speech model · N%`, `Speech model ready`, `Transcribing on this device…` (with `N of M` for long takes).

### Graphics card (WebGPU) and CPU fallback

- `gpuUsable()` checks `navigator.gpu.requestAdapter()` returns an adapter. `auto` uses WebGPU when it does; a missing
  WebGPU API or adapter means WASM only.
- `loadTranscriber` tries the backends in order: `["webgpu", "wasm"]` when a graphics card is wanted, otherwise
  `["wasm"]`. A WebGPU failure records the error in `status.fellBack` and continues on WASM.
- `asrStatus()` returns `{ backend: "webgpu" | "wasm", model, fellBack }`; the settings panel's Download model button
  reports which engine actually ran and warns when the graphics card could not be used.
- `dtypeFor(backend, size)`: CPU (WASM) uses `q8`; graphics card keeps `encoder_model: "fp32"` + `decoder_model_merged:
  "q4"` for `tiny`/`base`/`small`, and `q4` for both encoder and decoder on `medium`/`turbo`.
- `vite.config.ts` plugin `bundleSpeechRuntime()` copies the `ort-wasm-simd-threaded*` files from
  `node_modules/onnxruntime-web/dist` into `public/ort/` (git-ignored) at build start; `localAsr.ts` sets
  `env.backends.onnx.wasm.wasmPaths` to `./ort/`. All variants are bundled because ONNX Runtime picks one at run time.
- `optimizeDeps.include` lists `@huggingface/transformers`; removing it can make Vite reload the page mid-download in
  dev. Importing Transformers.js is code-split into a separate `transformers-*.js` chunk.

## Models, sizes and cache

- First use needs internet unless the model is already cached: CPU ~40 / 75 / 240 / 940 / 1000 MB
  (`tiny`/`base`/`small`/`medium`/`turbo`); graphics card ~115 / 200 / 560 / 650 / 720 MB. Later uses are offline and
  cached across launches.
- `prepareModel(language, size, onProgress, engine)` loads/downloads without transcribing; the settings panel's
  "Download model" button, the `prepare` worker command and the benchmark use it.
- `turbo` (`large-v3-turbo`) is the most accurate model and runs about 20× faster on a graphics card than on the CPU
  (about 1.6 s vs 33 s for a 20 s clip on an RTX 4060 Ti, per `release-notes/v1.2.0.md`).
- The tray daemon preloads an already-downloaded model in the background: `preloadSpeechModel()` runs 2 s after start
  and again when `model.size`, `model.engine`, `model.language` or `enabled` changes in `updateConfig()`. The worker's
  `preload` command checks the file cache for the model's `config.json` first, so a missing model is not downloaded
  until the user asks for it or dictates.
- Deleting `%APPDATA%\ScribeHydra\models` forces a fresh download. The in-app workspace engine caches in Chromium Cache
  Storage; deleting `%APPDATA%\ScribeHydra` clears both.
- Model/tokenizer downloads come from Hugging Face; the model cache IPC allowlist in `electron/main.cjs` accepts
  `huggingface.co`, `hf.co` and `cdn-lfs.huggingface.co`.
- `npm run bench:asr` (`scripts/asr-benchmark.mjs <audio.wav> [sizes] [engines] [expected,words]`) starts the real app
  headlessly with a scratch profile for every size/engine pair and prints load time, transcribe time, the engine that
  actually ran and the transcript. It downloads several GB when asked for every model; delete the scratch profile
  after. `SCRIBEHYDRA_ASR_SIZE`, `SCRIBEHYDRA_ASR_ENGINE` and `SCRIBEHYDRA_ASR_LANGUAGE` select a single run.

## Tray dictation engine (`src/dictation/worker.ts`)

The hidden `dictation.html` renderer owns the microphone and the model; the main process drives it over IPC.

- `start` payload: `{ language, size, engine, inputDeviceId }`. It opens the chosen device exactly (falling back to
  the system default if it was unplugged) and starts `MediaRecorder` (`audio/webm;codecs=opus`, 64 kbps, 200 ms chunks).
- The stream stays open for `WARM_MS` (30 s) after a take, so a follow-up take starts recording immediately instead of
  losing its first words to `getUserMedia`. A device change or dead track opens a fresh stream; Esc closes it at once.
- `stop` returns `{ text, bytes }`; with `language: "auto"` a failed detection retries the take in English instead of
  dropping it.
- `prepare` downloads/loads a model; `preload` loads it only when `config.json` is already cached; `transcribe` is
  smoke-only (audio bytes handed over by the harness, e.g. the long-audio check); `cancel` aborts the capture.
- `selftest` checks the file cache, records ~0.7 s from the (fake in smoke) microphone, checks the warm stream and
  reports whether `prepareModel` is present.
- File cache: `dictation:model-cache:read/write` in `electron/main.cjs` backs the Cache-shaped adapter installed with
  `useAsrDiskCache`; files live under `%APPDATA%\ScribeHydra\models\<host>\<repo path>`.

## Long audio: chunking and merging (`src/lib/localAsr.ts`)

Whisper's decoder only sees about 30 seconds at a time, so `transcribeAudio` splits longer audio into 25-second windows
with a 12-second overlap (`chunkAudio`) and stitches the transcripts with `mergeTranscripts`. The default five-minute
hands-free limit is about 23 windows.

- `CHUNK_SECONDS = 25`, `OVERLAP_SECONDS = 12`. Raising `CHUNK_SECONDS` past ~29 brings back the silent cutoff. The
  overlap is long on purpose: a cut inside a word can make Whisper skip twelve seconds, which only an overlap that long
  can recover. A measured 176 s take fills 14 windows and transcribes in about 33 s with `tiny` on the development
  machine (about five times faster than real time).
- Merging compares the overlap as letters and digits only (so "cut off", "cut-off" and "cutoff" line up). A match must
  cover at least three words so a shared "and the" cannot swallow real ones.
- An overlap of six words or more also matches when one word came back misheard, instead of repeating the phrase.
- When nothing matches, every word is kept: a repeat is easy to delete, a gap is not. A word spoken exactly across a
  boundary can still be split.
- Progress during a long take reads `Transcribing on this device… N of M`.

Tiny models mishear uncommon proper nouns. The dictionary is the intended correction path, but it is exact-phrase
whole-word matching, so ASR errors that change the phrase need a dictionary entry for the misheard form.
