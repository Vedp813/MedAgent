import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  // core/ is shared with a future React Native app: platform-independent TypeScript only.
  {
    files: ["core/**/*.ts"],
    ignores: ["core/**/*.test.ts"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          patterns: [
            { group: ["next", "next/*", "react", "react/*", "react-dom", "react-dom/*"], message: "core/ must not depend on Next.js or React." },
            { group: ["node:*", "fs", "fs/*", "path", "crypto", "os", "child_process"], message: "core/ must not use Node-only modules." },
            { group: ["@/*", "../lib/*", "../app/*", "../components/*", "server-only"], message: "core/ must not import app code. Adapters go in lib/." },
            { group: ["@huggingface/*", "tesseract.js", "pdfjs-dist", "onnxruntime-*", "@supabase/*"], message: "Platform libraries belong in adapters (lib/web, lib/node), not core/." },
          ],
        },
      ],
      "no-restricted-globals": [
        "error",
        ...["window", "document", "navigator", "localStorage", "sessionStorage", "Worker", "HTMLCanvasElement", "OffscreenCanvas", "process", "Buffer", "__dirname"].map((name) => ({
          name,
          message: "core/ must run on web, Node and React Native — use an adapter instead.",
        })),
      ],
    },
  },
  // Override default ignores of eslint-config-next.
  globalIgnores([
    // Default ignores of eslint-config-next:
    ".next/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
    // Third-party minified assets copied by scripts/vendor-assets.mjs.
    "public/vendor/**",
  ]),
]);

export default eslintConfig;
