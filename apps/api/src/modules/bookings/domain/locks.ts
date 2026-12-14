import { Prisma } from '@prisma/client';

/**
 * Takes a row lock on each facility until the transaction ends. Every code path that books or blocks
 * a slot (UC-04, 06, 09, 15, 18 and payment confirmation) must call this first, so they cannot
 * interleave. Ids are locked in sorted order to avoid deadlocks.
 */
export async function lockFacilities(tx: Prisma.TransactionClient, facilityIds: string[]) {
  for (const id of [...new Set(facilityIds)].sort()) {
    await tx.$queryRaw`SELECT id FROM "Facility" WHERE id = ${id} FOR UPDATE`;
  }
}
