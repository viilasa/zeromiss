import { fileURLToPath } from 'node:url';
import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig, loadEnv } from 'vite';

const envDir = fileURLToPath(new URL('../..', import.meta.url));

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, envDir, 'VITE_');
  // Used for absolute URLs in index.html (canonical, Open Graph). Set on Vercel.
  process.env.VITE_SITE_URL = (env.VITE_SITE_URL || 'http://localhost:5173').replace(/\/$/, '');
  return {
    envDir,
    plugins: [react(), tailwindcss()],
    server: { port: 5173 },
  };
});
