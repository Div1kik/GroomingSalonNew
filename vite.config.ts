import { defineConfig } from 'vite';

// base '/GroomingSalonNew/' — для GitHub Pages (project site).
// Для сборок под Яндекс Игры / VK / RuStore / Google Play WebView
// достаточно поменять base на './' (см. README).
export default defineConfig({
  base: '/GroomingSalonNew/',
  server: {
    host: true,
    port: 5173,
  },
  preview: {
    host: true,
    port: 4173,
  },
  build: {
    target: 'es2020',
    sourcemap: false,
    chunkSizeWarningLimit: 2500,
  },
});
