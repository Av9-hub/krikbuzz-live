import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

export default defineConfig({
  server: {
    proxy: {
      "/ws": { target: "ws://127.0.0.1:4000", ws: true },
      "/api": "http://127.0.0.1:4000",
    },
  },
  plugins: [react(), tailwindcss()],
});
