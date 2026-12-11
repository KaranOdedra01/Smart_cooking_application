import { loadEnvironment } from '../config/env';
import { connectToDatabase, disconnectFromDatabase } from '../db/connection';
import { createLogger } from '../lib/logger';
import {
  ActiveSocietySelection,
  AuditLog,
  BootstrapState,
  Invitation,
  Session,
  Society,
  SocietyConfiguration,
  SocietyMembership,
  User,
} from '../models';

async function main(): Promise<void> {
  const environment = loadEnvironment();
  const logger = createLogger(environment.LOG_LEVEL);

  await connectToDatabase(environment.MONGODB_URI, logger);

  try {
    const models = [
      User,
      Session,
      Society,
      SocietyMembership,
      SocietyConfiguration,
      Invitation,
      AuditLog,
      ActiveSocietySelection,
      BootstrapState,
    ];
    for (const model of models) {
      await model.syncIndexes();
      logger.info({ collection: model.collection.name }, 'indexes synchronised');
    }
  } finally {
    await disconnectFromDatabase();
  }
}

void main().catch((error: unknown) => {
  console.error('[smartcook-api] index synchronisation failed');
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
