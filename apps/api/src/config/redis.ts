/**
 * Redis Configuration
 *
 * Redis client for caching, sessions, and job queues
 */

import Redis from 'ioredis';
import { config } from './index';
import { logger } from '../utils/logger';

// Create Redis client
export const redis = new Redis(config.redis.url, {
  maxRetriesPerRequest: 3,
  retryStrategy: (times) => {
    const delay = Math.min(times * 50, 2000);
    return delay;
  },
});

// Event listeners
redis.on('connect', () => {
  logger.info('Redis connected');
});

redis.on('error', (error) => {
  logger.error('Redis error:', error);
});

redis.on('reconnecting', () => {
  logger.warn('Redis reconnecting...');
});

// Export for use throughout the application
export default redis;
