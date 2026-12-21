'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { BookingView, FacilityAvailability, SlotSelection } from '@playzone/shared';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { LABEL } from '@/components/ui/control';
import { Modal } from '@/components/ui/modal';
import { Select } from '@/components/ui/select';
import { Spinner } from '@/components/ui/spinner';
import { useT, useTranslateError } from '@/i18n/locale-provider';
import { formatVnd } from '@/lib/format';
import { bookingsApi } from '../api/bookings.api';
import { joinSlots, upcomingDates, useBookingNames } from '../lib/format';

type Segment = ReturnType<typeof joinSlots>[number];

const hourText = (hour: number) => `${String(hour).padStart(2, '0')}:00`;

/** UC-06: moves each block of consecutive hours to another court or time on one new date. */
export function RescheduleDialog({
  booking,
  onClose,
}: {
  booking: BookingView;
  onClose: () => void;
}) {
  const t = useT();
  const names = useBookingNames();
  const translate = useTranslateError();
  const queryClient = useQueryClient();
  const segments = joinSlots(booking.slots);
  const dates = upcomingDates(30);

  const [date, setDate] = useState(() =>
    dates.includes(segments[0].date) ? segments[0].date : dates[1],
  );
  const [courts, setCourts] = useState(() => segments.map((segment) => segment.facilityId));
  const [starts, setStarts] = useState<(string | null)[]>(() => segments.map(() => null));

  const availability = useQuery({
    queryKey: ['bookings', 'availability', date],
    queryFn: () => bookingsApi.availability(date),
  });
  const facilities =
    availability.data?.sports.find((sport) => sport.id === booking.sport.id)?.facilities ?? [];

  /** Whether the block fits there. The booking's own hours count as free. */
  function fits(facility: FacilityAvailability, start: string, segment: Segment) {
    return Array.from({ length: segment.hours }, (_, index) => {
      const time = hourText(Number(start.slice(0, 2)) + index);
      const hour = facility.hours.find((item) => item.startTime === time);
      if (!hour || hour.state === 'MAINTENANCE' || hour.state === 'TOURNAMENT') return false;
      const own = booking.slots.some(
        (slot) =>
          slot.facilityId === facility.id &&
          slot.date === date &&
          slot.startTime <= time &&
          time < slot.endTime,
      );
      if (hour.state === 'CLOSED') return false;
      return own || hour.remaining >= segment.quantity;
    }).every(Boolean);
  }

  const complete = starts.every(Boolean);
  const slots: SlotSelection[] = complete
    ? segments.flatMap((segment, index) =>
        Array.from({ length: segment.hours }, (_, offset) => {
          const hour = Number(starts[index]!.slice(0, 2)) + offset;
          return {
            facilityId: courts[index],
            startTime: hourText(hour),
            endTime: hourText(hour + 1),
            quantity: segment.quantity,
          };
        }),
      )
    : [];

  const preview = useQuery({
    queryKey: ['bookings', booking.id, 'reschedule', date, slots],
    queryFn: () => bookingsApi.reschedule(booking.id, { date, slots, preview: true }),
    enabled: complete,
    retry: false,
  });
  const move = useMutation({
    mutationFn: () => bookingsApi.reschedule(booking.id, { date, slots, preview: false }),
    onSuccess: ({ checkoutUrl }) => {
      queryClient.invalidateQueries({ queryKey: ['bookings'] });
      if (checkoutUrl) window.location.assign(checkoutUrl);
      else onClose();
    },
    onError: () => queryClient.invalidateQueries({ queryKey: ['bookings', 'availability'] }),
  });

  function change(index: number, court?: string) {
    if (court) setCourts((all) => all.map((item, i) => (i === index ? court : item)));
    setStarts((all) => all.map((item, i) => (i === index ? null : item)));
    move.reset();
  }

  const error = move.error ?? preview.error ?? availability.error;

  return (
    <Modal open title={`${t.booking.rescheduleTitle} ${booking.bookingCode}`} onClose={onClose}>
      <div className="space-y-4">
        <Select
          label={t.booking.newDate}
          name="date"
          value={date}
          onChange={(event) => {
            setDate(event.target.value);
            setStarts(segments.map(() => null));
            move.reset();
          }}
          options={dates.map((day) => ({ value: day, label: names.day(day) }))}
        />

        {availability.isPending && <Spinner />}
        {facilities.length > 0 &&
          segments.map((segment, index) => {
            const facility = facilities.find((item) => item.id === courts[index]) ?? facilities[0];
            return (
              <fieldset key={`${segment.facilityId}-${segment.startTime}`} className="space-y-3">
                {segments.length > 1 && (
                  <legend className="text-sm font-semibold">
                    {names.court(segment.facilityName)}, {segment.startTime} - {segment.endTime}
                  </legend>
                )}
                <Select
                  label={t.booking.court}
                  name={`court-${index}`}
                  value={facility.id}
                  onChange={(event) => change(index, event.target.value)}
                  options={facilities.map((item) => ({
                    value: item.id,
                    label: names.court(item.name),
                  }))}
                />
                <div>
                  <p className={LABEL}>
                    {t.booking.startTime} ({segment.hours} {t.booking.hoursUnit})
                  </p>
                  <div className="mt-1.5 grid grid-cols-5 gap-1.5">
                    {facility.hours.map((hour) => {
                      const selected = starts[index] === hour.startTime;
                      return (
                        <button
                          key={hour.startTime}
                          type="button"
                          aria-pressed={selected}
                          disabled={!fits(facility, hour.startTime, segment)}
                          onClick={() => {
                            setStarts((all) =>
                              all.map((item, i) => (i === index ? hour.startTime : item)),
                            );
                            move.reset();
                          }}
                          className={`min-h-9 border text-sm tabular-nums disabled:text-muted disabled:line-through disabled:opacity-50 ${
                            selected
                              ? 'border-ink bg-ink font-semibold text-white'
                              : hour.peak
                                ? 'border-line bg-gold/20'
                                : 'border-line bg-white'
                          }`}
                        >
                          {hour.startTime}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </fieldset>
            );
          })}

        {complete && preview.data && (
          <Alert tone="info">
            {preview.data.extraDeposit > 0
              ? `${t.booking.extraDeposit} ${formatVnd(preview.data.extraDeposit)}. ${t.booking.newTotal} ${formatVnd(preview.data.totalAmount)}.`
              : `${t.booking.noExtra} ${t.booking.newTotal} ${formatVnd(preview.data.totalAmount)}.`}
          </Alert>
        )}
        {error && <Alert tone="error">{translate(error.message)}</Alert>}
        <Button
          className="w-full"
          disabled={!preview.data || !complete || move.isPending}
          onClick={() => move.mutate()}
        >
          {t.booking.confirmMove}
        </Button>
      </div>
    </Modal>
  );
}
