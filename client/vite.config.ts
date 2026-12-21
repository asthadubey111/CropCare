import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

// The API is proxied during development so the browser always talks to one
// origin. Override with API_PROXY_TARGET when the API runs elsewhere.
const apiTarget = process.env.API_PROXY_TARGET ?? 'http://localhost:8080';

const proxy = {
  '/api': { target: apiTarget, changeOrigin: true },
  '/media': { target: apiTarget, changeOrigin: true },
};

export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    strictPort: true,
    proxy,
  },
  preview: {
    port: 4173,
    proxy,
  },
  build: {
    outDir: 'dist',
    sourcemap: false,
  },
});
