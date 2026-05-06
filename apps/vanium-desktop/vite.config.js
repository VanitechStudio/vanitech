import { defineConfig } from "vite";

const desktopUrl = process.env.VANIUM_DESKTOP_URL ?? "";

export default defineConfig({
  clearScreen: false,
  server: {
    host: process.env.TAURI_DEV_HOST || "0.0.0.0",
    port: 1420,
    strictPort: true,
  },
  preview: {
    host: "0.0.0.0",
    port: 1420,
    strictPort: true,
  },
  define: {
    __VANIUM_DESKTOP_URL__: JSON.stringify(desktopUrl),
  },
});
