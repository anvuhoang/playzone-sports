import { INestApplication } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { NestExpressApplication } from '@nestjs/platform-express';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import helmet from 'helmet';
import { AllExceptionsFilter } from './common/filters/all-exceptions.filter';
import { TransformResponseInterceptor } from './common/interceptors/transform-response.interceptor';

/** Everything between creating the app and listening, shared with the HTTP tests. */
export function configureApp(app: INestApplication): void {
  const config = app.get(ConfigService);
  const swagger =
    config.get<string>('NODE_ENV') !== 'production' ||
    config.get<string>('SWAGGER_ENABLED') === 'true';

  // Behind a proxy every request comes from its address, and all visitors would share one rate limit.
  (app as NestExpressApplication).set('trust proxy', config.get<number>('TRUST_PROXY'));

  // Swagger UI needs inline scripts, which the default content security policy blocks.
  app.use(helmet({ contentSecurityPolicy: swagger ? false : undefined }));
  app.setGlobalPrefix('api/v1');
  app.useGlobalFilters(new AllExceptionsFilter());
  app.useGlobalInterceptors(new TransformResponseInterceptor());

  app.enableCors({
    origin: config.getOrThrow<string>('CORS_ORIGIN'),
    credentials: true,
    exposedHeaders: ['Content-Disposition'],
  });

  if (!swagger) return;
  const swaggerConfig = new DocumentBuilder()
    .setTitle('PlayZone Sports Complex API')
    .setDescription(
      'REST API for PlayZone — Sports Field Management & Booking System (MSIS5723 / IS201 Group 07)',
    )
    .setVersion('1.0.0')
    .addBearerAuth()
    .build();
  SwaggerModule.setup('api/docs', app, SwaggerModule.createDocument(app, swaggerConfig));
}
