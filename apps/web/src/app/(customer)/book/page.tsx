import { BookingGridView } from '@/features/bookings';

export default async function BookFacilityPage({
  searchParams,
}: {
  searchParams: Promise<{ sport?: string; date?: string }>;
}) {
  const { sport, date } = await searchParams;
  return <BookingGridView initialSport={sport} initialDate={date} />;
}
