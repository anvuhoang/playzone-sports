export function formatVnd(amount: number): string {
  return new Intl.NumberFormat('vi-VN', {
    style: 'currency',
    currency: 'VND',
    maximumFractionDigits: 0,
  }).format(amount);
}

/** A calendar date from the API ("2026-12-31" or its ISO timestamp) as "31/12/2026". */
export function formatDate(date: string): string {
  return date.slice(0, 10).split('-').reverse().join('/');
}

/** Today's calendar date at the complex, as "YYYY-MM-DD". */
export function todayInVietnam(): string {
  return new Date(Date.now() + 7 * 60 * 60 * 1000).toISOString().slice(0, 10);
}
