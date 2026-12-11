import { createServer } from 'node:http';

import { createApp } from './app';
import { loadEnvironment, type Environment } from './config/env';
import { connectToDatabase, disconnectFromDatabase, isDatabaseReady } from './db/connection';
import { createLogger } from './lib/logger';
import { registerShutdownHandlers } from './lib/shutdown';

function failStartup(error: unknown): never {
  const message = error instanceof Error ? error.message : String(error);
  console.error('\n[smartcook-api] Startup failed\n');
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
  const app = createApp({
    logger,
    corsOrigins: environment.CORS_ORIGINS,
    isDatabaseReady,
    auth: {
      config: {
        accessTokenSecret: environment.AUTH_ACCESS_TOKEN_SECRET,
        refreshTokenPepper: environment.AUTH_REFRESH_TOKEN_PEPPER,
        issuer: environment.AUTH_JWT_ISSUER,
        audience: environment.AUTH_JWT_AUDIENCE,
        accessTokenTtlSeconds: environment.AUTH_ACCESS_TOKEN_TTL_SECONDS,
        refreshTokenTtlSeconds: environment.AUTH_REFRESH_TOKEN_TTL_SECONDS,
      },
      rateLimits: {
        windowMs: environment.AUTH_RATE_LIMIT_WINDOW_SECONDS * 1000,
        loginMax: environment.AUTH_LOGIN_RATE_LIMIT_MAX,
        registerMax: environment.AUTH_REGISTER_RATE_LIMIT_MAX,
      },
    },
    society: {
      config: {
        invitationTtlSeconds: environment.INVITATION_TTL_SECONDS,
        invitationTokenPepper: environment.AUTH_REFRESH_TOKEN_PEPPER,
        bootstrapToken: environment.SOCIETY_BOOTSTRAP_TOKEN ?? null,
      },
      rateLimits: {
        windowMs: environment.SOCIETY_RATE_LIMIT_WINDOW_SECONDS * 1000,
        inviteMax: environment.SOCIETY_INVITE_RATE_LIMIT_MAX,
      },
      exposeDevelopmentTokens: environment.NODE_ENV !== 'production',
    },
  });

  const server = createServer(app);
  const shutdown = registerShutdownHandlers({
    logger,
    close: async () => {
      await new Promise<void>((resolve, reject) => {
        server.close((error) => {
          if (error) {
            reject(error);
          } else {
            resolve();
          }
        });
      });
      await disconnectFromDatabase();
    },
  });

  server.on('error', (error) => {
    logger.fatal({ err: error }, 'HTTP server error');
    void shutdown('server-error', 1);
  });

  server.listen(environment.PORT, () => {
    logger.info(
      {
        port: environment.PORT,
        nodeEnv: environment.NODE_ENV,
        apiPrefix: '/api/v1',
      },
      'API listening',
    );
  });

  try {
    await connectToDatabase(environment.MONGODB_URI, logger);
  } catch (error) {
    logger.error({ err: error }, 'initial MongoDB connection failed; readiness will report down');
    if (environment.NODE_ENV === 'production') {
      await shutdown('database-unavailable', 1);
    }
  }
}

void bootstrap();
