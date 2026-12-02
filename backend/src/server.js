import app from './app.js';
import env from './config/env.js';
import { connectDB } from './config/db.js';

const startServer = async () => {
  try {
    await connectDB();
    console.info(`MongoDB connected (${env.mongodbUri.replace(/\/\/.*@/, '//***@')})`);
    app.listen(env.port, () => {
      console.info(`CampusConnect API running on port ${env.port} [${env.nodeEnv}]`);
    });
  } catch (err) {
    console.error('Failed to start CampusConnect server:', err);
    process.exit(1);
  }
};

startServer();
