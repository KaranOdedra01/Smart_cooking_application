import mongoose from 'mongoose';

import type { AppLogger } from '../lib/logger';

export async function connectToDatabase(uri: string, logger: AppLogger): Promise<void> {
  mongoose.set('strictQuery', true);

  await mongoose.connect(uri, {
    serverSelectionTimeoutMS: 10_000,
    maxPoolSize: 10,
    autoIndex: process.env.NODE_ENV !== 'production',
  });

  logger.info(
    {
      host: mongoose.connection.host,
      database: mongoose.connection.name,
      readyState: mongoose.connection.readyState,
    },
    'MongoDB connection established',
  );
}

export function isDatabaseReady(): boolean {
  return mongoose.connection.readyState === 1;
}

export async function disconnectFromDatabase(): Promise<void> {
  if (mongoose.connection.readyState !== 0) {
    await mongoose.disconnect();
  }
}
