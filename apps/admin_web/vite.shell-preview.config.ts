import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import path from 'path';

export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: [
      { find: /^\.\.\/lib\/AuthContext$/, replacement: path.resolve(__dirname, 'src/lib/AuthContext.preview.tsx') },
      { find: /^\.\/lib\/AuthContext$/, replacement: path.resolve(__dirname, 'src/lib/AuthContext.preview.tsx') },
      { find: /^@\/lib\/AuthContext$/, replacement: path.resolve(__dirname, 'src/lib/AuthContext.preview.tsx') },
      { find: /^@\/(.*)$/, replacement: path.resolve(__dirname, 'src/$1') },
    ],
    dedupe: ['react', 'react-dom', 'react-is', 'tslib', 'use-sync-external-store'],
  },
  optimizeDeps: {
    include: ['@supabase/supabase-js', 'react-i18next', 'i18next'],
  },
});
