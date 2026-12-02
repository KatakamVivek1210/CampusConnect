import { MongoMemoryReplSet } from 'mongodb-memory-server';
import app from './app.js';
import env from './config/env.js';
import { connectDB, disconnectDB } from './config/db.js';
import { seedDatabase } from './seed/seed.js';

const startWithInMemoryMongo = async () => {
  console.info('Starting CampusConnect with embedded MongoDB replica set (dev:memory mode)...');
  const replSet = await MongoMemoryReplSet.create({
    replSet: { count: 1, storageEngine: 'wiredTiger' },
    instanceOpts: [{ launchTimeout: 30000 }],
  });
  const uri = replSet.getUri();
  await connectDB(uri);
  await seedDatabase();

  const server = app.listen(env.port, () => {
    console.info(`CampusConnect API running on http://localhost:${env.port} [dev:memory]`);
  });

  const shutdown = async () => {
    server.close();
    await disconnectDB();
    await replSet.stop();
    process.exit(0);
  };

  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
};

startWithInMemoryMongo().catch((err) => {
  console.error('Failed to start CampusConnect dev:memory server:', err);
  process.exit(1);
});
