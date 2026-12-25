import { resolve } from 'node:path';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  base: './',
  plugins: [react()],
  worker: {
    format: 'es',
  },
  build: {
    rollupOptions: {
      input: {
        main: resolve(__dirname, 'index.html'),
        plugin: resolve(__dirname, 'plugin.html'),
        workbench: resolve(__dirname, 'workbench.html'),
        ...Object.fromEntries(
          ['tools', 'pricing', 'rebate', 'eu-cost', 'workbench', 'reconcile', 'documents']
            .map((route) => [`tool-${route}`, resolve(__dirname, route, 'index.html')]),
        ),
      },
      output: {
        manualChunks(id) {
          if (id.includes('node_modules/three')) return 'three';
          if (id.includes('node_modules/lenis')) return 'lenis';
          return undefined;
        },
      },
    },
  },
  server: {
    port: 5174,
    open: false,
  },
});
