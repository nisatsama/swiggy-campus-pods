import 'dotenv/config';
import express, { NextFunction, Request, Response } from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { createServer as createViteServer } from 'vite';
import { createCatalogService } from './server/catalog/providerFactory';
import { ProviderError } from './server/catalog/types';
import { CUISINES } from './src/data/seedData';
import type { CatalogResponse, CatalogStatusInfo, CuisineType, MenuItem, Restaurant } from './src/types';
import { sanitizeMatchRequest } from './server/match/matcher';
import { runSmartMatch } from './server/match/geminiMatcher';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const HOST = '0.0.0.0';
const isProd = process.env.NODE_ENV === 'production';
const VALID_CUISINES = new Set<string>(CUISINES);

function queryString(value: unknown, maxLen = 120): string | undefined {
  if (typeof value !== 'string') return undefined;
  const trimmed = value.trim();
  return trimmed ? trimmed.slice(0, maxLen) : undefined;
}

async function startServer(): Promise<void> {
  const app = express();
  app.disable('x-powered-by');
  app.use(express.json({ limit: '1mb' }));

  const catalogService = createCatalogService();

  // Lightweight health endpoint for server readiness checks (no secrets exposed)
  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({
      ok: true,
      service: 'swiggy-campus-pods-demo',
      mode: isProd ? 'production' : 'development',
      timestamp: new Date().toISOString(),
    });
  });

  // Read-only catalog provider status (never returns tokens or credentials)
  app.get('/api/catalog/status', async (_req: Request, res: Response) => {
    try {
      const status = await catalogService.getStatus();
      const body: CatalogResponse<CatalogStatusInfo> = {
        success: true,
        source: status.source,
        data: status,
      };
      res.json(body);
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Unable to determine catalog status.';
      res.status(500).json({
        success: false,
        source: 'demo_fallback',
        data: null,
        error: message,
      });
    }
  });

  // Read-only restaurant search/listing
  app.get('/api/catalog/restaurants', async (req: Request, res: Response) => {
    try {
      const query = queryString(req.query.query, 100);
      const cuisineParam = queryString(req.query.cuisine, 40);
      const cuisine: CuisineType | 'All' | undefined =
        cuisineParam === 'All'
          ? 'All'
          : cuisineParam && VALID_CUISINES.has(cuisineParam)
          ? (cuisineParam as CuisineType)
          : undefined;
      const vegOnly = req.query.vegOnly === 'true' || req.query.vegOnly === '1';
      const nextOffset = queryString(req.query.nextOffset, 120);
      const rawPage = Number(req.query.page);
      const page = Number.isFinite(rawPage) && rawPage > 0 ? Math.floor(rawPage) : undefined;

      const result = await catalogService.getRestaurants({
        query,
        cuisine,
        vegOnly,
        page,
        nextOffset,
      });

      const body: CatalogResponse<Restaurant[]> = {
        success: true,
        source: result.source,
        data: result.data,
        ...(result.pagination ? { meta: result.pagination } : {}),
        ...(result.error ? { error: result.error } : {}),
      };
      res.json(body);
    } catch (err: unknown) {
      const statusCode = err instanceof ProviderError ? err.statusCode : 500;
      const message = err instanceof Error ? err.message : 'Failed to load restaurants.';
      res.status(statusCode).json({
        success: false,
        source: 'demo_fallback',
        data: [],
        error: message,
      });
    }
  });

  // Read-only restaurant menu retrieval
  app.get('/api/catalog/restaurants/:id/menu', async (req: Request, res: Response) => {
    try {
      const restaurantId = queryString(req.params.id, 100);
      if (!restaurantId) {
        res.status(400).json({
          success: false,
          source: 'demo_fallback',
          data: null,
          error: 'Restaurant ID is required.',
        });
        return;
      }

      const query = queryString(req.query.query, 100);
      const vegOnly = req.query.vegOnly === 'true' || req.query.vegOnly === '1';
      const nextOffset = queryString(req.query.nextOffset, 120);

      const result = await catalogService.getRestaurantMenu({
        restaurantId,
        query,
        vegOnly,
        nextOffset,
      });

      const body: CatalogResponse<{ restaurant: Restaurant; items: MenuItem[] }> = {
        success: true,
        source: result.source,
        data: result.data,
        ...(result.pagination ? { meta: result.pagination } : {}),
        ...(result.error ? { error: result.error } : {}),
      };
      res.json(body);
    } catch (err: unknown) {
      const statusCode = err instanceof ProviderError ? err.statusCode : 500;
      const message = err instanceof Error ? err.message : 'Failed to load restaurant menu.';
      res.status(statusCode).json({
        success: false,
        source: 'demo_fallback',
        data: null,
        error: message,
      });
    }
  });

  // Smart Match: Gemini-powered grounded matching over current catalogue + supplied pods
  app.post('/api/match', async (req: Request, res: Response) => {
    try {
      const sanitized = sanitizeMatchRequest(req.body);
      if (!sanitized.ok) {
        res.status(400).json({
          success: false,
          error: sanitized.error,
        });
        return;
      }

      const catalogResult = await catalogService.getRestaurants({});
      const result = await runSmartMatch(sanitized.data, catalogResult.data, catalogResult.source);
      res.json(result);
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Smart Match failed unexpectedly.';
      console.error('[smart-match] Endpoint error:', message);
      res.status(500).json({
        success: false,
        error: 'Unable to run Smart Match right now. Please try again.',
      });
    }
  });

  // Ensure unknown /api/* requests always return structured JSON 404
  app.use('/api', (_req: Request, res: Response) => {
    res.status(404).json({
      success: false,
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
