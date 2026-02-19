// vite.config.ts — add this proxy block so frontend /api calls reach FastAPI on port 3000
// REPLACE your existing vite.config.ts with this file

import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import path from "path";
import runtimeErrorOverlay from "@replit/vite-plugin-runtime-error-modal";
import { metaImagesPlugin } from "./vite-plugin-meta-images";

export default defineConfig({
  plugins: [
    react(),
    runtimeErrorOverlay(),
    metaImagesPlugin(),
  ],
  resolve: {
    alias: {
      "@":        path.resolve(import.meta.dirname, "frontend", "src"),
      "@shared":  path.resolve(import.meta.dirname, "shared"),
      "@assets":  path.resolve(import.meta.dirname, "attached_assets"),
    },
  },
  root: path.resolve(import.meta.dirname, "frontend"),
  build: {
    outDir: path.resolve(import.meta.dirname, "dist/public"),
    emptyOutDir: true,
  },
  server: {
    host: "0.0.0.0",
    allowedHosts: true,
    // ─── THIS IS THE NEW PART ───────────────────────────────────────
    // Forwards all /api requests from Vite dev server → FastAPI on port 3000
    proxy: {
      "/api": {
        target: "http://localhost:8000",
        changeOrigin: true,
      },
    },
    // ────────────────────────────────────────────────────────────────
  },
});