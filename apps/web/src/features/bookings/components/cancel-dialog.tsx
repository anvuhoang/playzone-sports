'use client';

import { useMutation, useQueryClient } from '@tanstack/react-query';
import { BookingView } from '@playzone/shared';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Modal } from '@/components/ui/modal';
import { useT, useTranslateError } from '@/i18n/locale-provider';
import { formatVnd } from '@/lib/format';
import { bookingsApi } from '../api/bookings.api';
import { useBookingNames } from '../lib/format';

/** UC-05 */
export function CancelDialog({ booking, onClose }: { booking: BookingView; onClose: () => void }) {
  const t = useT();
  const names = useBookingNames();
  const translate = useTranslateError();
  const queryClient = useQueryClient();
  const cancel = useMutation({
    mutationFn: () => bookingsApi.cancel(booking.id, booking.forfeitsDeposit),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['bookings'] });
      onClose();
    },
    // The 24-hour mark may have passed while the dialog was open.
    onError: () => queryClient.invalidateQueries({ queryKey: ['bookings'] }),
  });
  const first = booking.slots[0];

  return (
    <Modal open title={t.booking.cancelTitle} onClose={onClose}>
      <p>
        {booking.bookingCode} · {names.sport(booking.sport)}, {names.day(first.date)}{' '}
        {first.startTime}
      </p>
      <div className="mt-3">
        {booking.forfeitsDeposit ? (
          <Alert tone="error">
            {t.booking.forfeitWarning} {formatVnd(booking.depositPaid)}.
          </Alert>
        ) : (
          <Alert tone="info">
            {booking.depositPaid > 0
              ? `${t.booking.refundNote} ${formatVnd(booking.depositPaid)}.`
              : t.booking.nothingPaid}
          </Alert>
        )}
      </div>
      {cancel.error && (
        <div className="mt-3">
          <Alert tone="error">{translate(cancel.error.message)}</Alert>
        </div>
      )}
      <div className="mt-4 flex flex-wrap gap-2">
        <Button disabled={cancel.isPending} onClick={() => cancel.mutate()}>
          {booking.forfeitsDeposit ? t.booking.cancelAnyway : t.booking.cancelConfirm}
        </Button>
        <Button variant="outline" onClick={onClose}>
          {t.booking.keep}
        </Button>
      </div>
    </Modal>
  );
}
