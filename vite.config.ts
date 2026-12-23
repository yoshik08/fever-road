import { defineConfig } from 'vite';

export default defineConfig({
  base: './',
  server: { open: false, host: '127.0.0.1' },
  preview: { open: false, host: '127.0.0.1' },
  build: { target: 'es2022', chunkSizeWarningLimit: 2000 },
});
