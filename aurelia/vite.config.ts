import react from '@vitejs/plugin-react';
import {defineConfig} from 'vite';

export default defineConfig({
  plugins: [react()],
  server: {
    host: '0.0.0.0',
    port: 3000,
    strictPort: true,
    // The sandbox preview proxy sends requests with a rotating sandbox hostname.
    // `__VITE_ADDITIONAL_SERVER_ALLOWED_HOSTS` (set by the platform) is appended by
    // Vite automatically; this only widens the allowlist for the preview domain.
    allowedHosts: process.env.BASE44_PREVIEW_MODE === '1' ? ['.base44-preview.app'] : [],
  },
});
