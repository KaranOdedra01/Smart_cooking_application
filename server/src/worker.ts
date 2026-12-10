import { loadEnvironment, type Environment } from './config/env';
import { connectToDatabase, disconnectFromDatabase } from './db/connection';
import { createLogger } from './lib/logger';
import { registerShutdownHandlers } from './lib/shutdown';

function failStartup(error: unknown): never {
  const message = error instanceof Error ? error.message : String(error);
  console.error('\n[smartcook-worker] Startup failed\n');
  console.error(message);
  console.error('');
  process.exit(1);
}

async function bootstrap(): Promise<void> {
  let environment: Environment;

  try {
    environment = loadEnvironment();
  } catch (error) {
    failStartup(error);
  }

  const logger = createLogger(environment.LOG_LEVEL);
  const keepAlive = setInterval(() => {
    logger.debug('worker heartbeat');
  }, 60_000);

  const shutdown = registerShutdownHandlers({
    logger,
    close: async () => {
      clearInterval(keepAlive);
      await disconnectFromDatabase();
    },
  });

  logger.info({ nodeEnv: environment.NODE_ENV }, 'worker bootstrapping');

  try {
    await connectToDatabase(environment.MONGODB_URI, logger);
    logger.info('worker ready; no background jobs are registered in M0');
  } catch (error) {
    logger.error({ err: error }, 'worker could not connect to MongoDB');
    if (environment.NODE_ENV === 'production') {
      await shutdown('database-unavailable', 1);
    }
  }
}

void bootstrap();
