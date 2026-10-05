import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

const path = (p: string) => fileURLToPath(new URL(p, import.meta.url));

export default defineConfig({
  resolve: {
    alias: {
      "@/": path("./"),
      // Tests run outside React Server Components, where "server-only" would throw.
      "server-only": path("./node_modules/server-only/empty.js"),
    },
  },
});
