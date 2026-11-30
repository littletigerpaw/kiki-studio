import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { desktopExport } from "./desktop-export.ts";

export default defineConfig({
  plugins: [react(), desktopExport()],
  // Make sure the app and every @bstudio package share ONE copy of React
  resolve: { dedupe: ["react", "react-dom"] },
});
