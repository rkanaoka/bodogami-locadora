import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import path from 'path';

const api = process.env.API_PROXY ?? 'http://127.0.0.1:3011';

export default defineConfig({
  plugins: [react()],
  resolve: { alias: { '@': path.resolve(__dirname, './src') } },
  server: {
    port: 5180,
    strictPort: true,
    proxy: {
      '/api': { target: api, rewrite: (p) => p.replace(/^\/api/, '') },
      '/uploads': { target: api },
    },
  },
});
