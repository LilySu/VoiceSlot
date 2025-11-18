/**
 * VoiceSlot API Server - Entry Point
 *
 * This file initializes the server, connects to databases,
 * and starts listening for requests.
 */

import dotenv from 'dotenv';
import { createApp } from './app';
import { config } from './config';
import { logger } from './utils/logger';
import { prisma } from './config/database';
import { redis } from './config/redis';

// Load environment variables
dotenv.config();

/**
 * Start the server
 */
async function startServer() {
  try {
    // Test database connection
    logger.info('Connecting to database...');
    await prisma.$connect();
    logger.info('Database connected successfully');

    // Test Redis connection
    logger.info('Connecting to Redis...');
    await redis.ping();
    logger.info('Redis connected successfully');

    // Create Express app
    const app = createApp();

    // Start listening
    const PORT = config.server.port;
    app.listen(PORT, () => {
      logger.info(`🚀 VoiceSlot API Server v2.0`);
      logger.info(`   Environment: ${config.server.env}`);
      logger.info(`   Port: ${PORT}`);
      logger.info(`   URL: ${config.server.apiUrl}`);
      logger.info(`   Database: Connected`);
      logger.info(`   Redis: Connected`);
      logger.info('');
      logger.info('Server is ready to accept requests');
    });

    // Graceful shutdown
    process.on('SIGTERM', gracefulShutdown);
    process.on('SIGINT', gracefulShutdown);

  } catch (error) {
    logger.error('Failed to start server:', error);
    process.exit(1);
  }
}

/**
 * Gracefully shut down the server
 */
async function gracefulShutdown() {
  logger.info('Received shutdown signal, closing server gracefully...');

  try {
    // Disconnect from database
    await prisma.$disconnect();
    logger.info('Database disconnected');

    // Disconnect from Redis
    await redis.quit();
    logger.info('Redis disconnected');

    logger.info('Server shut down successfully');
    process.exit(0);
  } catch (error) {
    logger.error('Error during shutdown:', error);
    process.exit(1);
  }
}

// Start the server
startServer();
