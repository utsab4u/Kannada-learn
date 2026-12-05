import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  // Relative asset URLs so the same build works at / and at a sub-path (GitHub Pages: /Kannada-learn/).
  base: './',
});
