import { startServer } from './server';

async function bootstrap(): Promise<void> {
  const running = await startServer();
  let stopping = false;

  const shutdown = async (signal: string) => {
    if (stopping) return;
    stopping = true;
    running.logger.info('shutting down', { signal });
    const forceExit = setTimeout(() => process.exit(1), 10_000);
    forceExit.unref();
    try {
      await running.close();
      clearTimeout(forceExit);
      process.exit(0);
    } catch (error) {
      // eslint-disable-next-line no-console
      console.error('Failed to shut down cleanly:', error);
      process.exit(1);
    }
  };

  process.on('SIGTERM', () => void shutdown('SIGTERM'));
  process.on('SIGINT', () => void shutdown('SIGINT'));
}

bootstrap().catch((error: unknown) => {
  // eslint-disable-next-line no-console
  console.error('Failed to start CropCare Insight:', error);
  process.exit(1);
});
