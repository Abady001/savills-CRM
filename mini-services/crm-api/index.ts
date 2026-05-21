import 'reflect-metadata';
import * as express from 'express';
import { NestExpressApplication } from '@nestjs/platform-express';
import { join } from 'path';

import { NestFactory } from '@nestjs/core';
import { ValidationPipe, Logger } from '@nestjs/common';
import { AppModule } from './src/app.module';
import { HttpExceptionFilter } from './src/common/filters/http-exception.filter';

async function bootstrap() {
  const logger = new Logger('Bootstrap');
  const PORT = parseInt(process.env.PORT || '3001', 10);

  const app = await NestFactory.create<NestExpressApplication>(AppModule, {
    logger: ['error', 'warn', 'log', 'debug'],
  });

  // Serve uploaded files statically
  app.use('/uploads', express.static(join(__dirname, 'uploads')));

  // Global prefix
  // No global prefix - endpoints are /auth/*, /properties/*, /units/*, etc.

  // CORS
  app.enableCors({
    origin: '*',
    credentials: true,
  });

  // Global validation pipe
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      // Note: forbidNonWhitelisted disabled because the Caddy gateway
      // injects XTransformPort query param into all requests
      transform: true,
      transformOptions: {
        enableImplicitConversion: true,
      },
    }),
  );

  // Global exception filter
  app.useGlobalFilters(new HttpExceptionFilter());

  await app.listen(PORT);

  logger.log(`🚀 Property CRM API running on http://localhost:${PORT}`);
  logger.log(`📖 API docs: http://localhost:${PORT}/auth/login`);
}

bootstrap().catch((err) => {
  console.error('Failed to start application:', err);
  process.exit(1);
});
