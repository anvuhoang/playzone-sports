import { Injectable, Logger, ServiceUnavailableException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PayOS } from '@payos/node';
import type {
  CreatePaymentLinkRequest,
  CreatePaymentLinkResponse,
  PaymentLink,
  Webhook,
  WebhookData,
} from '@payos/node';

@Injectable()
export class PayosService {
  private readonly logger = new Logger(PayosService.name);
  private client: PayOS | null = null;

  constructor(private readonly config: ConfigService) {}

  isConfigured(): boolean {
    const clientId = this.config.get<string>('PAYOS_CLIENT_ID');
    const apiKey = this.config.get<string>('PAYOS_API_KEY');
    const checksumKey = this.config.get<string>('PAYOS_CHECKSUM_KEY');
    return Boolean(clientId && apiKey && checksumKey);
  }

  private getClient(): PayOS {
    if (!this.isConfigured()) {
      throw new ServiceUnavailableException(
        'PayOS credentials are not configured in environment variables',
      );
    }

    if (!this.client) {
      this.client = new PayOS({
        clientId: this.config.getOrThrow<string>('PAYOS_CLIENT_ID'),
        apiKey: this.config.getOrThrow<string>('PAYOS_API_KEY'),
        checksumKey: this.config.getOrThrow<string>('PAYOS_CHECKSUM_KEY'),
      });
    }

    return this.client;
  }

  /** Generates a unique JS-safe positive integer orderCode for a new PayOS payment attempt. */
  generateOrderCode(): number {
    const timestampPart = Date.now() % 1_000_000_000_000;
    const randomPart = Math.floor(100 + Math.random() * 900);
    return Number(`${timestampPart}${randomPart}`);
  }

  async createPaymentLink(request: CreatePaymentLinkRequest): Promise<CreatePaymentLinkResponse> {
    return this.getClient().paymentRequests.create(request);
  }

  async getPaymentLink(orderCode: number): Promise<PaymentLink> {
    return this.getClient().paymentRequests.get(orderCode);
  }

  async cancelPaymentLink(orderCode: number, reason: string): Promise<void> {
    await this.getClient().paymentRequests.cancel(orderCode, reason);
  }

  async verifyWebhook(body: Webhook): Promise<WebhookData> {
    if (!this.isConfigured()) {
      this.logger.warn('Received PayOS webhook while PayOS credentials are not configured');
    }
    return this.getClient().webhooks.verify(body);
  }
}
