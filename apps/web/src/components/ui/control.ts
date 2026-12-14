/** Shared look of inputs and selects. */
export const LABEL = 'block text-xs font-bold uppercase tracking-widest';

export function controlClass(error?: string): string {
  return `mt-1.5 min-h-11 w-full border bg-white px-3 py-2 text-sm focus:outline-2 focus:outline-gold ${
    error ? 'border-danger' : 'border-line'
  }`;
}
