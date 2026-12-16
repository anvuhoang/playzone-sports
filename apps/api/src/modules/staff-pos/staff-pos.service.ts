import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { CreateWalkInDto } from '@playzone/shared';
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
        payments: true,
      },
      orderBy: { createdAt: 'desc' },
      take: 50,
    });
  }

  async checkIn(bookingId: string) {
    const booking = await this.prisma.booking.findUnique({
      where: { id: bookingId },
    });

    if (!booking) throw new NotFoundException('Booking not found');
    if (booking.status !== 'CONFIRMED') {
      throw new BadRequestException(
        `Only CONFIRMED bookings can be checked in (current: ${booking.status})`,
      );
    }

    return this.prisma.booking.update({
      where: { id: bookingId },
      data: {
        status: 'CHECKED_IN',
        checkedInAt: new Date(),
      },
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

      const booking = await tx.booking.create({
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

      return booking;
    });
  }
}
