import { createServer } from 'node:http';
import mongoose from 'mongoose';
import app from './app.js';
import { validateEnvironment, getClientOrigins } from './config/env.js';
import { initSocket } from './sockets/index.js';

const httpServer = createServer(app);
const io = initSocket(httpServer, getClientOrigins());
let shuttingDown = false;

export async function shutdown(exitCode = 0) {
  if (shuttingDown) return;
  shuttingDown = true;
  try {
    await new Promise((resolve) => io.close(resolve));
    if (httpServer.listening) {
      await new Promise((resolve, reject) => {
        httpServer.close((error) => error ? reject(error) : resolve());
      });
    }
    await mongoose.disconnect();
    process.exitCode = exitCode;
  } catch {
    console.error('Graceful shutdown failed');
    process.exitCode = 1;
  }
}

async function startServer() {
  try {
    validateEnvironment();
    await mongoose.connect(process.env.MONGO_URI);
    const port = Number(process.env.PORT);
    await new Promise((resolve, reject) => {
      httpServer.once('error', reject);
      httpServer.listen(port, resolve);
    });
    console.info(`Server listening on port ${port}`);
  } catch (error) {
    if (error?.message?.startsWith('Missing required environment variable names:')) {
      console.error(error.message);
    } else if (error?.message?.startsWith('JWT_SECRET must be')) {
      console.error(error.message);
    } else {
      console.error('Server startup failed');
    }
    await shutdown(1);
  }
}

process.on('SIGTERM', () => shutdown(0));
process.on('SIGINT', () => shutdown(0));
process.on('unhandledRejection', () => {
  console.error('Unhandled promise rejection; shutting down');
  shutdown(1);
});
process.on('uncaughtException', () => {
  console.error('Uncaught exception; shutting down');
  shutdown(1);
});

startServer();
