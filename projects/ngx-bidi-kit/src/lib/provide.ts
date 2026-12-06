import { EnvironmentProviders, inject, makeEnvironmentProviders, provideAppInitializer } from '@angular/core';
import { BidiKitConfig, BIDI_KIT_CONFIG, validateConfig } from './config';
import { BkLanguageService } from './language.service';

/**
 * Sets up ngx-bidi-kit. The language is applied to `<html lang dir>` before the first render.
 *
 *   providers: [provideBidiKit({ languages: TRILINGUAL_EN_FR_AR, defaultLanguage: 'en' }, withCdkDirectionality())]
 */
export function provideBidiKit(config: BidiKitConfig, ...features: EnvironmentProviders[]): EnvironmentProviders {
  const valid = validateConfig(config);
  return makeEnvironmentProviders([
    { provide: BIDI_KIT_CONFIG, useValue: valid },
    provideAppInitializer(() => {
      inject(BkLanguageService);
    }),
    ...features,
  ]);
}
