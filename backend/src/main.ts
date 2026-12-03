import { NestFactory } from '@nestjs/core';
import { ValidationPipe } from '@nestjs/common';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { AppModule } from './app.module';
import * as bodyParser from 'body-parser';

/** The browser apps that always call this API. */
const ELEVATE_ORIGINS = [
  'https://elevateplc.com',
  'https://www.elevateplc.com',
  'https://admin.elevateplc.com',
];

async function bootstrap() {
  const app = await NestFactory.create(AppModule);

  // Allow up to 50mb payload for syncing
  app.use(bodyParser.json({ limit: '50mb' }));
  app.use(bodyParser.urlencoded({ limit: '50mb', extended: true }));

  // CORS: the elevateplc.com website and management app, always, plus any extra origins
  // in CORS_ORIGINS (comma-separated). Any origin is allowed only outside production
  // with no CORS_ORIGINS set (local development). The desktop app does not use CORS.
  const extraOrigins = (process.env.CORS_ORIGINS ?? '').split(',').map((o) => o.trim()).filter(Boolean);
  const isProduction = process.env.NODE_ENV === 'production';
  const corsOrigins = [...new Set([...ELEVATE_ORIGINS, ...extraOrigins])];
  app.enableCors({
    origin: !isProduction && extraOrigins.length === 0 ? true : corsOrigins,
    methods: ['GET', 'POST', 'PUT', 'DELETE', 'PATCH'],
    allowedHeaders: ['Content-Type', 'Authorization', 'X-API-Key'],
  });

  // Enable global validation
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    }),
  );

  // Swagger/OpenAPI Configuration
  const config = new DocumentBuilder()
    .setTitle('Elevate Gym API')
    .setDescription('Desktop sync, the Elevate management app, and public website forms')
    .setVersion('1.0')
    .addApiKey(
      {
        type: 'apiKey',
        name: 'X-API-Key',
        in: 'header',
        description: 'API Key for desktop sync authentication',
      },
      'api-key',
    )
    .addBearerAuth(
      {
        type: 'http',
        scheme: 'bearer',
        bearerFormat: 'JWT',
        description: 'JWT token for admin authentication (obtained from /api/auth/login)',
      },
      'bearer',
    )
    .addTag('app', 'Application health check')
    .addTag('auth', 'Authentication endpoints')
    .addTag('sync', 'Desktop data synchronization (API Key required)')
    .addTag('members', 'Member management (JWT required)')
    .addTag('services', 'Service management (JWT required)')
    .addTag('attendance', 'Attendance records (JWT required)')
    .addTag('transactions', 'Financial transactions (JWT required)')
    .addTag('dashboard', 'Dashboard analytics (JWT required)')
    .addTag('sms', 'SMS by hand via SMS Ethiopia (JWT required)')
    .addTag('site', 'Public website data (no auth)')
    .build();

  const document = SwaggerModule.createDocument(app, config);
  SwaggerModule.setup('api/docs', app, document, {
    swaggerOptions: {
      persistAuthorization: true,
    },
  });

  const configuredPort = process.env.PORT ? Number(process.env.PORT) : 43130;
  await app.listen(configuredPort);
  const appUrl = await app.getUrl();
  console.log(`Application is running on: ${appUrl}`);
  console.log(`Swagger documentation available at: ${appUrl}/api/docs`);
}
bootstrap();
