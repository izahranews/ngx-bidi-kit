import { Pipe, PipeTransform, inject } from '@angular/core';
import { BkLanguageService } from './language.service';
import { DateStyle, formatDate, formatMoney, formatNumber, formatPercent } from './format';

/**
 * The pipes follow the language when it changes (they are impure) but only recompute when the
 * value, the arguments or the language actually change: the last result is cached.
 */
abstract class CachedPipe {
  protected readonly lang = inject(BkLanguageService);
  private key: unknown[] | null = null;
  private result = '';

  protected cached(args: unknown[], compute: () => string): string {
    const key = [this.lang.language(), ...args];
    if (this.key && this.key.length === key.length && this.key.every((k, i) => sameArg(k, key[i]))) {
      return this.result;
    }
    this.key = key;
    this.result = compute();
    return this.result;
  }
}

function sameArg(a: unknown, b: unknown): boolean {
  if (a instanceof Date && b instanceof Date) return a.getTime() === b.getTime();
  if (Number.isNaN(a) && Number.isNaN(b)) return true;
  if (a && b && typeof a === 'object' && typeof b === 'object') return JSON.stringify(a) === JSON.stringify(b);
  return a === b;
}

/** `{{ 1234.5 | bkNumber }}` → `1,234.5` · `{{ x | bkNumber: { minimumFractionDigits: 2 } }}` */
@Pipe({ name: 'bkNumber', pure: false })
export class BkNumberPipe extends CachedPipe implements PipeTransform {
  transform(value: number | null | undefined, options?: Intl.NumberFormatOptions, fallback = ''): string {
    return this.cached([value, options, fallback], () => formatNumber(value, this.lang.language(), options, fallback));
  }
}

/** `{{ 0.25 | bkPercent }}` → `25%` (the value is a ratio). */
@Pipe({ name: 'bkPercent', pure: false })
export class BkPercentPipe extends CachedPipe implements PipeTransform {
  transform(value: number | null | undefined, options?: Intl.NumberFormatOptions, fallback = ''): string {
    return this.cached([value, options, fallback], () => formatPercent(value, this.lang.language(), options, fallback));
  }
}

/** `{{ 1234.5 | bkMoney: 'MAD' }}` → `MAD 1,234.50` (en) · `1 234,50 MAD` (fr). */
@Pipe({ name: 'bkMoney', pure: false })
export class BkMoneyPipe extends CachedPipe implements PipeTransform {
  transform(value: number | null | undefined, currency: string | null | undefined,
            options?: Intl.NumberFormatOptions, fallback = ''): string {
    return this.cached([value, currency, options, fallback],
      () => formatMoney(value, currency, this.lang.language(), options, fallback));
  }
}

/** `{{ order.date | bkDate }}` · `{{ d | bkDate: 'datetime' }}` · `{{ d | bkDate: { month: 'short' } }}` */
@Pipe({ name: 'bkDate', pure: false })
export class BkDatePipe extends CachedPipe implements PipeTransform {
  transform(value: Date | string | number | null | undefined,
            style: DateStyle | Intl.DateTimeFormatOptions = 'date', fallback = ''): string {
    return this.cached([value, style, fallback], () => formatDate(value, this.lang.language(), style, fallback));
  }
}
