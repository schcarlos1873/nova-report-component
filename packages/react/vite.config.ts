/// <reference types="vitest/config" />
import { defineConfig } from "vite";

export default defineConfig({
  build: {
    sourcemap: true,
    lib: { entry: "src/index.ts", formats: ["es"], fileName: () => "index.js" },
    rollupOptions: { external: [/^react($|\/)/, /^@nova-report\/core($|\/)/] },
  },
  test: { environment: "happy-dom" },
});
