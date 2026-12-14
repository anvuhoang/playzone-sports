import { Module } from '@nestjs/common';
import { PayosWebhookController } from './payos-webhook.controller';
import { PayosService } from './payos.service';

@Module({
  controllers: [PayosWebhookController],
  providers: [PayosService],
  exports: [PayosService],
})
export class PaymentsModule {}
