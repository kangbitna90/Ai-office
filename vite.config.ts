import { defineConfig } from 'vite';

export default defineConfig({
  base: './',
  build: {
    target: 'es2020',
    assetsInlineLimit: 0,
  },
  server: { port: 5000, strictPort: true },
  preview: { port: 4173, strictPort: true },
});
