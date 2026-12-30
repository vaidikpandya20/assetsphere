import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    port: 5173,
    open: false,
    allowedHosts: ['.trycloudflare.com', '.ngrok-free.app', '.lhr.life', '.pinggy.link', '.pinggy.io'],
    proxy: {
      '/api': {
        target: 'http://127.0.0.1:5000',
        changeOrigin: true,
        secure: false,
        configure: (proxy) => {
          proxy.on('proxyReq', (proxyReq, req) => {
            const origin = req.headers.origin;
            if (origin && /^https:\/\/[a-z0-9.-]+\.(trycloudflare\.com|ngrok-free\.app|lhr\.life|pinggy\.link|pinggy\.io)$/.test(origin)) {
              proxyReq.setHeader('origin', 'http://localhost:5173');
            }
          });
        },
      },
    },
  },
});
