import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  // Repo-name independent: GitHub Pages serves project sites from /<repo-name>/
  // Override with VITE_BASE_PATH for sub-apps like /<repo-name>/dev/
  base:
    process.env.VITE_BASE_PATH ||
    (process.env.GITHUB_ACTIONS ? `/${process.env.GITHUB_REPOSITORY?.split('/')[1] ?? ''}/` : '/'),
  plugins: [react()],
  build: {
    rollupOptions: {
      output: {
        manualChunks: {
          react: ['react', 'react-dom'],
          icons: ['lucide-react'],
          qr: ['qrcode'],
        },
      },
    },
  },
});
