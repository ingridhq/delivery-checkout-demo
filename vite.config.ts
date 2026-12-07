import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

const backendPort = process.env.SERVER_PORT || 3001;

export default defineConfig({
  plugins: [react()],
  server: {
    port: 3000,
    // Forwards /api/* to our demo backend (server/index.ts) so the browser can call it
    // without CORS. No secrets here - the private key lives only in the backend.
    proxy: {
      "/api": `http://localhost:${backendPort}`,
    },
  },
});
