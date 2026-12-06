/*
 * withCdkDirectionality, tested against the BUILT package (`ngx-bidi-kit` resolves to dist/), the
 * same code a user installs. Run `ng build ngx-bidi-kit` first (the `test` script does).
 */
import { provideZonelessChangeDetection } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Directionality } from '@angular/cdk/bidi';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { BkLanguageService, TRILINGUAL_EN_FR_AR, provideBidiKit } from 'ngx-bidi-kit';
import { withCdkDirectionality } from '../../cdk/src/public-api';

beforeEach(() => {
  localStorage.clear();
  document.documentElement.setAttribute('dir', 'ltr');
  vi.spyOn(window.navigator, 'languages', 'get').mockReturnValue(['en-US']);
});
afterEach(() => {
  vi.restoreAllMocks();
  TestBed.resetTestingModule();
});

function start(withCdk: boolean) {
  TestBed.configureTestingModule({
    providers: [
      provideZonelessChangeDetection(),
      withCdk
        ? provideBidiKit({ languages: TRILINGUAL_EN_FR_AR, defaultLanguage: 'en' }, withCdkDirectionality())
        : provideBidiKit({ languages: TRILINGUAL_EN_FR_AR, defaultLanguage: 'en' }),
    ],
  });
  return { lang: TestBed.inject(BkLanguageService), cdk: TestBed.inject(Directionality) };
}

describe('withCdkDirectionality', () => {
  it('without it, the CDK keeps the direction it read at startup (the problem this feature solves)', () => {
    const { lang, cdk } = start(false);
    expect(cdk.value).toBe('ltr');
    lang.use('ar');
    expect(document.documentElement.dir).toBe('rtl');
    expect(cdk.value).toBe('ltr'); // stale: overlays would still open as in a left-to-right page
  });

  it('with it, the CDK follows every switch synchronously and emits change once per switch', () => {
    const { lang, cdk } = start(true);
    const emitted: string[] = [];
    cdk.change.subscribe((d) => emitted.push(d));
    lang.use('ar');
    expect(cdk.value).toBe('rtl');
    expect(cdk.valueSignal()).toBe('rtl');
    lang.use('fr');
    expect(cdk.value).toBe('ltr');
    lang.use('en'); // ltr → ltr: nothing to tell the CDK
    expect(emitted).toEqual(['rtl', 'ltr']);
  });

  it('applies a stored RTL language to the CDK at startup', () => {
    localStorage.setItem('bk-language', 'ar');
    const { cdk } = start(true);
    expect(cdk.value).toBe('rtl');
  });
});
