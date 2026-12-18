import { ConfigService } from '@nestjs/config';
import { SlotService } from '../src/modules/bookings/slot.service';
import { StaffPosService } from '../src/modules/staff-pos/staff-pos.service';
import { PrismaService } from '../src/prisma/prisma.service';

/** Needs DATABASE_URL pointing at a migrated, disposable database. It creates its own rows. */
describe('front desk (PostgreSQL)', () => {
  const prisma = new PrismaService();
  const service = new StaffPosService(prisma, new SlotService(prisma, new ConfigService()));
  const run = Date.now();
  const localDate = (offset: number) =>
    new Date(Date.now() + 7 * 3_600_000 + offset * 86_400_000).toISOString().slice(0, 10);
  let sportId: string;
  let facilityId: string;
  let addonId: string;
  const bookingIds: string[] = [];

  async function book(code: string, day: number, deposit: number) {
    const booking = await prisma.booking.create({
      data: {
        bookingCode: `PZ-POS-${code}-${run}`,
        walkInName: 'POS Tester',
        status: 'CONFIRMED',
        facilitySubtotal: 100000,
        totalAmount: 100000,
        slots: {
          create: {
            facilityId,
            bookingDate: new Date(`${localDate(day)}T00:00:00.000Z`),
            startTime: '08:00',
            endTime: '09:00',
            unitPrice: 100000,
          },
        },
        payments: {
          create: { type: 'DEPOSIT', method: 'CASH', status: 'PAID', amount: deposit },
        },
      },
    });
    bookingIds.push(booking.id);
    return booking.id;
  }

  beforeAll(async () => {
    await prisma.$connect();
    const sport = await prisma.sportCategory.create({
      data: { name: `POS-Sport-${run}`, slug: `pos-sport-${run}` },
    });
    sportId = sport.id;
    const facility = await prisma.facility.create({
      data: { sportId, name: `POS Court ${run}`, code: `POS-${run}` },
    });
    facilityId = facility.id;
    const addon = await prisma.addonService.create({
      data: { name: `POS Water ${run}`, category: 'BEVERAGE', unitPrice: 10000, unit: 'bottle' },
    });
    addonId = addon.id;
  });

  afterAll(async () => {
    await prisma.invoice.deleteMany({ where: { bookingId: { in: bookingIds } } });
    await prisma.booking.deleteMany({ where: { id: { in: bookingIds } } });
    await prisma.addonService.deleteMany({ where: { id: addonId } });
    await prisma.facility.deleteMany({ where: { id: facilityId } });
    await prisma.sportCategory.deleteMany({ where: { id: sportId } });
    await prisma.$disconnect();
  });

  it('checks in only bookings played today', async () => {
    const tomorrow = await book('TOMORROW', 1, 30000);
    await expect(service.checkIn(tomorrow)).rejects.toThrow('Only bookings for today');

    const today = await book('TODAY', 0, 30000);
    await expect(service.checkIn(today)).resolves.toMatchObject({ status: 'CHECKED_IN' });
  });

  it('pays back a deposit that is larger than the bill', async () => {
    const id = await book('REFUND', 0, 130000);
    await service.checkIn(id);
    await service.checkout(id, { paymentMethod: 'CASH' });

    const refund = await prisma.payment.findFirst({ where: { bookingId: id, type: 'REFUND' } });
    expect(refund?.amount).toBe(30000);
  });

  it('never leaves an add-on off the invoice when both happen at once', async () => {
    const id = await book('RACE', 0, 30000);
    await service.checkIn(id);

    await Promise.allSettled([
      service.upsertAddon(id, { addonId, quantity: 2 }),
      service.checkout(id, { paymentMethod: 'CASH' }),
    ]);

    const invoice = await prisma.invoice.findUniqueOrThrow({ where: { bookingId: id } });
    const items = await prisma.bookingAddonItem.findMany({ where: { bookingId: id } });
    expect(invoice.addonTotal).toBe(items.reduce((sum, item) => sum + item.lineTotal, 0));
  });
});
