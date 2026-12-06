import { InjectionToken } from '@angular/core';
import { BkLanguage, resolveLanguage } from './languages';

/** Configuration passed to `provideBidiKit`. */
export interface BidiKitConfig {
  /** The languages offered, in the order a switcher should show them. */
  readonly languages: readonly BkLanguage[];
  /** Code of the language used when nothing else decides. Must be one of `languages`. */
  readonly defaultLanguage: string;
  /** localStorage key that remembers the user's choice. `null` disables storage. Default: `bk-language`. */
  readonly storageKey?: string | null;
  /** Pick the browser's preferred language on the first visit. Default: `true`. */
  readonly detectBrowserLanguage?: boolean;
}

/** The validated configuration. */
export const BIDI_KIT_CONFIG = new InjectionToken<Required<BidiKitConfig>>('BIDI_KIT_CONFIG');

/** Checks a configuration and fills in its defaults. Throws a readable error on a mistake. */
export function validateConfig(config: BidiKitConfig): Required<BidiKitConfig> {
  const fail = (msg: string): never => {
    throw new Error(`ngx-bidi-kit: ${msg}`);
  };
  if (!config || !Array.isArray(config.languages) || config.languages.length === 0) {
    fail('`languages` must contain at least one language.');
  }
  const seen = new Set<string>();
  for (const lang of config.languages) {
    if (!lang || typeof lang.code !== 'string' || !lang.code.trim()) fail('every language needs a `code`.');
    if (typeof lang.label !== 'string' || !lang.label.trim()) fail(`language "${lang.code}" needs a \`label\`.`);
    const key = lang.code.toLowerCase();
    if (seen.has(key)) fail(`language "${lang.code}" is listed twice.`);
    seen.add(key);
    try {
      resolveLanguage(lang);
    } catch (e) {
      fail(`language "${lang.code}" has an invalid locale or calendar (${(e as Error).message}).`);
    }
  }
  if (!seen.has(String(config.defaultLanguage).toLowerCase())) {
    fail(`defaultLanguage "${config.defaultLanguage}" is not one of the configured languages.`);
  }
  return {
    languages: config.languages,
    defaultLanguage: config.defaultLanguage,
    storageKey: config.storageKey === undefined ? 'bk-language' : config.storageKey,
    detectBrowserLanguage: config.detectBrowserLanguage ?? true,
  };
}
