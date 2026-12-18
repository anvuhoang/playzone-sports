/** "00:00" to "24:00", for selects. Drop the last for a start time and the first for an end time. */
export const HOUR_OPTIONS = Array.from({ length: 25 }, (_, hour) => {
  const time = `${String(hour).padStart(2, '0')}:00`;
  return { value: time, label: time };
});
