import './config/env'; // must be first — loads dotenv before any other import reads process.env
import http from 'http';
import { Server as SocketServer } from 'socket.io';
import app from './app';
import { PORT, CORS_ORIGIN } from './config/env';
import logger, { shutdown as shutdownLogfire } from './config/logger';
import prisma from './config/database';
import registerSocketHandlers from './sockets';
import { startOverdueWatcher } from './services/safeDateService';
import { startBoostWatcher } from './services/boostService';

const httpServer = http.createServer(app);

const io = new SocketServer(httpServer, {
  cors: { origin: CORS_ORIGIN, methods: ['GET', 'POST'] },
});

registerSocketHandlers(io);
startOverdueWatcher();
startBoostWatcher();

httpServer.listen(PORT, () => {
  logger.info(`Server running on http://localhost:${PORT}`);
});

const shutdown = async (signal: string): Promise<void> => {
  logger.info(`${signal} received — shutting down`);
  httpServer.close(async () => {
    await prisma.$disconnect();
    logger.info('Database disconnected');
    await shutdownLogfire();
    process.exit(0);
  });
};

process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT',  () => shutdown('SIGINT'));
