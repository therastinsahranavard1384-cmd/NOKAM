import react from '@vitejs/plugin-react';
import path from 'path';
import {defineConfig, type HtmlTagDescriptor, type Plugin} from 'vite';

const nokamHeroPreloadPlugin = (): Plugin => ({
  name: 'nokam-hero-preload',
  transformIndexHtml: {
    order: 'post',
    handler(_html, ctx) {
      let desktopHref: string | null = null;
      let mobileHref: string | null = null;

      if (ctx.server) {
        desktopHref = '/src/assets/images/nokam_hero_packaging.webp';
        mobileHref = '/src/assets/images/nokam_hero_packaging_sm.webp';
      } else if (ctx.bundle) {
        for (const output of Object.values(ctx.bundle)) {
          if (output.type !== 'asset' || !output.fileName.endsWith('.webp')) {
            continue;
          }
          if (output.fileName.includes('nokam_hero_packaging_sm')) {
            mobileHref = `/${output.fileName}`;
          } else if (output.fileName.includes('nokam_hero_packaging')) {
            desktopHref = `/${output.fileName}`;
          }
        }
      }

      const tags: HtmlTagDescriptor[] = [];
      if (mobileHref) {
        tags.push({
          tag: 'link',
          attrs: {
            rel: 'preload',
            as: 'image',
            href: mobileHref,
            type: 'image/webp',
            media: '(max-width: 767px)',
            fetchpriority: 'high',
          },
          injectTo: 'head',
        });
      }
      if (desktopHref) {
        tags.push({
          tag: 'link',
          attrs: {
            rel: 'preload',
            as: 'image',
            href: desktopHref,
            type: 'image/webp',
            media: '(min-width: 768px)',
            fetchpriority: 'high',
          },
          injectTo: 'head',
        });
      }

      return tags;
    },
  },
});

export default defineConfig(({command, mode}) => {
  if (command === 'build' && mode === 'production') {
    process.env.NODE_ENV = 'production';
  }
  return {
    plugins: [react(), nokamHeroPreloadPlugin()],
    resolve: {
      alias: {
        '@': path.resolve(import.meta.dirname, '.'),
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
