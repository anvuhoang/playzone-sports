/** The initials of a person, from the last two words of the name. */
export function Avatar({ name }: { name: string }) {
  const initials = name
    .trim()
    .split(/\s+/)
    .slice(-2)
    .map((word) => word[0])
    .join('')
    .toUpperCase();

  return (
    <span
      aria-hidden="true"
      className="inline-grid size-9 shrink-0 place-items-center rounded-full bg-gold text-xs font-extrabold text-ink"
    >
      {initials}
    </span>
  );
}
