import { Module } from '@nestjs/common';
import { PaymentConfirmationService } from './payment-confirmation.service';
import { PayosWebhookController } from './payos-webhook.controller';
import { PayosService } from './payos.service';

@Module({
  controllers: [PayosWebhookController],
  providers: [PayosService, PaymentConfirmationService],
  exports: [PayosService, PaymentConfirmationService],
})
export class PaymentsModule {}
