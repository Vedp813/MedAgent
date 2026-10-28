# core — platform-independent MedAgent logic

Shared by the Next.js web app today and a React Native (Expo) app later. **No imports from Next.js, React, React DOM,
browser APIs (window, document, canvas, Worker) or Node-only modules (fs, path, node:\*)** — ESLint enforces this
(`eslint.config.mjs`). Only `zod` and plain TypeScript. `fetch` is allowed (it exists in browsers, Node and RN).

| File | What |
|---|---|
| `adapters.ts` | `OcrEngine`, `Embedder` interfaces. Web: `lib/web/ocr.ts` (Tesseract.js + pdf.js), `lib/web/embedder.ts` (Transformers.js). RN later: ML Kit text recognition, onnxruntime-react-native with the same ONNX file. |
| `embedding.ts` | The pinned embedding config (model ID, revision, quantization, pooling, normalization, dims). Every embedder and `knowledge.vectors.json` must match it. |
| `vector.ts` | `VectorStore` interface + `InMemoryVectorStore` (cosine). Swap for pgvector later. |
| `plan.ts` | The user's plan (Zod schema + types). |
| `fields.ts` | OCR lines → plan fields with confidence (regex + embedding similarity). Needs only line text + confidence. |
| `knowledge/` | Knowledge base entries (JSON) + `knowledge.vectors.json` (built by `npm run build:kb`). |
| `knowledge.ts` | Entry types, template filling, retrieval. |
| `diagnose.ts` | The deterministic engine: `diagnose(plan, drug, quote, pharmacyPrices)`. |
| `api.ts` | Typed client for the Next.js API routes (`/api/plan`, `/api/knowledge/search`). |
| `fixtures/` | Test fixtures (diagnosis cases, fake OCR texts — no real PHI). |
