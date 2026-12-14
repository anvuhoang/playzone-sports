import { BadRequestException, Body, Controller, HttpCode, HttpStatus, Post } from '@nestjs/common';
import { ApiExcludeController } from '@nestjs/swagger';
import type { Webhook } from '@payos/node';
import { PaymentConfirmationService } from './payment-confirmation.service';
import { PayosService } from './payos.service';

@ApiExcludeController()
@Controller('payments/payos')
export class PayosWebhookController {
  constructor(
    private readonly payosService: PayosService,
    private readonly confirmationService: PaymentConfirmationService,
  ) {}

  @Post('webhook')
  @HttpCode(HttpStatus.OK)
  async handleWebhook(@Body() body: Webhook) {
    let data;
    try {
      data = await this.payosService.verifyWebhook(body);
    } catch {
      throw new BadRequestException('Invalid PayOS webhook signature');
    }

    // "00" is PayOS's success code; anything else moved no money.
    if (data.code === '00') {
      await this.confirmationService.confirm({
        orderCode: BigInt(data.orderCode),
        amount: data.amount,
        reference: data.reference,
      });
    }
    return { received: true };
  }
}
