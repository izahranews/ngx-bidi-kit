import { EnvironmentProviders, inject, makeEnvironmentProviders, provideEnvironmentInitializer } from '@angular/core';
import { Directionality } from '@angular/cdk/bidi';
import { BkLanguageService } from 'ngx-bidi-kit';

/**
 * Keeps the Angular CDK `Directionality` (used by overlays, menus, tooltips, drag and drop, Angular
 * Material) in step with the language.
 *
 * Why it is needed: `Directionality` reads `<html dir>` ONCE, when it is created, and never looks
 * again. After a language switch without reload, `<html dir>` says `rtl` but every menu, tooltip
 * and dropdown is still positioned as if the page were `ltr`: they open on the wrong side, or
 * partly off screen. This feature updates the CDK synchronously on each switch, before anything is
 * repositioned, and emits `Directionality.change` so open overlays recompute their position.
 *
 *   provideBidiKit({ ... }, withCdkDirectionality())
 */
export function withCdkDirectionality(): EnvironmentProviders {
  return makeEnvironmentProviders([
    provideEnvironmentInitializer(() => {
      const cdk = inject(Directionality);
      inject(BkLanguageService).onChange(
        (lang) => {
          if (cdk.value === lang.dir) return;
          cdk.valueSignal.set(lang.dir);
          cdk.change.emit(lang.dir);
        },
        { emitCurrent: true },
      );
    }),
  ]);
}
