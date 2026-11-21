import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import fs from 'fs';
import path from 'path';
import {defineConfig} from 'vite';

export default defineConfig(({command, mode}) => {
  if (command === 'build' && mode === 'production') {
    process.env.NODE_ENV = 'production';
  }
  return {
    plugins: [
      react(),
      tailwindcss(),
      // Copies unbundled production .webp files from src/assets/images/ into
      // dist/src/assets/images/, excluding Hero assets already bundled/hashed into dist/assets/.
      {
        name: 'copy-unbundled-src-assets',
        apply: 'build',
        closeBundle(error?: Error): void {
          if (error) {
            return;
          }
          const distDir = path.resolve(__dirname, 'dist');
          const srcImages = path.resolve(__dirname, 'src/assets/images');
          const distImages = path.resolve(distDir, 'src/assets/images');
          if (!fs.existsSync(distDir) || !fs.existsSync(srcImages)) {
            return;
          }
          const bundledHeroImages = new Set([
            'nokam_hero_packaging.webp',
            'nokam_hero_packaging_sm.webp',
          ]);
          const entries = fs.readdirSync(srcImages, {withFileTypes: true});
          const webpFiles = entries.filter(
            (entry) =>
              entry.isFile() &&
              path.extname(entry.name).toLowerCase() === '.webp' &&
              !bundledHeroImages.has(entry.name),
          );
          if (webpFiles.length === 0) {
            return;
          }
          fs.mkdirSync(distImages, {recursive: true});
          for (const file of webpFiles) {
            fs.copyFileSync(
              path.join(srcImages, file.name),
              path.join(distImages, file.name),
            );
          }
        },
      },
    ],
    resolve: {
      alias: {
        '@': path.resolve(__dirname, '.'),
      },
    },
    server: {
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      // Do not modify—file watching is disabled to prevent flickering during agent edits.
      hmr: process.env.DISABLE_HMR !== 'true',
      // Disable file watching when DISABLE_HMR is true to save CPU during agent edits.
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
  };
});
