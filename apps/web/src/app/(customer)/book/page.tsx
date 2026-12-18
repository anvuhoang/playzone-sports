import { BookingGridView } from '@/features/bookings';

export default async function BookFacilityPage({
  searchParams,
}: {
  searchParams: Promise<{ sport?: string; date?: string; time?: string }>;
}) {
  const { sport, date, time } = await searchParams;
  return <BookingGridView initialSport={sport} initialDate={date} initialTime={time} />;
}
