/** Text direction of a language. */
export type Direction = 'ltr' | 'rtl';

/**
 * One language your application offers.
 *
 * Only `code` and `label` are required. Everything else has a safe default, and every default is
 * a deliberate choice documented in the README ("Formatting policy").
 */
export interface BkLanguage {
  /** BCP 47 code used for `<html lang>` and for storage, e.g. `en`, `fr`, `ar`, `ar-MA`, `he`. */
  readonly code: string;
  /** Name shown in a language switcher, written in the language itself (`English`, `Français`, `العربية`). */
  readonly label: string;
  /** Text direction. Default: computed from `code` (Arabic, Hebrew, Persian, Urdu... are RTL). */
  readonly dir?: Direction;
  /** Locale used to format numbers and dates. Default: `code`. */
  readonly locale?: string;
  /**
   * Digits used when formatting. `latn` = 0123456789, `native` = the locale's own digits
   * (for example Arabic-Indic ٠١٢٣ for `ar-SA` or `ar-EG`). Default: `native` (what the locale says).
   */
  readonly numerals?: 'latn' | 'native';
  /**
   * Calendar used for dates. Default: `gregory`. Without it, a browser may silently show a Hijri
   * date for `ar-SA` or a Solar Hijri date for `fa`, while your server stores Gregorian dates.
   * Set it explicitly (`islamic-umalqura`, `persian`...) when that is what your users expect.
   */
  readonly calendar?: string;
  /**
   * Invisible direction marks (U+200E, U+200F, U+061C) that the browser inserts in formatted
   * numbers and dates. `keep` (default) follows the locale's own reading order: in Arabic, the day of
   * `30/9/2026` is read first, on the right. `strip` removes them, so the value reads exactly as in
   * French or English (common in the Maghreb).
   */
  readonly bidiMarks?: 'keep' | 'strip';
}

/** Primary language subtags written right-to-left. */
const RTL_LANGUAGES = new Set(['ar', 'arc', 'ckb', 'dv', 'fa', 'he', 'iw', 'ks', 'nqo', 'ps', 'sd',
  'syr', 'ug', 'ur', 'yi']);
/** Scripts written right-to-left, when a code names its script (`az-Arab`, `pa-Arab`). */
const RTL_SCRIPTS = new Set(['adlm', 'arab', 'hebr', 'nkoo', 'rohg', 'syrc', 'thaa']);

/** Direction of a BCP 47 code: `ar`, `ar-MA`, `he`, `fa-IR`, `pa-Arab` are `rtl`; `en`, `fr`, `az-Latn` are `ltr`. */
export function directionOf(code: string): Direction {
  const parts = code.trim().toLowerCase().replace(/_/g, '-').split('-');
  const script = parts.slice(1).find((p) => p.length === 4);
  if (script) return RTL_SCRIPTS.has(script) ? 'rtl' : 'ltr';
  if (parts[0] === 'ku') return 'ltr'; // Kurdish without script: Kurmanji, Latin script
  return RTL_LANGUAGES.has(parts[0]) ? 'rtl' : 'ltr';
}

/** English. */
export const ENGLISH: BkLanguage = { code: 'en', label: 'English' };
/** French. */
export const FRENCH: BkLanguage = { code: 'fr', label: 'Français' };
/** Arabic with Latin digits, as written in Morocco, Algeria and Tunisia, and in most business software. */
export const ARABIC: BkLanguage = { code: 'ar', label: 'العربية', numerals: 'latn' };

/** English, French and Arabic, ready to pass to `provideBidiKit`. */
export const TRILINGUAL_EN_FR_AR: readonly BkLanguage[] = [ENGLISH, FRENCH, ARABIC];

/** A language with every option filled in. */
export interface ResolvedLanguage {
  readonly code: string;
  readonly label: string;
  readonly dir: Direction;
  /** The locale actually handed to `Intl`, Unicode extensions included (e.g. `ar-u-ca-gregory-nu-latn`). */
  readonly locale: string;
  readonly bidiMarks: 'keep' | 'strip';
}

/** Fills in the defaults of a language. Throws on an invalid locale, so a typo fails at startup. */
export function resolveLanguage(lang: BkLanguage): ResolvedLanguage {
  const base = new Intl.Locale(lang.locale ?? lang.code);
  const options: Intl.LocaleOptions = { calendar: lang.calendar ?? 'gregory' };
  if (lang.numerals === 'latn') options.numberingSystem = 'latn';
  const locale = new Intl.Locale(base.baseName, {
    ...options,
    // keep an explicit -u-nu-xxx written by the developer in `locale`
    ...(lang.numerals === undefined && base.numberingSystem ? { numberingSystem: base.numberingSystem } : {}),
  }).toString();
  return {
    code: lang.code,
    label: lang.label,
    dir: lang.dir ?? directionOf(lang.code),
    locale,
    bidiMarks: lang.bidiMarks ?? 'keep',
  };
}
