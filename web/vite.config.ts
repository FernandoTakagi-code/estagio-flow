import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, '.', '');
  return {
    plugins: [react(), tailwindcss()],
    server: { port: 5173, strictPort: true, proxy: {
      '/api': { target: env.API_PROXY_TARGET || (mode === 'piloto' ? 'http://127.0.0.1:3004' : 'http://127.0.0.1:3000'), changeOrigin: false, rewrite: (path) => path.replace(/^\/api/, '') },
    } },
    build: { sourcemap: false, rolldownOptions: { input: ['index.html', 'radiologia.html'] } },
  };
});
