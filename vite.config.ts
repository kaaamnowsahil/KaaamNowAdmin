import { fileURLToPath, URL } from 'node:url';

import react from '@vitejs/plugin-react';
import { defineConfig, loadEnv } from 'vite';

/** Used when a Vercel build has no .env.prod. Env still wins when it is set. */
const PRODUCTION_API_BASE_URL = 'https://kaaamnow-backend.vercel.app';

function apiBaseFor(mode: string) {
  if (mode === 'test') return 'http://api.test';
  const fromEnv = loadEnv(mode === 'development' ? 'dev' : mode, process.cwd(), 'KAAAMNOW_').KAAAMNOW_API_BASE_URL;
  if (fromEnv) return fromEnv;
  if (mode === 'prod' || mode === 'production') return PRODUCTION_API_BASE_URL;
  return undefined;
}

/** A production build must talk to the real backend over https. A missing URL
 * otherwise ships a bundle that retries session restore forever. */
function requireProductionApi(command: string, mode: string) {
  if (command !== 'build' || mode === 'dev' || mode === 'test') return;
  const url = apiBaseFor(mode) ?? '';
  if (!url.startsWith('https://')) {
    throw new Error(`KAAAMNOW_API_BASE_URL must be an https URL for a production build (got "${url}").`);
  }
}

export default defineConfig(({ command, mode }) => {
  requireProductionApi(command, mode);
  const apiBaseUrl = apiBaseFor(mode);

  return {
    envPrefix: 'KAAAMNOW_',
    // Served at kaaamnow.in/admin (proxied from the main site), so assets live under /admin/.
    base: '/admin/',
    build: { outDir: 'dist/admin' },
    plugins: [
      react(),
      {
        name: 'admin-base-redirect',
        configureServer(server) {
          server.middlewares.use((req, res, next) => {
            const path = (req.url ?? '').split('?')[0];
            if (path === '/' || path === '/admin') {
              res.statusCode = 302;
              res.setHeader('Location', '/admin/');
              res.end();
              return;
            }
            next();
          });
        },
      },
    ],
    resolve: {
      alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) },
    },
    server: { port: 5174 },
    define: {
      'import.meta.env.KAAAMNOW_API_BASE_URL': JSON.stringify(apiBaseUrl),
    },
  };
});
