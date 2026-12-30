import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// Served at the root of the custom domain stc.lindjo.no (GitHub Pages custom domain).
// VITE_BASE overrides it, e.g. "/shop-titans-companion/" to serve from the github.io project path.
const base = process.env.VITE_BASE ?? "/";

export default defineConfig({
  base,
  plugins: [react()],
});
