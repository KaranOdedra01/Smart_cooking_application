import mongoose from 'mongoose';
import { MongoMemoryServer } from 'mongodb-memory-server';

let memoryServer: MongoMemoryServer | null = null;

export async function startTestDatabase(): Promise<void> {
  memoryServer = await MongoMemoryServer.create();
  await mongoose.connect(memoryServer.getUri(), { autoIndex: true });
  await Promise.all(Object.values(mongoose.models).map((model) => model.syncIndexes()));
}

export async function resetTestDatabase(): Promise<void> {
  const collections = await mongoose.connection.db?.collections();
  if (!collections) {
    return;
  }
  await Promise.all(collections.map((collection) => collection.deleteMany({})));
}

export async function stopTestDatabase(): Promise<void> {
  await mongoose.disconnect();
  if (memoryServer) {
    await memoryServer.stop();
    memoryServer = null;
  }
}
