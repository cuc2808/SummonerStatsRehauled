import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

// Browseren kalder /api/auth; Vite videresender til backendens /auth.
const apiProxy = {
  "/api": {
    target: "http://localhost:7070",
    changeOrigin: true,
    rewrite: (path) => path.replace(/^\/api(?=\/|$)/, ""),
  },
};

export default defineConfig({
  plugins: [react()],
  server: { proxy: apiProxy },
  preview: { proxy: apiProxy },
});
