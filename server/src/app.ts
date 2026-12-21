import { randomUUID } from 'node:crypto';
import path from 'node:path';
import compression from 'compression';
import cors from 'cors';
import express from 'express';
import type { RequestHandler } from 'express';
import helmet from 'helmet';
import type { AppDeps } from './deps';
import type { Services } from './services';
import { createApiRouter } from './routes';
import { errorHandler, notFoundHandler } from './middleware/errorHandler';

export function createApp(deps: AppDeps, services: Services): express.Express {
  const { config, logger } = deps;
  const app = express();

  app.disable('x-powered-by');
  app.set('trust proxy', config.isProduction ? 1 : false);

  // Correlation id plus lightweight request logging.
  const observability: RequestHandler = (req, res, next) => {
    const requestId = req.header('x-request-id')?.slice(0, 100) || randomUUID();
    req.requestId = requestId;
    res.setHeader('x-request-id', requestId);

    const startedAt = Date.now();
    res.on('finish', () => {
      logger.info('request', {
        requestId,
        method: req.method,
        path: req.path,
        status: res.statusCode,
        durationMs: Date.now() - startedAt,
      });
    });
    next();
  };

  app.use(observability);

  app.use(
    helmet({
      contentSecurityPolicy: config.serveClient
        ? {
            directives: {
              defaultSrc: ["'self'"],
              baseUri: ["'self'"],
              objectSrc: ["'none'"],
              frameAncestors: ["'none'"],
              formAction: ["'self'"],
              scriptSrc: ["'self'"],
              styleSrc: ["'self'", "'unsafe-inline'"],
              imgSrc: ["'self'", 'data:', 'blob:', 'https:'],
              connectSrc: ["'self'"],
              fontSrc: ["'self'", 'data:'],
            },
          }
        : false,
      crossOriginResourcePolicy: { policy: 'same-site' },
      referrerPolicy: { policy: 'no-referrer' },
    }),
  );

  // Allow same-origin requests plus the configured development origins.
  app.use(
    cors((req, callback) => {
      const origin = req.header('origin');
      const selfOrigin = `${req.protocol}://${req.get('host') ?? ''}`;
      const allowed =
        !origin ||
        origin === selfOrigin ||
        config.corsOrigins.includes('*') ||
        config.corsOrigins.includes(origin);

      callback(null, {
        origin: allowed,
        methods: ['GET', 'POST', 'PATCH', 'DELETE', 'OPTIONS'],
        allowedHeaders: ['Content-Type', 'Authorization', 'X-Request-Id'],
        maxAge: 600,
      });
    }),
  );

  app.use(compression());
  app.use(
    express.json({ limit: Math.round(config.maxUploadBytes * 1.4) + 200_000 }),
  );

  if (config.storageBackend === 'local') {
    app.use(
      '/media',
      express.static(config.uploadDir, {
        index: false,
        dotfiles: 'deny',
        maxAge: '1h',
      }),
      (_req, res) => {
        res.status(404).json({
          error: { code: 'NOT_FOUND', message: 'Image not found.' },
        });
      },
    );
  }

  app.use('/api', createApiRouter(deps, services));

  if (config.serveClient) {
    app.use(
      '/assets',
      express.static(path.join(config.clientDist, 'assets'), {
        immutable: true,
        maxAge: '1y',
        index: false,
      }),
    );
    app.use(
      express.static(config.clientDist, {
        index: false,
        maxAge: '1h',
      }),
    );
    app.use((req, res, next) => {
      if (req.method !== 'GET' && req.method !== 'HEAD') return next();
      if (req.path.startsWith('/api') || req.path.startsWith('/media')) return next();
      res.setHeader('Cache-Control', 'no-store');
      res.sendFile(path.join(config.clientDist, 'index.html'));
      return undefined;
    });
  }

  app.use(notFoundHandler());
  app.use(errorHandler(logger));

  return app;
}
