import { defineConfig } from 'vite';
import vue from '@vitejs/plugin-vue';
import { fileURLToPath, URL } from 'node:url';

const isElectron = process.env.VITE_BUILD_TARGET === 'electron';

export default defineConfig({
  base: isElectron ? './' : '/catwar-blog-vue/',
  plugins: [vue()],
  server: {
    open: true
  },
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
      'jquery': 'jquery/dist/jquery.min.js'   // ✅ правильный путь
    }
  },
  optimizeDeps: {
    include: ['jquery']
  }
});
