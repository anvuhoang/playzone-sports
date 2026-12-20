import { Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';
import { configureApp } from './app.setup';

// Allow Express JSON responses to serialize Prisma BigInt columns (e.g., PayOS orderCode) safely
(BigInt.prototype as unknown as { toJSON: () => number | string }).toJSON = function () {
  const num = Number(this);
  return Number.isSafeInteger(num) ? num : this.toString();
};

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  configureApp(app);

  const port = app.get(ConfigService).getOrThrow<number>('API_PORT');
  await app.listen(port);
  Logger.log(`PlayZone API running on http://localhost:${port}/api/v1`, 'Bootstrap');
}

bootstrap();
