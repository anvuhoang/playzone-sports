import { cookies } from 'next/headers';
import { LOCALE_COOKIE, toLocale } from './config';

/** The visitor's language, for server components and metadata. */
export async function getLocale() {
  return toLocale((await cookies()).get(LOCALE_COOKIE)?.value);
}
