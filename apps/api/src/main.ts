import { Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { NestFactory } from '@nestjs/core';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { AppModule } from './app.module';
import { AllExceptionsFilter } from './common/filters/all-exceptions.filter';
import { TransformResponseInterceptor } from './common/interceptors/transform-response.interceptor';

// Allow Express JSON responses to serialize Prisma BigInt columns (e.g., PayOS orderCode) safely
(BigInt.prototype as unknown as { toJSON: () => number | string }).toJSON = function () {
  const num = Number(this);
  return Number.isSafeInteger(num) ? num : this.toString();
};

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  const config = app.get(ConfigService);

  app.setGlobalPrefix('api/v1');
  app.useGlobalFilters(new AllExceptionsFilter());
  app.useGlobalInterceptors(new TransformResponseInterceptor());

  app.enableCors({
    origin: config.getOrThrow<string>('CORS_ORIGIN'),
    credentials: true,
    exposedHeaders: ['Content-Disposition'],
  });

  const swaggerConfig = new DocumentBuilder()
    .setTitle('PlayZone Sports Complex API')
    .setDescription(
      'REST API for PlayZone — Sports Field Management & Booking System (MSIS5723 / IS201 Group 07)',
    )
    .setVersion('1.0.0')
    .addBearerAuth()
    .build();

  const document = SwaggerModule.createDocument(app, swaggerConfig);
  SwaggerModule.setup('api/docs', app, document);

  const port = config.getOrThrow<number>('API_PORT');
  await app.listen(port);
  Logger.log(`PlayZone API running on http://localhost:${port}/api/v1`, 'Bootstrap');
  Logger.log(`Swagger OpenAPI Docs on http://localhost:${port}/api/docs`, 'Bootstrap');
}

bootstrap();
