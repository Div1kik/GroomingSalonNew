import { defineConfig } from 'vite';

// base '/GroomingSalonNew/' — для GitHub Pages (project site).
// Для сборок под APK/WebView (Capacitor, RuStore, Google Play) ставим переменную
// окружения CAP_BUILD=1 — тогда пути относительные ('./') и сборка работает из файлов.
export default defineConfig({
  base: process.env.CAP_BUILD ? './' : '/GroomingSalonNew/',
  server: {
    host: true,
    port: 5173,
    watch: {
      // нативная обёртка и тестовые артефакты не должны дёргать dev-сервер
      ignored: ['**/android/**', '**/test-output/**', '**/dist/**'],
    },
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
