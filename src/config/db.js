const mongoose = require('mongoose');

const connectDB = async () => {
  const uri = process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/secureconnect';
  try {
    const conn = await mongoose.connect(uri);
    console.log(`[database] MongoDB connected: ${conn.connection.host}/${conn.connection.name}`);
    return conn;
  } catch (err) {
    console.error(`[database] MongoDB connection error: ${err.message}`);
    process.exit(1);
  }
};

const disconnectDB = async () => {
  try {
    await mongoose.connection.close();
  } catch (err) {
    console.error(`[database] Error closing MongoDB connection: ${err.message}`);
  }
};

// Graceful shutdown handler
const registerGracefulShutdown = (server) => {
  const shutdown = async (signal) => {
    console.log(`\n[server] Received ${signal}. Starting graceful shutdown...`);
    if (server) {
      server.close(async () => {
        console.log('[server] HTTP & Socket.IO server closed');
        await disconnectDB();
        process.exit(0);
      });
    } else {
      await disconnectDB();
      process.exit(0);
    }
  };

  process.on('SIGINT', () => shutdown('SIGINT'));
  process.on('SIGTERM', () => shutdown('SIGTERM'));
};

module.exports = { connectDB, disconnectDB, registerGracefulShutdown };
