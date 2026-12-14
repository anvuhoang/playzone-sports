import {
  BadRequestException,
  Body,
  Controller,
  HttpCode,
  HttpStatus,
  Logger,
  Post,
} from '@nestjs/common';
import { ApiExcludeController } from '@nestjs/swagger';
import type { Webhook } from '@payos/node';
import { PrismaService } from '../../prisma/prisma.service';
import { PayosService } from './payos.service';

@ApiExcludeController()
@Controller('payments/payos')
export class PayosWebhookController {
  private readonly logger = new Logger(PayosWebhookController.name);

  constructor(
    private readonly payosService: PayosService,
    private readonly prisma: PrismaService,
  ) {}

  @Post('webhook')
  @HttpCode(HttpStatus.OK)
  async handleWebhook(@Body() body: Webhook) {
    let verifiedData;
    try {
      verifiedData = await this.payosService.verifyWebhook(body);
    } catch {
      throw new BadRequestException('Invalid PayOS webhook signature');
    }

    const orderCode = BigInt(verifiedData.orderCode);
    const payment = await this.prisma.payment.findUnique({
      where: { orderCode },
    });

    if (!payment || payment.status === 'PAID') {
      return { received: true };
    }

    await this.prisma.$transaction(async (tx) => {
      await tx.payment.update({
        where: { id: payment.id },
        data: {
          status: 'PAID',
          reference: verifiedData.reference,
          paidAt: new Date(),
        },
      });

      if (payment.type === 'DEPOSIT') {
        await tx.booking.updateMany({
          where: { id: payment.bookingId, status: 'LOCKED' },
          data: { status: 'CONFIRMED', lockExpiresAt: null },
        });
      }
    });

    this.logger.log(`PayOS payment confirmed for orderCode=${verifiedData.orderCode}`);
    return { received: true };
  }
}
