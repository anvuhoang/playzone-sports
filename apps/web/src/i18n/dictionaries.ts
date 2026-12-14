import type { Locale } from './config';
import { Dictionary, en } from './en';
import { vi } from './vi';

export const dictionaries: Record<Locale, Dictionary> = { en, vi };
