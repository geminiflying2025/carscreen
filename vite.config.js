import { defineConfig } from 'vite';
import { resolve } from 'node:path';

export default defineConfig({
  base: '/',
  build: {
    outDir: 'dist',
    emptyOutDir: true,
    target: 'es2020',
    rollupOptions: {
      input: {
        main: resolve(__dirname, 'index.html'),
        starry: resolve(__dirname, 'starry/index.html'),
        christmas: resolve(__dirname, 'christmas/index.html'),
        aurora: resolve(__dirname, 'aurora/index.html'),
        jellyfish: resolve(__dirname, 'jellyfish/index.html'),
        fireworks: resolve(__dirname, 'fireworks/index.html'),
        sakura: resolve(__dirname, 'sakura/index.html'),
      },
    },
  },
});
