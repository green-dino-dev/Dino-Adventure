import { defineConfig } from 'vite';

// base: './' 让构建产物使用相对路径，可部署在任意域名或子目录（GitHub Pages / Cloudflare Pages 等）。
export default defineConfig({
  base: './',
  server: {
    host: '127.0.0.1',
    port: 5173,
  },
  preview: {
    host: '127.0.0.1',
    port: 4173,
  },
  build: {
    outDir: 'dist',
    assetsDir: 'assets',
    sourcemap: false,
    target: 'es2020',
  },
});
