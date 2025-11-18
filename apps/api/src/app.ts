/**
 * Express App Configuration
 *
 * This file sets up the Express application with middleware,
 * routes, and error handling.
 */

import express, { Application } from 'express';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';
import { config } from './config';
import { logger } from './utils/logger';

// Middleware
import { errorHandler } from './middleware/error-handler.middleware';
import { notFoundHandler } from './middleware/not-found.middleware';
import { authMiddleware } from './middleware/auth.middleware';
import { rateLimitMiddleware } from './middleware/rate-limit.middleware';

// Routes
import authRoutes from './routes/auth.routes';
import trainerRoutes from './routes/trainers.routes';
import appointmentRoutes from './routes/appointments.routes';
import availabilityRoutes from './routes/availability.routes';
import calendarRoutes from './routes/calendar.routes';
import ivrRoutes from './routes/ivr.routes';
import flowRoutes from './routes/flows.routes';
import callRoutes from './routes/calls.routes';
import twilioWebhookRoutes from './routes/webhooks/twilio.routes';
import calendarWebhookRoutes from './routes/webhooks/calendar.routes';

/**
 * Create and configure Express application
 */
export function createApp(): Application {
  const app = express();

  // ============================================================================
  // SECURITY & BASIC MIDDLEWARE
  // ============================================================================

  // Security headers
  app.use(helmet());

  // CORS
  app.use(cors({
    origin: config.server.corsOrigin,
    credentials: true,
  }));

  // Request parsing
  app.use(express.json({ limit: '10mb' }));
  app.use(express.urlencoded({ extended: true, limit: '10mb' }));

  // Logging
  if (config.server.env === 'development') {
    app.use(morgan('dev'));
  } else {
    app.use(morgan('combined', {
      stream: {
        write: (message: string) => logger.info(message.trim()),
      },
    }));
  }

  // ============================================================================
  // HEALTH CHECK
  // ============================================================================

  app.get('/health', (req, res) => {
    res.json({
      status: 'ok',
      version: '2.0.0',
      timestamp: new Date().toISOString(),
    });
  });

  // ============================================================================
  // API ROUTES
  // ============================================================================

  // Public routes (no authentication required)
  app.use('/api/auth', authRoutes);

  // Webhook routes (special authentication)
  app.use('/api/webhook/twilio', twilioWebhookRoutes);
  app.use('/api/webhook/calendar', calendarWebhookRoutes);

  // Protected routes (authentication required)
  app.use('/api/trainers', authMiddleware, trainerRoutes);
  app.use('/api/appointments', authMiddleware, appointmentRoutes);
  app.use('/api/availability', authMiddleware, availabilityRoutes);
  app.use('/api/calendar', authMiddleware, calendarRoutes);
  app.use('/api/ivr', authMiddleware, ivrRoutes);
  app.use('/api/flows', authMiddleware, flowRoutes);
  app.use('/api/calls', authMiddleware, callRoutes);

  // ============================================================================
  // ERROR HANDLING
  // ============================================================================

  // 404 handler
  app.use(notFoundHandler);

  // Global error handler
  app.use(errorHandler);

  return app;
}
