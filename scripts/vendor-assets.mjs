// Copy the on-device OCR and embedding assets into public/vendor so the browser loads everything from our own origin:
// no CDN, no third party at runtime. Runs after `npm install` (postinstall), so Vercel builds get them too.
// The model files come from the local Transformers.js cache or, once, from Hugging Face at the pinned revision.
import { copyFile, mkdir, readdir, stat, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";

const OUT = "public/vendor";
const MODEL = "Xenova/all-MiniLM-L6-v2";
const REVISION = "751bff37182d3f1213fa05d7196b954e230abad9"; // keep in sync with core/embedding.ts (checked by test)
const MODEL_FILES = ["config.json", "tokenizer.json", "tokenizer_config.json", "onnx/model_quantized.onnx"];

const exists = (p) => stat(p).then(() => true, () => false);
async function copy(from, to) {
  await mkdir(dirname(to), { recursive: true });
  await copyFile(from, to);
}

// Transformers.js (self-contained build: it bundles onnxruntime-web) + the matching ONNX Runtime WASM files.
await copy("node_modules/@huggingface/transformers/dist/transformers.min.js", `${OUT}/transformers/transformers.min.js`);
for (const f of await readdir("node_modules/onnxruntime-web/dist")) {
  if (/^ort-wasm-simd-threaded(\.jsep|\.asyncify)?\.(mjs|wasm)$/.test(f)) await copy(`node_modules/onnxruntime-web/dist/${f}`, `${OUT}/ort/${f}`);
}

// Tesseract.js: library, worker, LSTM cores (the worker picks SIMD/relaxed-SIMD at runtime), English data.
await copy("node_modules/tesseract.js/dist/tesseract.esm.min.js", `${OUT}/tesseract/tesseract.esm.min.js`);
await copy("node_modules/tesseract.js/dist/worker.min.js", `${OUT}/tesseract/worker.min.js`);
for (const f of await readdir("node_modules/tesseract.js-core")) {
  if (/^tesseract-core.*lstm\.wasm\.js$/.test(f)) await copy(`node_modules/tesseract.js-core/${f}`, `${OUT}/tesseract/core/${f}`);
}
await copy("node_modules/@tesseract.js-data/eng/4.0.0_best_int/eng.traineddata.gz", `${OUT}/tesseract/lang/eng.traineddata.gz`);

// pdf.js for EOB PDFs (text layer first, OCR of rendered pages otherwise).
await copy("node_modules/pdfjs-dist/build/pdf.min.mjs", `${OUT}/pdfjs/pdf.min.mjs`);
await copy("node_modules/pdfjs-dist/build/pdf.worker.min.mjs", `${OUT}/pdfjs/pdf.worker.min.mjs`);

// Model files (served as /vendor/models/<model>/... — Transformers.js localModelPath).
for (const file of MODEL_FILES) {
  const to = `${OUT}/models/${MODEL}/${file}`;
  if (await exists(to)) continue;
  const cached = join("node_modules/.cache/transformers", MODEL, file);
  if (await exists(cached)) {
    await copy(cached, to);
    continue;
  }
  try {
    const res = await fetch(`https://huggingface.co/${MODEL}/resolve/${REVISION}/${file}`);
    if (!res.ok) throw new Error(`${res.status}`);
    await mkdir(dirname(to), { recursive: true });
    await writeFile(to, Buffer.from(await res.arrayBuffer()));
  } catch (e) {
    // Don't fail `npm install` offline; scanning and FAQ search just won't work until this succeeds.
    console.warn(`vendor-assets: could not get ${file} (${e.message}). Re-run: node scripts/vendor-assets.mjs`);
  }
}
console.log("vendor-assets: on-device OCR and embedding assets ready in public/vendor");
