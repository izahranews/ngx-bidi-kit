/*
 * The README recipes, run for real: ngx-bidi-kit drives ngx-translate and Transloco.
 */
import { inject, provideAppInitializer, provideZonelessChangeDetection } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { TranslateService, provideTranslateService } from '@ngx-translate/core';
import { TranslocoService, provideTransloco } from '@jsverse/transloco';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { BkLanguageService } from './language.service';
import { TRILINGUAL_EN_FR_AR } from './languages';
import { provideBidiKit } from './provide';

beforeEach(() => {
  localStorage.clear();
  vi.spyOn(window.navigator, 'languages', 'get').mockReturnValue(['en-US']);
});
afterEach(() => {
  vi.restoreAllMocks();
  TestBed.resetTestingModule();
});

describe('README recipe: ngx-translate', () => {
  it('follows every language switch, starting with the initial language', () => {
    localStorage.setItem('bk-language', 'fr');
    TestBed.configureTestingModule({
      providers: [
        provideZonelessChangeDetection(),
        provideBidiKit({ languages: TRILINGUAL_EN_FR_AR, defaultLanguage: 'en' }),
        provideTranslateService({ fallbackLang: 'en' }),
        // --- recipe ---
        provideAppInitializer(() => {
          const translate = inject(TranslateService);
          inject(BkLanguageService).onChange((lang) => translate.use(lang.code), { emitCurrent: true });
        }),
        // --------------
      ],
    });
    const translate = TestBed.inject(TranslateService);
    translate.setTranslation('fr', { hi: 'Bonjour' });
    translate.setTranslation('ar', { hi: 'مرحبا' });
    const lang = TestBed.inject(BkLanguageService);
    expect(translate.getCurrentLang()).toBe('fr');
    expect(translate.instant('hi')).toBe('Bonjour');
    lang.use('ar');
    expect(translate.getCurrentLang()).toBe('ar');
    expect(translate.instant('hi')).toBe('مرحبا');
  });
});

describe('README recipe: Transloco', () => {
  it('follows every language switch, starting with the initial language', () => {
    localStorage.setItem('bk-language', 'ar');
    TestBed.configureTestingModule({
      providers: [
        provideZonelessChangeDetection(),
        provideBidiKit({ languages: TRILINGUAL_EN_FR_AR, defaultLanguage: 'en' }),
        provideTransloco({ config: { availableLangs: ['en', 'fr', 'ar'], defaultLang: 'en' } }),
        // --- recipe ---
        provideAppInitializer(() => {
          const transloco = inject(TranslocoService);
          inject(BkLanguageService).onChange((lang) => transloco.setActiveLang(lang.code), { emitCurrent: true });
        }),
        // --------------
      ],
    });
    const transloco = TestBed.inject(TranslocoService);
    expect(transloco.getActiveLang()).toBe('ar');
    TestBed.inject(BkLanguageService).use('fr');
    expect(transloco.getActiveLang()).toBe('fr');
  });
});
