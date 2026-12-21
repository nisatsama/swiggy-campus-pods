import 'dotenv/config';
import express, { NextFunction, Request, Response } from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { createServer as createViteServer } from 'vite';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const HOST = '0.0.0.0';
const isProd = process.env.NODE_ENV === 'production';

async function startServer(): Promise<void> {
  const app = express();
  app.disable('x-powered-by');
  app.use(express.json({ limit: '1mb' }));

  // Lightweight health endpoint for server readiness checks (no secrets exposed)
  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({
      ok: true,
      service: 'swiggy-campus-pods-demo',
      mode: isProd ? 'production' : 'development',
      timestamp: new Date().toISOString(),
    });
  });

  // Ensure unknown /api/* requests always return structured JSON 404
  app.use('/api', (_req: Request, res: Response) => {
    res.status(404).json({
      ok: false,
      error: 'API endpoint not found.',
    });
  });

  if (!isProd) {
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        // Preserve AI Studio HMR and watch behavior
        hmr: process.env.DISABLE_HMR !== 'true',
        watch: process.env.DISABLE_HMR === 'true' ? null : {},
      },
      appType: 'spa',
    });

    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    const indexPath = path.resolve(distDir, 'index.html');

    if (!fs.existsSync(distDir) || !fs.existsSync(indexPath)) {
      throw new Error('Production build not found. Run "npm run build" before starting in production mode.');
    }

    // Serves bundled assets plus unbundled src/assets copied by vite.config.ts
    app.use(express.static(distDir, { index: false }));

    // Safe SPA fallback confined strictly inside distDir
    app.get('*', (req: Request, res: Response, next: NextFunction) => {
      if (req.path.startsWith('/api')) {
        next();
        return;
      }
      const requested = path.resolve(distDir, '.' + req.path);
      if (requested.startsWith(distDir + path.sep) && fs.existsSync(requested) && fs.statSync(requested).isFile()) {
        res.sendFile(requested);
        return;
      }
      res.sendFile(indexPath);
    });
  }

  // Centralized error handler — avoids leaking stack traces to clients
  app.use((err: Error, _req: Request, res: Response, _next: NextFunction) => {
    console.error('[server] Unhandled error:', err.message);
    if (res.headersSent) return;
    res.status(500).json({
      ok: false,
      error: 'Internal server error.',
    });
  });

  app.listen(PORT, HOST, () => {
    console.log(`[server] Swiggy Campus Pods listening on http://${HOST}:${PORT} (${isProd ? 'production' : 'development'})`);
  });
}

startServer().catch((err: unknown) => {
  console.error('[server] Failed to start:', err instanceof Error ? err.message : String(err));
  process.exit(1);
});
