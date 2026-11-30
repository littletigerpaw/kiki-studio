import { fileURLToPath } from "node:url";
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

/**
 * "@design" is the design this app shows.
 * The export script sets BSTUDIO_DESIGN to a customer's design file;
 * without it, the app shows the built-in sample design.
 */
const design = process.env.BSTUDIO_DESIGN ?? fileURLToPath(new URL("./src/default-design.ts", import.meta.url));

export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: { "@design": design },
    dedupe: ["react", "react-dom"],
  },
  clearScreen: false, // keep Rust compiler output visible
  build: { target: "safari16", chunkSizeWarningLimit: 1000 },
});
