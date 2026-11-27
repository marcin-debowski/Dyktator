import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// Frontend w web/, build do dist/. W trybie dev Vite przekazuje /ws do serwera gry.
export default defineConfig({
  root: 'web',
  plugins: [react()],
  build: { outDir: '../dist', emptyOutDir: true },
  server: {
    host: true,
    port: 5173,
    proxy: { '/ws': { target: 'ws://localhost:3000', ws: true } },
  },
});
