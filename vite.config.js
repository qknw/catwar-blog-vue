import { defineConfig } from 'vite';
import vue from '@vitejs/plugin-vue';

export default defineConfig({
    base: '/catwar-blog-vue/',
    plugins: [vue()],
  server: {
    open: true
  }
});
