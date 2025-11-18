/**
 * Database Configuration
 *
 * Prisma client instance for database access
 */

import { PrismaClient } from '@prisma/client';
import { logger } from '../utils/logger';

// Create Prisma client with logging
export const prisma = new PrismaClient({
  log: [
    { level: 'warn', emit: 'event' },
    { level: 'error', emit: 'event' },
  ],
});

// Log database warnings
prisma.$on('warn', (e) => {
  logger.warn('Prisma warning:', e);
});

// Log database errors
prisma.$on('error', (e) => {
  logger.error('Prisma error:', e);
});

// Export for use throughout the application
export default prisma;
