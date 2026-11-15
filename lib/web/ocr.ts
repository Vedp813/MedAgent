// Browser implementation of core's OcrEngine: Tesseract.js for images, pdf.js for PDFs. Fully on-device — the image
// or PDF is read into memory and never uploaded or stored. All engine files come from /vendor (same origin).
import type { OcrEngine, OcrLine } from "@/core/adapters";

type TLine = { text: string; confidence: number; bbox: OcrLine["bbox"] };
type TWorker = {
  recognize(image: HTMLCanvasElement, opts?: object, output?: object): Promise<{ data: { confidence: number; blocks: { paragraphs: { lines: TLine[] }[] }[] | null } }>;
  terminate(): Promise<void>;
};
type Tesseract = { createWorker(lang: string, oem: number, opts: object): Promise<TWorker> };
type PdfJs = {
  GlobalWorkerOptions: { workerSrc: string };
  getDocument(src: { data: Uint8Array }): { promise: Promise<PdfDoc> };
};
type PdfDoc = { numPages: number; getPage(n: number): Promise<PdfPage> };
type PdfPage = {
  getTextContent(): Promise<{ items: { str?: string; transform?: number[]; hasEOL?: boolean }[] }>;
  getViewport(o: { scale: number }): { width: number; height: number };
  render(o: { canvasContext: CanvasRenderingContext2D; viewport: unknown }): { promise: Promise<void> };
};

const MAX_PDF_PAGES = 30; // text layers are instant; the year-to-date summary is often on the last page
const MAX_OCR_PAGES = 4; // scanned pages take seconds each
const vendor = <T>(url: string) => import(/* webpackIgnore: true */ /* turbopackIgnore: true */ url) as Promise<T>;

// ---- image preprocessing ---------------------------------------------------------------------------------------

// EXIF orientation applied, scaled so text is big enough for OCR (small photos upscaled, huge ones reduced),
// grayscale, and contrast stretched between the 2nd and 98th percentile of brightness.
async function prepare(source: Blob | HTMLCanvasElement): Promise<HTMLCanvasElement> {
  const img = source instanceof HTMLCanvasElement ? source : await createImageBitmap(source, { imageOrientation: "from-image" });
  const long = Math.max(img.width, img.height);
  const scale = long < 1600 ? Math.min(2, 2400 / long) : long > 3200 ? 3200 / long : 1;
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(img.width * scale);
  canvas.height = Math.round(img.height * scale);
  const ctx = canvas.getContext("2d", { willReadFrequently: true })!;
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(img, 0, 0, canvas.width, canvas.height);

  const px = ctx.getImageData(0, 0, canvas.width, canvas.height);
  const d = px.data;
  const hist = new Uint32Array(256);
  for (let i = 0; i < d.length; i += 4) {
    const g = Math.round(0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2]);
    d[i] = g;
    hist[g]++;
  }
  const n = d.length / 4;
  let lo = 0;
  let hi = 255;
  for (let acc = 0; lo < 255 && (acc += hist[lo]) < n * 0.02; lo++);
  for (let acc = 0; hi > 0 && (acc += hist[hi]) < n * 0.02; hi--);
  const range = Math.max(1, hi - lo);
  for (let i = 0; i < d.length; i += 4) {
    const v = Math.max(0, Math.min(255, ((d[i] - lo) * 255) / range));
    d[i] = d[i + 1] = d[i + 2] = v;
  }
  ctx.putImageData(px, 0, 0);
  return canvas;
}

function rotate(src: HTMLCanvasElement, quarterTurns: number): HTMLCanvasElement {
  const c = document.createElement("canvas");
  const odd = quarterTurns % 2 === 1;
  c.width = odd ? src.height : src.width;
  c.height = odd ? src.width : src.height;
  const ctx = c.getContext("2d")!;
  ctx.translate(c.width / 2, c.height / 2);
  ctx.rotate((quarterTurns * Math.PI) / 2);
  ctx.drawImage(src, -src.width / 2, -src.height / 2);
  return c;
}

// ---- PDF text layer --------------------------------------------------------------------------------------------

type TextItem = { str?: string; transform?: number[] };
// Text items grouped into rows by their y position, left to right, top to bottom: a table row becomes one line.
function rowsOf(items: TextItem[]): { y: number; text: string }[] {
  const rows = new Map<number, { x: number; s: string }[]>();
  for (const i of items) {
    const y = Math.round(i.transform![5] / 3) * 3;
    rows.set(y, [...(rows.get(y) ?? []), { x: i.transform![4], s: i.str! }]);
  }
  return [...rows]
    .sort((a, b) => b[0] - a[0])
    .map(([y, row]) => ({ y, text: row.sort((a, b) => a.x - b.x).map((r) => r.s).join(" ").replace(/\s+/g, " ").trim() }));
}

// Every row of a text PDF, such as a plan's drug list (often 100–300 pages). Text layer only, on the device.
// Returns null when the PDF is a scan (no text layer): the user picks the tier by hand instead.
export async function readPdfRows(file: Blob, onProgress: (f: number) => void = () => {}, maxPages = 500): Promise<string[] | null> {
  const pdfjs = await vendor<PdfJs>("/vendor/pdfjs/pdf.min.mjs");
  pdfjs.GlobalWorkerOptions.workerSrc = "/vendor/pdfjs/pdf.worker.min.mjs";
  const doc = await pdfjs.getDocument({ data: new Uint8Array(await file.arrayBuffer()) }).promise;
  const pages = Math.min(doc.numPages, maxPages);
  const out: string[] = [];
  for (let n = 1; n <= pages; n++) {
    const items = (await (await doc.getPage(n)).getTextContent()).items.filter((i) => i.str?.trim() && i.transform);
    for (const r of rowsOf(items)) out.push(r.text);
    onProgress(n / pages);
  }
  return out.length > pages * 3 ? out : null;
}

// ---- engine ------------------------------------------------------------------------------------------------------

export function createWebOcr(): OcrEngine & { dispose(): Promise<void> } {
  let worker: Promise<TWorker> | null = null;
  let report: (f: number) => void = () => {};

  const getWorker = () =>
    (worker ??= vendor<Tesseract | { default: Tesseract }>("/vendor/tesseract/tesseract.esm.min.js").then((mod) =>
      ("default" in mod ? mod.default : mod).createWorker("eng", 1 /* LSTM only */, {
        workerPath: "/vendor/tesseract/worker.min.js",
        corePath: "/vendor/tesseract/core",
        langPath: "/vendor/tesseract/lang",
        gzip: true,
        workerBlobURL: false, // load the worker from our origin (CSP: worker-src 'self')
        logger: (m: { status: string; progress: number }) => m.status === "recognizing text" && report(m.progress),
      }),
    ));

  async function ocrCanvas(canvas: HTMLCanvasElement, onProgress: (f: number) => void): Promise<{ lines: OcrLine[]; confidence: number }> {
    report = onProgress;
    const w = await getWorker();
    const { data } = await w.recognize(canvas, {}, { blocks: true, text: false });
    const lines = (data.blocks ?? []).flatMap((b) => b.paragraphs.flatMap((p) => p.lines)).map((l) => ({
      text: l.text.replace(/\s+/g, " ").trim(),
      confidence: l.confidence / 100,
      bbox: l.bbox,
    }));
    return { lines: lines.filter((l) => l.text), confidence: data.confidence / 100 };
  }

  // Phone photos are often sideways. If the first pass reads poorly, try the other three orientations, keep the best.
  async function ocrImage(source: Blob | HTMLCanvasElement, onProgress: (f: number) => void): Promise<OcrLine[]> {
    const base = await prepare(source);
    let best = await ocrCanvas(base, (f) => onProgress(f * 0.7));
    if (best.confidence >= 0.6) return best.lines;
    for (const [attempt, turns] of [1, 3, 2].entries()) {
      const r = await ocrCanvas(rotate(base, turns), (f) => onProgress(0.7 + (attempt + f) * 0.1));
      if (r.confidence > best.confidence) best = r;
      if (best.confidence >= 0.6) break;
    }
    return best.lines;
  }

  async function ocrPdf(file: Blob, onProgress: (f: number) => void): Promise<{ lines: OcrLine[]; text: string }> {
    const pdfjs = await vendor<PdfJs>("/vendor/pdfjs/pdf.min.mjs");
    pdfjs.GlobalWorkerOptions.workerSrc = "/vendor/pdfjs/pdf.worker.min.mjs";
    const doc = await pdfjs.getDocument({ data: new Uint8Array(await file.arrayBuffer()) }).promise;
    const pages = Math.min(doc.numPages, MAX_PDF_PAGES);
    const lines: OcrLine[] = [];
    let text = "";
    let ocrPages = 0;
    for (let n = 1; n <= pages; n++) {
      const page = await doc.getPage(n);
      const step = (f: number) => onProgress((n - 1 + f) / pages);
      // A real text layer is exact: use it and skip OCR. Group text items into lines by their y position.
      const all = (await page.getTextContent()).items;
      const items = all.filter((i) => i.str?.trim() && i.transform);
      if (items.length > 5) {
        text += all.map((i) => (i.str ?? "") + (i.hasEOL ? "\n" : "")).join("") + "\n"; // same as unpdf (server parser)
        for (const { y, text } of rowsOf(items)) lines.push({ text, confidence: 1, bbox: { x0: 0, y0: -y, x1: 0, y1: -y } });
        step(1);
        continue;
      }
      // Scanned page: render it and OCR.
      if (++ocrPages > MAX_OCR_PAGES) continue;
      const viewport = page.getViewport({ scale: 2 });
      const canvas = document.createElement("canvas");
      canvas.width = viewport.width;
      canvas.height = viewport.height;
      await page.render({ canvasContext: canvas.getContext("2d")!, viewport }).promise;
      const ocr = await ocrImage(canvas, step);
      lines.push(...ocr);
      text += ocr.map((l) => l.text).join("\n") + "\n";
    }
    return { lines, text };
  }

  return {
    async recognize(image, onProgress = () => {}) {
      if (!(image instanceof Blob)) throw new Error("Web OCR expects a File or Blob");
      const result = image.type === "application/pdf" ? await ocrPdf(image, onProgress) : { lines: await ocrImage(image, onProgress) };
      onProgress(1);
      return result;
    },
    async dispose() {
      if (worker) await (await worker).terminate();
      worker = null;
    },
  };
}
