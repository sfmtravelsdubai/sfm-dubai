import { copyFileSync } from "node:fs";
import { resolve } from "node:path";
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// dist/404.html = the app itself. FastAPI (StaticFiles html=True) and most static hosts serve it, with status 404,
// for any unknown URL; the app then shows its "page not found" view.
const notFoundPage = {
  name: "copy-404",
  closeBundle() { copyFileSync(resolve("dist/index.html"), resolve("dist/404.html")); },
};

export default defineConfig({ plugins: [react(), notFoundPage], server: { proxy: { "/api": "http://127.0.0.1:8000" } } });
