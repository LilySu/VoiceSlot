/**
 * Error Handler Middleware
 *
 * Global error handler for Express
 */

import { Request, Response, NextFunction } from 'express';
import { ZodError } from 'zod';
import { Prisma } from '@prisma/client';
import { logger } from '../utils/logger';
import { config } from '../config';

export interface AppError extends Error {
  statusCode?: number;
  isOperational?: boolean;
}

/**
 * Global error handler middleware
 */
export function errorHandler(
  error: AppError | ZodError | Prisma.PrismaClientKnownRequestError,
  req: Request,
  res: Response,
  next: NextFunction
) {
  // Log error
  logger.error('Error caught by error handler:', {
    error: error.message,
    stack: error.stack,
    path: req.path,
    method: req.method,
  });

  // Zod validation error
  if (error instanceof ZodError) {
    return res.status(400).json({
      status: 'error',
      message: 'Validation failed',
      errors: error.errors.map((err) => ({
        field: err.path.join('.'),
        message: err.message,
      })),
    });
  }

  // Prisma database error
  if (error instanceof Prisma.PrismaClientKnownRequestError) {
    // Unique constraint violation
    if (error.code === 'P2002') {
      return res.status(409).json({
        status: 'error',
        message: 'Resource already exists',
        field: (error.meta?.target as string[])?.[0],
      });
    }

    // Record not found
    if (error.code === 'P2025') {
      return res.status(404).json({
        status: 'error',
        message: 'Resource not found',
      });
    }

    // Foreign key constraint violation
    if (error.code === 'P2003') {
      return res.status(400).json({
        status: 'error',
        message: 'Invalid reference to related resource',
      });
    }
  }

  // Operational errors (expected errors)
  if ('isOperational' in error && error.isOperational) {
    const statusCode = error.statusCode || 500;
    return res.status(statusCode).json({
      status: 'error',
      message: error.message,
    });
  }

  // Unknown errors (log full details)
  logger.error('Unexpected error:', {
    error: error.message,
    stack: error.stack,
  });

  // Hide error details in production
  const message =
    config.server.env === 'production'
      ? 'An unexpected error occurred'
      : error.message;

  res.status(500).json({
    status: 'error',
    message,
  });
}

/**
 * Create operational error
 */
export function createError(message: string, statusCode = 500): AppError {
  const error: AppError = new Error(message);
  error.statusCode = statusCode;
  error.isOperational = true;
  return error;
}

/**
 * Not Found Handler
 */
export function notFoundHandler(req: Request, res: Response) {
  res.status(404).json({
    status: 'error',
    message: `Route ${req.method} ${req.path} not found`,
  });
}
