import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { CheckoutDto, CreateWalkInDto, UpsertAddonDto } from '@playzone/shared';
import { randomBytes } from 'crypto';
import { PrismaService } from '../../prisma/prisma.service';
import { SlotService } from '../bookings/slot.service';

@Injectable()
export class StaffPosService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly slotService: SlotService,
  ) {}

  private todayUtc7(): string {
    return new Date(Date.now() + 7 * 60 * 60 * 1000).toISOString().slice(0, 10);
  }

  async searchBookings(q?: string, date?: string) {
    const trimmed = q?.trim();
    const targetDate = date || (!trimmed ? this.todayUtc7() : undefined);

    return this.prisma.booking.findMany({
      where: {
        ...(targetDate
          ? {
              slots: {
                some: {
                  bookingDate: new Date(`${targetDate}T00:00:00.000Z`),
                },
              },
            }
          : {}),
        ...(trimmed
          ? {
              OR: [
                { bookingCode: { contains: trimmed, mode: 'insensitive' } },
                { walkInName: { contains: trimmed, mode: 'insensitive' } },
                { walkInPhone: { contains: trimmed, mode: 'insensitive' } },
                { customer: { fullName: { contains: trimmed, mode: 'insensitive' } } },
                { customer: { phone: { contains: trimmed, mode: 'insensitive' } } },
              ],
            }
          : {}),
      },
      include: {
        customer: { select: { id: true, fullName: true, phone: true, email: true } },
        slots: {
          include: {
            facility: { include: { sport: true } },
          },
          orderBy: { startTime: 'asc' },
        },
        addonItems: { include: { addonService: true } },
        payments: true,
      },
      orderBy: { createdAt: 'desc' },
      take: trimmed ? 50 : 300,
    });
  }

  async checkIn(bookingId: string) {
    const today = new Date(`${this.todayUtc7()}T00:00:00.000Z`);
    const booking = await this.prisma.booking.findUnique({
      where: { id: bookingId },
      include: { slots: true },
    });

    if (!booking) throw new NotFoundException('Booking not found');
    if (booking.status !== 'CONFIRMED') {
      throw new BadRequestException(
        `Only CONFIRMED bookings can be checked in (current: ${booking.status})`,
      );
    }
    if (!booking.slots.some((slot) => slot.bookingDate.getTime() === today.getTime())) {
      throw new BadRequestException('Only bookings for today can be checked in');
    }

    // The status is checked again in the write: the booking may have been cancelled meanwhile.
    const { count } = await this.prisma.booking.updateMany({
      where: { id: bookingId, status: 'CONFIRMED' },
      data: { status: 'CHECKED_IN', checkedInAt: new Date() },
    });
    if (count === 0) throw new BadRequestException('Booking has changed, please reload');

    return this.prisma.booking.findUniqueOrThrow({
      where: { id: bookingId },
      include: {
        customer: { select: { id: true, fullName: true, phone: true } },
        slots: { include: { facility: true } },
      },
    });
  }

  async createWalkIn(dto: CreateWalkInDto) {
    return this.prisma.$transaction(async (tx) => {
      const priced = await this.slotService.checkAndPrice(tx, {
        facilityId: dto.facilityId,
        date: dto.date,
        startTime: dto.startTime,
        endTime: dto.endTime,
        quantity: dto.quantity,
      });

      const existingMember = await tx.user.findUnique({
        where: { phone: dto.walkInPhone },
        select: { id: true },
      });

      const facilitySubtotal = priced.subtotal;
      const depositRequired = Math.round(facilitySubtotal * priced.depositRate);
      const paidAmount = dto.paymentScope === 'FULL' ? facilitySubtotal : depositRequired;

      const datePart = dto.date.replace(/-/g, '');
      const suffix = randomBytes(2).toString('hex').toUpperCase();
      const bookingCode = `PZ-${datePart}-${suffix}`;

      return tx.booking.create({
        data: {
          bookingCode,
          customerId: existingMember?.id ?? null,
          walkInName: dto.walkInName,
          walkInPhone: dto.walkInPhone,
          source: 'WALK_IN',
          status: 'CONFIRMED',
          facilitySubtotal,
          discountAmount: 0,
          depositRequired,
          addonSubtotal: 0,
          totalAmount: facilitySubtotal,
          slots: {
            create: priced.lines.map((line) => ({
              facilityId: line.facilityId,
              bookingDate: line.bookingDate,
              startTime: line.startTime,
              endTime: line.endTime,
              quantity: line.quantity,
              unitPrice: line.unitPrice,
            })),
          },
          payments: {
            create: {
              type: 'DEPOSIT',
              method: dto.paymentMethod,
              status: 'PAID',
              amount: paidAmount,
              paidAt: new Date(),
            },
          },
        },
        include: {
          slots: { include: { facility: true } },
          payments: true,
        },
      });
    });
  }

  async listAddons() {
    return this.prisma.addonService.findMany({
      where: { isActive: true },
      orderBy: { name: 'asc' },
    });
  }

  async upsertAddon(bookingId: string, dto: UpsertAddonDto) {
    return this.prisma.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT id FROM "Booking" WHERE id = ${bookingId} FOR UPDATE`;
      const booking = await tx.booking.findUnique({ where: { id: bookingId } });
      if (!booking) throw new NotFoundException('Booking not found');
      if (booking.status !== 'CHECKED_IN') {
        throw new BadRequestException('Add-ons can only be modified on CHECKED_IN bookings');
      }

      const addon = await tx.addonService.findUnique({ where: { id: dto.addonId } });
      if (!addon || !addon.isActive) throw new NotFoundException('Add-on service not found');

      if (dto.quantity === 0) {
        await tx.bookingAddonItem.deleteMany({
          where: { bookingId, addonServiceId: dto.addonId },
        });
      } else {
        const lineTotal = addon.unitPrice * dto.quantity;
        const existing = await tx.bookingAddonItem.findFirst({
          where: { bookingId, addonServiceId: dto.addonId },
        });
        if (existing) {
          await tx.bookingAddonItem.update({
            where: { id: existing.id },
            data: { quantity: dto.quantity, unitPrice: addon.unitPrice, lineTotal },
          });
        } else {
          await tx.bookingAddonItem.create({
            data: {
              bookingId,
              addonServiceId: dto.addonId,
              quantity: dto.quantity,
              unitPrice: addon.unitPrice,
              lineTotal,
            },
          });
        }
      }

      const agg = await tx.bookingAddonItem.aggregate({
        where: { bookingId },
        _sum: { lineTotal: true },
      });
      const addonSubtotal = agg._sum.lineTotal ?? 0;
      const totalAmount = Math.max(
        0,
        booking.facilitySubtotal + addonSubtotal - booking.discountAmount,
      );

      return tx.booking.update({
        where: { id: bookingId },
        data: { addonSubtotal, totalAmount },
        include: { addonItems: { include: { addonService: true } } },
      });
    });
  }

  async getCheckoutPreview(bookingId: string) {
    const booking = await this.prisma.booking.findUnique({
      where: { id: bookingId },
      include: {
        payments: { where: { type: 'DEPOSIT', status: 'PAID' } },
      },
    });
    if (!booking) throw new NotFoundException('Booking not found');

    const grandTotal = Math.max(
      0,
      booking.facilitySubtotal + booking.addonSubtotal - booking.discountAmount,
    );
    const depositPaid = booking.payments.reduce((sum, p) => sum + p.amount, 0);
    const finalAmountDue = Math.max(0, grandTotal - depositPaid);

    return {
      bookingId: booking.id,
      bookingCode: booking.bookingCode,
      facilitySubtotal: booking.facilitySubtotal,
      addonSubtotal: booking.addonSubtotal,
      discountAmount: booking.discountAmount,
      grandTotal,
      depositPaid,
      finalAmountDue,
      refundDue: Math.max(0, depositPaid - grandTotal),
    };
  }

  async checkout(bookingId: string, dto: CheckoutDto) {
    return this.prisma.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT id FROM "Booking" WHERE id = ${bookingId} FOR UPDATE`;
      const booking = await tx.booking.findUnique({
        where: { id: bookingId },
        include: {
          payments: { where: { type: 'DEPOSIT', status: 'PAID' } },
          customer: { include: { membershipTier: true } },
        },
      });
      if (!booking) throw new NotFoundException('Booking not found');

      const grandTotal = Math.max(
        0,
        booking.facilitySubtotal + booking.addonSubtotal - booking.discountAmount,
      );
      const depositPaid = booking.payments.reduce((sum, p) => sum + p.amount, 0);
      const finalAmountDue = Math.max(0, grandTotal - depositPaid);
      const now = new Date();

      const updated = await tx.booking.updateMany({
        where: { id: bookingId, status: 'CHECKED_IN' },
        data: { status: 'COMPLETED', checkedOutAt: now, totalAmount: grandTotal },
      });
      if (updated.count === 0) {
        throw new BadRequestException('Booking is not in CHECKED_IN status or already checked out');
      }

      await tx.payment.create({
        data: {
          bookingId,
          type: 'FINAL_SETTLEMENT',
          method: dto.paymentMethod,
          status: 'PAID',
          amount: finalAmountDue,
          paidAt: now,
        },
      });

      const refundDue = Math.max(0, depositPaid - grandTotal);
      if (refundDue > 0) {
        await tx.payment.create({
          data: {
            bookingId,
            type: 'REFUND',
            method: dto.paymentMethod,
            status: 'PAID',
            amount: refundDue,
            paidAt: now,
          },
        });
      }

      const datePart = this.todayUtc7().replace(/-/g, '');
      const invoiceNumber = `INV-${datePart}-${randomBytes(2).toString('hex').toUpperCase()}`;

      const invoice = await tx.invoice.create({
        data: {
          invoiceNumber,
          bookingId,
          facilityTotal: booking.facilitySubtotal,
          addonTotal: booking.addonSubtotal,
          discountTotal: booking.discountAmount,
          depositPaid,
          finalPaid: finalAmountDue,
          grandTotal,
        },
      });

      let earnedPoints = 0;
      if (booking.customerId && booking.customer?.role === 'MEMBER') {
        const multiplier = booking.customer.membershipTier?.pointMultiplier ?? 1.0;
        earnedPoints = Math.floor((grandTotal / 10000) * multiplier);

        if (earnedPoints > 0) {
          await tx.pointTransaction.create({
            data: {
              userId: booking.customerId,
              bookingId,
              type: 'EARN',
              points: earnedPoints,
              description: `Đơn ${booking.bookingCode}`,
            },
          });

          const earnedAgg = await tx.pointTransaction.aggregate({
            where: { userId: booking.customerId, type: 'EARN' },
            _sum: { points: true },
          });
          const lifetimeEarned = earnedAgg._sum.points ?? 0;

          const bestTier = await tx.membershipTier.findFirst({
            where: { minPoints: { lte: lifetimeEarned } },
            orderBy: { minPoints: 'desc' },
          });

          await tx.user.update({
            where: { id: booking.customerId },
            data: {
              loyaltyPoints: { increment: earnedPoints },
              ...(bestTier ? { membershipTierId: bestTier.id } : {}),
            },
          });
        }
      }

      return { invoice, earnedPoints };
    });
  }
}
