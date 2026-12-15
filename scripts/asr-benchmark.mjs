// Times every speech model on the CPU and on the graphics card, on one audio file.
//
//   npm run build
//   node scripts/asr-benchmark.mjs <audio.wav> [sizes] [engines] [expected,words]
//
// Example: node scripts/asr-benchmark.mjs speech.wav tiny,base,small cpu,gpu
//
// Each run starts the real app headlessly with a scratch profile (models download
// into it, not into your own %APPDATA%\ScribeHydra) and prints load time, transcribe
// time, the engine that actually ran and the transcript. Delete the scratch folder
// when you are done: it holds every model that was downloaded.

import { spawnSync } from "node:child_process";
import { createRequire } from "node:module";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const require = createRequire(import.meta.url);
const electron = require("electron");

const [file, sizeList = "tiny,base,small", engineList = "cpu,gpu", expected = ""] = process.argv.slice(2);
if (!file || !fs.existsSync(file)) {
  console.error("Usage: node scripts/asr-benchmark.mjs <audio.wav> [sizes] [engines] [expected,words]");
  process.exit(1);
}
const profile = process.env.SCRIBEHYDRA_BENCH_PROFILE || path.join(os.tmpdir(), "scribehydra-bench");
fs.mkdirSync(profile, { recursive: true });

const rows = [];
for (const size of sizeList.split(",")) {
  for (const engine of engineList.split(",")) {
    const run = spawnSync(electron, [".", `--user-data-dir=${profile}`], {
      encoding: "utf8",
      timeout: 40 * 60 * 1000,
      env: {
        ...process.env,
        SCRIBEHYDRA_SMOKE: "dictation",
        SCRIBEHYDRA_TRAY_ONLY: "1",
        SCRIBEHYDRA_ASR_AUDIO: path.resolve(file),
        SCRIBEHYDRA_ASR_EXPECT: expected,
        SCRIBEHYDRA_ASR_SIZE: size,
        SCRIBEHYDRA_ASR_ENGINE: engine,
      },
    });
    const line = String(run.stdout).split(/\r?\n/).find((entry) => entry.startsWith("SMOKE:"));
    let result = null;
    try {
      result = JSON.parse(line.slice(6)).longAsr ?? null;
    } catch {
      /* reported below */
    }
    if (!result) {
      const why = run.error?.message || (JSON.parse((line ?? "SMOKE:{}").slice(6) || "{}").error ?? "") || String(run.stderr).slice(-200) || `exit ${run.status}`;
      rows.push({ size, asked: engine, ran: "FAILED", load: "", transcribe: "", note: String(why).slice(0, 220) });
      continue;
    }
    rows.push({
      size,
      asked: engine,
      ran: result.engine?.backend ?? "?",
      load: `${(result.loadMs / 1000).toFixed(1)} s`,
      transcribe: `${(result.transcribeMs / 1000).toFixed(1)} s`,
      note: [result.engine?.fellBack ? `fell back: ${result.engine.fellBack.slice(0, 80)}` : "", result.missing?.length ? `missing: ${result.missing.join(" ")}` : "", `"${result.text.slice(0, 70)}"`]
        .filter(Boolean)
        .join(" | "),
    });
    console.log(rows[rows.length - 1]);
  }
}
console.table(rows);
