import { describe, expect, it } from 'vitest';
import { ARABIC, ENGLISH, FRENCH, directionOf, resolveLanguage } from './languages';
import { formatDate, formatMoney, formatNumber, formatPercent, stripBidiMarks, toDate } from './format';

/*
 * Expected strings are written BY HAND from the CLDR conventions (not produced by the code under
 * test). NNBSP = U+202F (French thousands separator), NBSP = U+00A0.
 */
const NNBSP = ' ';
const NBSP = ' ';
const RLM = '‏';
const en = resolveLanguage(ENGLISH);
const fr = resolveLanguage(FRENCH);
const ar = resolveLanguage(ARABIC);
const arSA = resolveLanguage({ code: 'ar-SA', label: 'ar-SA' });
const arStrip = resolveLanguage({ ...ARABIC, bidiMarks: 'strip' });
const fa = resolveLanguage({ code: 'fa', label: 'fa', numerals: 'latn' });
const faPersian = resolveLanguage({ code: 'fa', label: 'fa', numerals: 'latn', calendar: 'persian' });

const ARABIC_INDIC = /[٠-٩۰-۹]/;
const MARKS = /[‎‏؜]/;

describe('directionOf', () => {
  it.each([
    ['ar', 'rtl'], ['ar-MA', 'rtl'], ['AR_ma', 'rtl'], ['he', 'rtl'], ['iw', 'rtl'], ['fa-IR', 'rtl'], ['ur', 'rtl'],
    ['ckb', 'rtl'], ['pa-Arab', 'rtl'], ['az-Arab', 'rtl'], ['ku', 'ltr'], ['ku-Arab', 'rtl'], ['en', 'ltr'],
    ['fr-FR', 'ltr'], ['az-Latn', 'ltr'], ['uz-Arab-AF', 'rtl'], ['sd-Deva', 'ltr'], ['zh-Hant', 'ltr'], ['tr', 'ltr'],
  ])('%s → %s', (code, dir) => expect(directionOf(code)).toBe(dir));
});

describe('resolveLanguage', () => {
  it('forces the Gregorian calendar and adds Latin digits when asked', () => {
    expect(ar.locale).toBe('ar-u-ca-gregory-nu-latn');
    expect(en.locale).toBe('en-u-ca-gregory');
    expect(ar.dir).toBe('rtl');
    expect(en.dir).toBe('ltr');
  });
  it('keeps an explicit numbering system written in the locale', () => {
    expect(resolveLanguage({ code: 'ar', label: 'x', locale: 'ar-u-nu-latn' }).locale).toBe('ar-u-ca-gregory-nu-latn');
  });
  it('lets dir be forced', () => {
    expect(resolveLanguage({ code: 'en', label: 'x', dir: 'rtl' }).dir).toBe('rtl');
  });
  it('rejects an invalid locale at startup', () => {
    expect(() => resolveLanguage({ code: 'en', label: 'x', locale: 'not a locale!' })).toThrow();
  });
});

describe('formatNumber — hand-written expectations', () => {
  it('formats in each language', () => {
    expect(formatNumber(1234567.5, en)).toBe('1,234,567.5');
    expect(formatNumber(1234567.5, fr)).toBe(`1${NNBSP}234${NNBSP}567,5`);
    expect(formatNumber(1234567.5, ar)).toBe('1,234,567.5');
    expect(formatNumber(1234567.5, arSA)).toBe('١٬٢٣٤٬٥٦٧٫٥');
    expect(formatNumber(-3, en)).toBe('-3');
    expect(formatNumber(0, ar)).toBe('0');
  });
  it('gives the fallback for absent or unreadable values', () => {
    for (const v of [null, undefined, NaN, Infinity, -Infinity]) {
      expect(formatNumber(v as number, en)).toBe('');
      expect(formatNumber(v as number, en, {}, '—')).toBe('—');
    }
    expect(formatNumber('12' as unknown as number, en)).toBe('');
  });
  it('passes Intl options through', () => {
    expect(formatNumber(2, en, { minimumFractionDigits: 2 })).toBe('2.00');
  });
});

describe('formatPercent', () => {
  it('formats a ratio', () => {
    expect(formatPercent(0.25, en)).toBe('25%');
    expect(formatPercent(0.25, fr)).toBe(`25${NBSP}%`);
    expect(formatPercent(0.125, en)).toBe('12.5%');
    expect(stripBidiMarks(formatPercent(0.25, ar))).toBe('25%');
    expect(formatPercent(null, en)).toBe('');
  });
});

describe('formatMoney', () => {
  it('formats a known currency', () => {
    expect(formatMoney(1234.5, 'USD', en)).toBe('$1,234.50');
    expect(formatMoney(1234.5, 'eur', fr)).toBe(`1${NNBSP}234,50${NBSP}€`);
    expect(formatMoney(1234.5, 'MAD', fr)).toBe(`1${NNBSP}234,50${NBSP}MAD`);
    expect(formatMoney(1234.5, 'MAD', en, { currencyDisplay: 'code' })).toBe(`MAD${NBSP}1,234.50`);
  });
  it('never prints a currency it cannot trust: the plain number with two decimals', () => {
    for (const cur of [null, undefined, '', 'DH', 'EURO', '12$']) {
      expect(formatMoney(1234.5, cur, en)).toBe('1,234.50');
    }
  });
  it('keeps the Arabic marks by default and removes them on request', () => {
    expect(formatMoney(1234.5, 'MAD', ar)).toContain(RLM);
    expect(formatMoney(1234.5, 'MAD', arStrip)).toBe(`1,234.50${NBSP}د.م.`);
  });
});

describe('formatDate', () => {
  const d = new Date(2026, 8, 30, 14, 5); // 30 September 2026, 14:05 local time

  it('formats each named style', () => {
    expect(formatDate(d, en, 'date')).toBe('9/30/26');
    expect(formatDate(d, fr, 'date')).toBe('30/09/2026');
    expect(formatDate(d, fr, 'datetime')).toBe('30/09/2026 14:05');
    expect(formatDate(d, fr, 'long')).toBe('30 septembre 2026');
    expect(formatDate(d, en, 'monthYear')).toBe('September 2026');
    expect(formatDate(d, ar, 'monthYear')).toBe('سبتمبر 2026');
    expect(formatDate(d, arStrip, 'date')).toBe('30/9/2026');
  });
  it('accepts ISO strings and timestamps, and refuses garbage', () => {
    expect(formatDate('2026-09-30T14:05:00', fr, 'datetime')).toBe('30/09/2026 14:05');
    expect(formatDate(d.getTime(), fr)).toBe('30/09/2026');
    for (const v of [null, undefined, '', 'not a date', NaN]) expect(formatDate(v as never, fr, 'date', '—')).toBe('—');
  });
  it('shows Gregorian years unless another calendar is chosen', () => {
    expect(stripBidiMarks(formatDate(d, arSA, 'long')).replace(/[٠-٩]/g, (c) => String(c.charCodeAt(0) - 0x660))).toContain('2026');
    expect(formatDate(d, fa, 'date')).toContain('2026');
    expect(formatDate(d, faPersian, 'date')).toContain('1405');
  });
  it('rejects an unknown style name', () => {
    expect(() => formatDate(d, en, 'weird' as never)).toThrow(/unknown date style/);
  });
  it('does not mutate a Date it receives', () => {
    const copy = new Date(d.getTime());
    formatDate(d, en);
    expect(d.getTime()).toBe(copy.getTime());
    expect(toDate(d)).not.toBe(d);
  });
});

/*
 * Property tests against an independent reference: a tiny English formatter written with plain
 * string operations, compared with formatNumber on 2 000 random values.
 */
function referenceEnglish(v: number, decimals: number): string {
  const [int, frac] = Math.abs(v).toFixed(decimals).split('.');
  const grouped = int.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  const sign = v < 0 && Number(Math.abs(v).toFixed(decimals)) !== 0 ? '-' : '';
  return sign + grouped + (frac ? '.' + frac : '');
}

function random(seed: number) {
  let s = seed;
  return () => {
    s = (s * 1103515245 + 12345) % 2147483648;
    return s / 2147483648;
  };
}

describe('properties on 2 000 random values', () => {
  const rnd = random(20261206);
  const values = Array.from({ length: 2000 }, () => {
    const magnitude = 10 ** Math.floor(rnd() * 10);
    return Math.round((rnd() - 0.3) * magnitude * 100) / 100;
  });

  it('English output equals the independent reference', () => {
    for (const v of values) {
      expect(formatNumber(v, en, { minimumFractionDigits: 2, maximumFractionDigits: 2 })).toBe(referenceEnglish(v, 2));
    }
  });
  it('Arabic with Latin digits never shows Arabic-Indic digits, and reads back to the same value', () => {
    for (const v of values) {
      const s = stripBidiMarks(formatNumber(v, ar, { minimumFractionDigits: 2, maximumFractionDigits: 2 }));
      expect(ARABIC_INDIC.test(s)).toBe(false);
      expect(Number(s.replace(/,/g, '').replace('−', '-'))).toBeCloseTo(v, 2);
    }
  });
  it('strip mode never leaves a direction mark, in numbers, money and dates', () => {
    const rndDate = random(7);
    for (const v of values) {
      expect(MARKS.test(formatNumber(v, arStrip))).toBe(false);
      expect(MARKS.test(formatMoney(v, 'MAD', arStrip))).toBe(false);
      expect(MARKS.test(formatPercent(v / 100, arStrip))).toBe(false);
      const date = new Date(Date.UTC(1990, 0, 1) + rndDate() * 50 * 365 * 86400000);
      expect(MARKS.test(formatDate(date, arStrip, 'datetime'))).toBe(false);
    }
  });
  it('French output reads back to the same value', () => {
    for (const v of values) {
      const s = formatNumber(v, fr, { minimumFractionDigits: 2, maximumFractionDigits: 2 });
      expect(Number(s.replace(/[   ]/g, '').replace(',', '.').replace('−', '-'))).toBeCloseTo(v, 2);
    }
  });
});
