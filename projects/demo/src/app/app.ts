import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { CdkMenu, CdkMenuItem, CdkMenuTrigger } from '@angular/cdk/menu';
import { BIDI_KIT, BkLanguageService } from 'ngx-bidi-kit';
import { Lang, TEXTS, TextKey } from './texts';

@Component({
  selector: 'demo-root',
  imports: [BIDI_KIT, CdkMenuTrigger, CdkMenu, CdkMenuItem],
  templateUrl: './app.html',
  styleUrl: './app.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class App {
  protected readonly lang = inject(BkLanguageService);

  /** Fixed sample values, so every screenshot is comparable. */
  protected readonly sample = {
    number: 1234567.891,
    amount: 1234.5,
    ratio: 0.125,
    day: new Date(2026, 8, 30, 14, 5),
    dateTime: '30/09/2026 14:05',
    progress: '0 %',
    phone: '+212 6 12 34 56 78',
    reference: 'INV-2026-0042',
    ip: '::1',
    customers: ['مريم العلوي', 'Sarah O’Neil', 'יעל כהן', 'ACME (Maroc)'],
  };

  protected t(key: TextKey): string {
    return TEXTS[key][this.lang.code() as Lang];
  }
}
