import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

const api = "http://127.0.0.1:8000";

export default defineConfig({
  plugins: [react(), tailwindcss()],
  // Keeps fonts as files, which the strict content security policy requires.
  build: { assetsInlineLimit: 0 },
  server: { port: 5173, strictPort: true, proxy: { "/api": api, "/uploads": api, "/sitemap.xml": { target: api, rewrite: () => "/api/sitemap.xml" } } },
});
