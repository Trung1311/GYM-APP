import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

export default defineConfig({
  // Đường dẫn tương đối để chạy được ở mọi nơi: Vercel, Render, GitHub Pages...
  base: './',
  plugins: [react()],
});
