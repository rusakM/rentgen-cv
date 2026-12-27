import { fileURLToPath } from 'node:url';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

function rewriteApiPath(path: string): string {
  return path.replace(/^\/api/, '');
}

export default defineConfig({
  plugins: [react()],
  server: {
    port: 3000,
    proxy: {
      '/api': {
        target: 'http://localhost:8081/api/v1',
        changeOrigin: true,
        rewrite: rewriteApiPath,
      },
      '/socket.io': {
        target: 'http://localhost:8081',
        changeOrigin: true,
        ws: true,
      },
      '/cdn': {
        target: 'http://localhost',
        changeOrigin: true,
      },
    },
  },
  resolve: {
    alias: {
      '@shared': fileURLToPath(new URL('../shared', import.meta.url)),
      '@styles': fileURLToPath(new URL('./src/styles', import.meta.url)),
    },
  },
});
