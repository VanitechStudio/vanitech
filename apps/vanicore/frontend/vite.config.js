import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
export default defineConfig({
    plugins: [react()],
    preview: {
        allowedHosts: ["vanicore.vanitech.pro", "localhost", "127.0.0.1"],
        proxy: {
            "/api": {
                target: "http://vanicore-backend:8000",
                changeOrigin: true,
            },
        },
    },
});
