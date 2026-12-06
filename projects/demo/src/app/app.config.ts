import { ApplicationConfig, provideBrowserGlobalErrorListeners, provideZonelessChangeDetection } from '@angular/core';
import { TRILINGUAL_EN_FR_AR, provideBidiKit } from 'ngx-bidi-kit';
import { withCdkDirectionality } from 'ngx-bidi-kit/cdk';

export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    provideZonelessChangeDetection(),
    provideBidiKit({ languages: TRILINGUAL_EN_FR_AR, defaultLanguage: 'en' }, withCdkDirectionality()),
  ],
};
