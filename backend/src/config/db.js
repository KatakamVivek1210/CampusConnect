import mongoose from 'mongoose';
import env from './env.js';

export const connectDB = async (uri = env.mongodbUri) => {
  mongoose.set('strictQuery', true);
  const conn = await mongoose.connect(uri, {
    autoIndex: true,
    serverSelectionTimeoutMS: 10000,
  });
  return conn;
};

export const disconnectDB = async () => {
  await mongoose.disconnect();
};

/**
 * Executes fn inside a MongoDB transaction when running on a replica set / mongos,
 * and gracefully falls back to direct execution on standalone instances while still
 * keeping transactional semantics in replica-set environments (like Atlas & tests).
 */
export const withTransaction = async (fn) => {
  const session = await mongoose.startSession();
  try {
    let result;
    try {
      await session.withTransaction(async () => {
        result = await fn(session);
      });
    } catch (err) {
      const msg = String(err?.message || '');
      if (
        msg.includes('Transaction numbers are only allowed on a replica set') ||
        msg.includes('sessions are not supported')
      ) {
        result = await fn(null);
      } else {
        throw err;
      }
    }
    return result;
  } finally {
    await session.endSession();
  }
};
