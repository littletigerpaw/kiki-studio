import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig({
  plugins: [react()],
  // Make sure the app and every @bstudio package share ONE copy of React
  resolve: { dedupe: ["react", "react-dom"] },
});
