-- AlterTable
ALTER TABLE "TournamentRegistration" ADD COLUMN     "contactName" TEXT,
ADD COLUMN     "contactPhone" TEXT,
ADD COLUMN     "memberNames" TEXT[] DEFAULT ARRAY[]::TEXT[];

-- CreateTable
CREATE TABLE "BookingRescheduleLog" (
    "id" TEXT NOT NULL,
    "bookingId" TEXT NOT NULL,
    "changedById" TEXT,
    "fromSlots" JSONB NOT NULL,
    "toSlots" JSONB NOT NULL,
    "priceDelta" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "BookingRescheduleLog_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "BookingRescheduleLog_bookingId_createdAt_idx" ON "BookingRescheduleLog"("bookingId", "createdAt");

-- AddForeignKey
ALTER TABLE "BookingRescheduleLog" ADD CONSTRAINT "BookingRescheduleLog_bookingId_fkey" FOREIGN KEY ("bookingId") REFERENCES "Booking"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "BookingRescheduleLog" ADD CONSTRAINT "BookingRescheduleLog_changedById_fkey" FOREIGN KEY ("changedById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
