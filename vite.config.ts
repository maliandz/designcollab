import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// The app needs the Worker for auth, D1 and R2. During UI development,
// run it with `npm run dev:worker` and Vite forwards these routes to it.
const worker = 'http://127.0.0.1:8787';

export default defineConfig({
  plugins: [react()],
  server: {
    host: '127.0.0.1',
    port: 5173,
    proxy: {
      '/api': worker,
      '/auth': worker,
    },
  },
});
