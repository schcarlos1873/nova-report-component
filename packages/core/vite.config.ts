/// <reference types="vitest/config" />
import { defineConfig } from "vite";

// `vite build`: ESM (index + register) para bundlers.
// `vite build --mode umd`: um arquivo só para <script> (registra o elemento e expõe `NovaReport`).
export default defineConfig(({ mode }) =>
  mode === "umd"
    ? {
        build: {
          emptyOutDir: false,
          sourcemap: true,
          lib: { entry: "src/umd.ts", name: "NovaReport", formats: ["umd"], fileName: () => "nova-report.umd.js" },
        },
      }
    : {
        build: {
          sourcemap: true,
          lib: { entry: { index: "src/index.ts", register: "src/register.ts" }, formats: ["es"] },
        },
        test: { environment: "happy-dom" },
      },
);
