import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  build: {
    rollupOptions: {
      output: {
        // Keep MUI in its own chunk so app code updates don't bust its cache.
        manualChunks: { mui: ['@mui/material', '@emotion/react', '@emotion/styled'], 'mui-grid': ['@mui/x-data-grid'] },
      },
    },
  },
});
