import type { AppLogger } from './logger';

export interface ShutdownOptions {
  logger: AppLogger;
  close: () => Promise<void>;
  timeoutMs?: number;
}

export type Shutdown = (signal: string, exitCode?: number) => Promise<void>;

export function registerShutdownHandlers({
  logger,
  close,
  timeoutMs = 10_000,
}: ShutdownOptions): Shutdown {
  let shuttingDown = false;

  const shutdown: Shutdown = async (signal, exitCode = 0) => {
    if (shuttingDown) {
      return;
    }

    shuttingDown = true;
    logger.info({ signal }, 'shutdown requested');

    const forceExit = setTimeout(() => {
      logger.error({ signal, timeoutMs }, 'graceful shutdown timed out; forcing exit');
      process.exit(1);
    }, timeoutMs);
    forceExit.unref();

    try {
      await close();
      clearTimeout(forceExit);
      logger.info({ signal }, 'shutdown complete');
      process.exit(exitCode);
    } catch (error) {
      clearTimeout(forceExit);
      logger.error({ err: error, signal }, 'shutdown failed');
      process.exit(1);
    }
  };

  process.once('SIGINT', () => {
    void shutdown('SIGINT');
  });
  process.once('SIGTERM', () => {
    void shutdown('SIGTERM');
  });

  return shutdown;
}
