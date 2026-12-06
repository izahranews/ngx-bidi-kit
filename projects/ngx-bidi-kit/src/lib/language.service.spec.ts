import { Component, PLATFORM_ID, provideZonelessChangeDetection } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { BidiKitConfig, validateConfig } from './config';
import { provideBidiKit } from './provide';
import { BkLanguageService } from './language.service';
import { TRILINGUAL_EN_FR_AR } from './languages';
import { BIDI_KIT } from './bundle';

const KEY = 'bk-language';
const base: BidiKitConfig = { languages: TRILINGUAL_EN_FR_AR, defaultLanguage: 'en' };

function setBrowserLanguages(langs: string[]) {
  vi.spyOn(window.navigator, 'languages', 'get').mockReturnValue(langs);
  vi.spyOn(window.navigator, 'language', 'get').mockReturnValue(langs[0] ?? '');
}

function start(config: BidiKitConfig = base): BkLanguageService {
  TestBed.configureTestingModule({ providers: [provideZonelessChangeDetection(), provideBidiKit(config)] });
  return TestBed.inject(BkLanguageService);
}

const html = () => document.documentElement;

beforeEach(() => {
  localStorage.clear();
  html().removeAttribute('lang');
  html().removeAttribute('dir');
  setBrowserLanguages(['de-DE']);
});
afterEach(() => {
  vi.restoreAllMocks();
  TestBed.resetTestingModule();
});

describe('initial language', () => {
  it('uses the default when nothing else decides, and applies it to <html>', () => {
    const svc = start();
    expect(svc.code()).toBe('en');
    expect(html().getAttribute('lang')).toBe('en');
    expect(html().getAttribute('dir')).toBe('ltr');
  });
  it('prefers the stored choice', () => {
    localStorage.setItem(KEY, 'ar');
    const svc = start();
    expect(svc.code()).toBe('ar');
    expect(html().getAttribute('dir')).toBe('rtl');
    expect(svc.isRtl()).toBe(true);
  });
  it('ignores a stored language that is no longer configured', () => {
    localStorage.setItem(KEY, 'es');
    expect(start().code()).toBe('en');
  });
  it('matches the browser: exact first, in the user order, then on the primary subtag', () => {
    setBrowserLanguages(['es-ES', 'ar-MA', 'fr']);
    expect(start().code()).toBe('fr'); // "fr" is an exact match, ar-MA only a close one
    TestBed.resetTestingModule();
    setBrowserLanguages(['es-ES', 'ar-MA']);
    expect(start().code()).toBe('ar');
  });
  it('does not look at the browser when detection is off', () => {
    setBrowserLanguages(['fr-FR']);
    expect(start({ ...base, detectBrowserLanguage: false }).code()).toBe('en');
  });
  it('survives a storage that throws (blocked by privacy settings)', () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('SecurityError');
    });
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('QuotaExceededError');
    });
    const svc = start();
    expect(svc.code()).toBe('en');
    expect(svc.use('ar')).toBe(true);
    expect(svc.code()).toBe('ar');
  });
  it('does not touch storage when storageKey is null', () => {
    localStorage.setItem(KEY, 'ar');
    const svc = start({ ...base, storageKey: null });
    expect(svc.code()).toBe('en');
    svc.use('fr');
    expect(localStorage.getItem(KEY)).toBe('ar');
  });
});

describe('on the server', () => {
  it('skips storage and browser detection and uses the default language', () => {
    const getItem = vi.spyOn(Storage.prototype, 'getItem');
    setBrowserLanguages(['ar']);
    TestBed.configureTestingModule({
      providers: [provideZonelessChangeDetection(), { provide: PLATFORM_ID, useValue: 'server' }, provideBidiKit(base)],
    });
    const svc = TestBed.inject(BkLanguageService);
    expect(svc.code()).toBe('en');
    expect(html().getAttribute('lang')).toBe('en');
    svc.use('ar');
    expect(getItem).not.toHaveBeenCalled();
    expect(localStorage.getItem(KEY)).toBeNull();
  });
});

describe('use()', () => {
  it('switches language, direction and <html>, and remembers the choice', () => {
    const svc = start();
    expect(svc.use('AR')).toBe(true);
    expect(svc.code()).toBe('ar');
    expect(svc.dir()).toBe('rtl');
    expect(html().getAttribute('lang')).toBe('ar');
    expect(html().getAttribute('dir')).toBe('rtl');
    expect(localStorage.getItem(KEY)).toBe('ar');
    svc.use('fr');
    expect(html().getAttribute('dir')).toBe('ltr');
  });
  it('refuses an unknown language and changes nothing', () => {
    const svc = start();
    vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    expect(svc.use('xx')).toBe(false);
    expect(svc.use(undefined as unknown as string)).toBe(false);
    expect(svc.code()).toBe('en');
    expect(localStorage.getItem(KEY)).toBeNull();
  });
  it('notifies listeners synchronously, with the previous language, and lets them unsubscribe', () => {
    const svc = start();
    const seen: string[] = [];
    const off = svc.onChange((l, prev) => seen.push(`${prev?.code ?? '-'}>${l.code}:${document.documentElement.dir}`), { emitCurrent: true });
    svc.use('ar');
    svc.use('ar'); // same language: no notification
    off();
    svc.use('fr');
    expect(seen).toEqual(['->en:ltr', 'en>ar:rtl']);
  });
});

describe('configuration errors are caught at startup, with a readable message', () => {
  it.each<[string, BidiKitConfig, RegExp]>([
    ['no language', { languages: [], defaultLanguage: 'en' }, /at least one language/],
    ['duplicate', { languages: [{ code: 'en', label: 'A' }, { code: 'EN', label: 'B' }], defaultLanguage: 'en' }, /listed twice/],
    ['no label', { languages: [{ code: 'en', label: '' }], defaultLanguage: 'en' }, /needs a `label`/],
    ['bad default', { languages: TRILINGUAL_EN_FR_AR, defaultLanguage: 'de' }, /defaultLanguage "de"/],
    ['bad locale', { languages: [{ code: 'en', label: 'E', locale: '!!' }], defaultLanguage: 'en' }, /invalid locale/],
    ['bad calendar', { languages: [{ code: 'en', label: 'E', calendar: 'x' }], defaultLanguage: 'en' }, /invalid locale or calendar/],
  ])('%s', (_name, config, message) => {
    expect(() => validateConfig(config)).toThrow(message);
  });
  it('without provideBidiKit, the service explains what to do', () => {
    TestBed.configureTestingModule({ providers: [provideZonelessChangeDetection()] });
    expect(() => TestBed.inject(BkLanguageService)).toThrow(/provideBidiKit/);
  });
});

@Component({
  imports: [BIDI_KIT],
  template: `<p id="n">{{ 1234.5 | bkNumber }}</p><p id="m">{{ 1234.5 | bkMoney: 'EUR' }}</p>
    <p id="p">{{ 0.5 | bkPercent }}</p><p id="d">{{ day | bkDate: 'long' }}</p>
    <span id="ltr" bkLtr>30/09/2026 14:05</span><span id="auto" bkAuto>{{ name }}</span>`,
})
class Host {
  day = new Date(2026, 8, 30);
  name = 'مريم';
}

describe('pipes and directives in a template', () => {
  it('follow the language when it changes', async () => {
    const svc = start();
    const fixture = TestBed.createComponent(Host);
    await fixture.whenStable();
    const text = (id: string) => fixture.nativeElement.querySelector(`#${id}`).textContent.trim();
    expect(text('n')).toBe('1,234.5');
    expect(text('m')).toBe('€1,234.50');
    expect(text('p')).toBe('50%');
    expect(text('d')).toBe('September 30, 2026');
    svc.use('fr');
    fixture.detectChanges();
    expect(text('n')).toBe('1 234,5');
    expect(text('d')).toBe('30 septembre 2026');
    svc.use('ar');
    fixture.detectChanges();
    expect(text('d')).toBe('30 سبتمبر 2026');
  });
  it('directives isolate their content with the right direction', async () => {
    start();
    const fixture = TestBed.createComponent(Host);
    await fixture.whenStable();
    const ltr: HTMLElement = fixture.nativeElement.querySelector('#ltr');
    const auto: HTMLElement = fixture.nativeElement.querySelector('#auto');
    expect(ltr.getAttribute('dir')).toBe('ltr');
    expect(ltr.style.unicodeBidi).toBe('isolate');
    expect(auto.getAttribute('dir')).toBe('auto');
    expect(auto.style.unicodeBidi).toBe('isolate');
  });
});
