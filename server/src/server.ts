import type { Server } from 'node:http';
import type express from 'express';
import { loadConfig, type AppConfig } from './config';
import { createLogger, type Logger } from './logger';
import { createRepositories } from './repositories';
import { createImageStore } from './storage';
import { buildRiskEngine } from './risk';
import { createTokenService } from './auth/tokens';
import { createApp } from './app';
import { createServices } from './services';
import type { AppDeps } from './deps';

export interface RunningServer {
  app: express.Express;
  config: AppConfig;
  logger: Logger;
  /** Actual bound port (resolves `port: 0` to the OS-assigned port). */
  port: number;
  url: string;
  close: () => Promise<void>;
}

/**
 * Boot the API (and the built web client when available) in-process. Used by
 * the standalone server entrypoint and embedded in the Electron desktop app.
 */
export async function startServer(overrides: Partial<AppConfig> = {}): Promise<RunningServer> {
  const config = loadConfig(overrides);
  const logger = createLogger(config.logLevel);

  if (!process.env.JWT_SECRET && !overrides.jwtSecret && !config.isProduction) {
    logger.warn(
      'JWT_SECRET is not set; using an ephemeral development secret. Sessions reset when the server restarts.',
    );
  }

  const deps: AppDeps = {
    config,
    logger,
    repos: await createRepositories(config),
    images: await createImageStore(config),
    riskEngine: buildRiskEngine(),
    tokens: createTokenService(config.jwtSecret, config.jwtTtlHours),
    now: () => new Date(),
  };

  const services = createServices(deps);
  const app = createApp(deps, services);

  if (config.seedDemo) {
    try {
      const result = await services.seed.seedDemo();
      if (result.created) logger.info('demo account created', { email: result.email });
    } catch (error) {
      logger.warn('demo seed failed', {
        error: error instanceof Error ? error.message : String(error),
      });
    }
  }

  const server = await new Promise<Server>((resolve, reject) => {
    const instance = config.host
      ? app.listen(config.port, config.host)
      : app.listen(config.port);
    instance.once('listening', () => resolve(instance));
    instance.once('error', (error) => reject(error));
  });

  const address = server.address();
  const port = typeof address === 'object' && address ? address.port : config.port;
  const listenHost = config.host ?? 'all interfaces';

  logger.info('CropCare Insight API listening', {
    host: listenHost,
    port,
    dataBackend: config.dataBackend,
    storageBackend: config.storageBackend,
    servingClient: config.serveClient,
    rulesetVersions: deps.riskEngine.versions(),
  });

  let closing: Promise<void> | null = null;
  const close = (): Promise<void> => {
    if (!closing) {
      closing = new Promise<void>((resolve, reject) => {
        server.close((error) => {
          if (error) reject(error);
          else resolve();
        });
        // Embedded clients keep connections alive; end them so shutdown is prompt.
        server.closeAllConnections();
      });
    }
    return closing;
  };

  const urlHost = config.host === '127.0.0.1' ? '127.0.0.1' : 'localhost';
  return { app, config, logger, port, url: `http://${urlHost}:${port}`, close };
}
