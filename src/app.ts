import express, { Application } from 'express';
import cors from 'cors';
import helmet from 'helmet';
import compression from 'compression';
import cookieParser from 'cookie-parser';
import rateLimit from 'express-rate-limit';
import { appConfig } from '@/config/app.config';
import { errorHandler, notFoundHandler } from '@/middlewares/error-handler';
import { logger } from '@/utils/logger';
import routes from '@/routes';

export const createApp = (): Application => {
  const app = express();

  // Security middleware
  app.use(helmet());
  app.use(cors(appConfig.cors));

  // Rate limiting
  const limiter = rateLimit({
    windowMs: appConfig.rateLimit.windowMs,
    max: appConfig.rateLimit.max,
    message: 'Too many requests from this IP, please try again later.',
  });
  app.use(`${appConfig.apiPrefix}/`, limiter);

  // Body parsing middleware
  app.use(express.json({ limit: '10mb' }));
  app.use(express.urlencoded({ extended: true, limit: '10mb' }));
  app.use(cookieParser());

  // Compression
  app.use(compression());

  // Request logging in development
  if (appConfig.isDevelopment) {
    app.use((req, _res, next) => {
      logger.debug(`${req.method} ${req.path}`, {
        query: req.query,
        body: req.body,
      });
      next();
    });
  }

  // Health check endpoint
  app.get('/health', (_req, res) => {
    res.json({
      status: 'healthy',
      timestamp: new Date().toISOString(),
      environment: appConfig.env,
    });
  });

  // API routes
  app.use(`${appConfig.apiPrefix}`, routes);

  // 404 handler
  app.use(notFoundHandler);

  // Error handler (must be last)
  app.use(errorHandler);

  return app;
};