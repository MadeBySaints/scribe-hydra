import { copyFileSync, existsSync, mkdirSync, readdirSync } from "node:fs";
import { defineConfig, type Plugin } from "vite";
import react from "@vitejs/plugin-react";

// The speech runtime's WebAssembly files ship inside the app so nothing is fetched
// from a CDN. They are copied from node_modules into public/ort (ignored by Git),
// and Vite then carries public/ into dist/.
function bundleSpeechRuntime(): Plugin {
  const source = "node_modules/onnxruntime-web/dist";
  return {
    name: "bundle-speech-runtime",
    buildStart() {
      if (!existsSync(source)) throw new Error(`Missing ${source}. Run npm install.`);
      mkdirSync("public/ort", { recursive: true });
      // The runtime picks a variant by what the browser supports (graphics card,
      // plain CPU, or the two stack-switching builds), so every variant is bundled.
      for (const file of readdirSync(source)) {
        if (/^ort-wasm-simd-threaded.*\.(mjs|wasm)$/.test(file)) copyFileSync(`${source}/${file}`, `public/ort/${file}`);
      }
    },
  };
}

export default defineConfig({
  plugins: [react(), bundleSpeechRuntime()],
  base: "./",
  optimizeDeps: {
    include: ["@huggingface/transformers"],
  },
  build: {
    rollupOptions: {
      input: {
        main: "index.html",
        dictation: "dictation.html",
        pill: "pill.html",
        settings: "settings.html",
      },
    },
  },
  server: {
    host: "127.0.0.1",
    port: 5173,
  },
});
