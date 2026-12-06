import { ResolvedLanguage } from './languages';

/**
 * Formatting functions. Each one takes the resolved language explicitly, so it can be used anywhere
 * (components, services, tests, server code) without dependency injection. The pipes call them.
 *
 * Absent or unreadable input (null, undefined, NaN, an invalid date) gives `fallback` (default ''),
 * never "NaN" or "Invalid Date" on screen.
 */

/** Invisible direction marks inserted by `Intl`: LRM, RLM, ALM. */
const BIDI_MARKS = /[‎‏؜]/g;

/** Removes the invisible direction marks (LRM U+200E, RLM U+200F, ALM U+061C) from a string. */
export function stripBidiMarks(text: string): string {
  return text.replace(BIDI_MARKS, '');
}

function finish(text: string, lang: ResolvedLanguage): string {
  return lang.bidiMarks === 'strip' ? stripBidiMarks(text) : text;
}

function isNumber(v: unknown): v is number {
  return typeof v === 'number' && Number.isFinite(v);
}

/** `1,234.5` (en), `1 234,5` (fr), `1,234.5` (ar with Latin digits), `١٬٢٣٤٫٥` (ar-SA). */
export function formatNumber(value: number | null | undefined, lang: ResolvedLanguage,
                             options: Intl.NumberFormatOptions = {}, fallback = ''): string {
  if (!isNumber(value)) return fallback;
  // `negative` (ES2023, in every browser Angular 21 supports): no "-0.00" for -0 or for -0.004
  // rounded to two decimals. Typed by hand because TypeScript's ES2022 lib does not list it yet.
  const noNegativeZero = { signDisplay: 'negative' as Intl.NumberFormatOptions['signDisplay'] };
  return finish(new Intl.NumberFormat(lang.locale, { ...noNegativeZero, ...options }).format(value), lang);
}

/** `0.25` → `25%` (en), `25 %` (fr). The value is a ratio, as in `Intl`. */
export function formatPercent(value: number | null | undefined, lang: ResolvedLanguage,
                              options: Intl.NumberFormatOptions = {}, fallback = ''): string {
  return formatNumber(value, lang, { maximumFractionDigits: 1, ...options, style: 'percent' }, fallback);
}

/** Currency codes are exactly three letters (ISO 4217). */
export function isCurrencyCode(code: string | null | undefined): code is string {
  return typeof code === 'string' && /^[A-Za-z]{3}$/.test(code.trim());
}

/**
 * `1,234.50 MAD`-style amounts. If the currency is missing or malformed, the plain number is
 * returned with two decimals: printing a currency you are not sure of would state a false amount.
 */
export function formatMoney(value: number | null | undefined, currency: string | null | undefined,
                            lang: ResolvedLanguage, options: Intl.NumberFormatOptions = {}, fallback = ''): string {
  if (!isNumber(value)) return fallback;
  if (!isCurrencyCode(currency)) {
    return formatNumber(value, lang, { minimumFractionDigits: 2, maximumFractionDigits: 2 }, fallback);
  }
  return formatNumber(value, lang, { ...options, style: 'currency', currency: currency.trim().toUpperCase() }, fallback);
}

/** Named date styles. */
export type DateStyle = 'date' | 'datetime' | 'time' | 'long' | 'monthYear';

const DATE_STYLES: Record<DateStyle, Intl.DateTimeFormatOptions> = {
  date: { dateStyle: 'short' },
  datetime: { dateStyle: 'short', timeStyle: 'short' },
  time: { timeStyle: 'short' },
  long: { dateStyle: 'long' },
  monthYear: { month: 'long', year: 'numeric' },
};

/** Turns a Date, a timestamp or an ISO string into a valid Date, or null. */
export function toDate(value: Date | string | number | null | undefined): Date | null {
  if (value === null || value === undefined || value === '') return null;
  const d = value instanceof Date ? new Date(value.getTime()) : new Date(value);
  return Number.isNaN(d.getTime()) ? null : d;
}

/**
 * Formats a date in the language's locale, calendar and digits.
 * `style` is a named style or full `Intl.DateTimeFormatOptions` (add `timeZone` there if needed).
 */
export function formatDate(value: Date | string | number | null | undefined, lang: ResolvedLanguage,
                           style: DateStyle | Intl.DateTimeFormatOptions = 'date', fallback = ''): string {
  const d = toDate(value);
  if (!d) return fallback;
  const options = typeof style === 'string' ? DATE_STYLES[style] : style;
  if (!options) throw new Error(`ngx-bidi-kit: unknown date style "${String(style)}"`);
  return finish(new Intl.DateTimeFormat(lang.locale, options).format(d), lang);
}
