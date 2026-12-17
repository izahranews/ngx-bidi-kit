# ngx-bidi-kit

**Right-to-left and multilingual toolkit for Angular 21.** Switch between English, French and Arabic (or Hebrew,
Persian, Urdu...) without reloading, format numbers and dates that read correctly in Arabic, keep phone numbers and
dates from turning around in right-to-left pages, and catch translation and CSS mistakes before your users do.

Free and open source (MIT). No runtime dependency besides Angular.

| Problem you will meet | What the kit does |
|---|---|
| After switching to Arabic without a reload, menus, tooltips and dropdowns open on the wrong side or off screen | Keeps the Angular CDK `Directionality` in step (`withCdkDirectionality()`) |
| `ar-SA` shows `١٬٢٣٤٫٥` and a Hijri year; `fa` shows a Solar Hijri year, while your server stores Gregorian dates | Per-language choice of digits and calendar; Gregorian by default |
| `30/09/2026 14:05`, `0 %`, `::1` or a phone number display reversed in an Arabic page | `[bkLtr]` isolates the value so it reads as typed |
| An Arabic name in an English sentence drags the punctuation around it | `[bkAuto]` isolates user-typed text |
| A key is missing in `ar.json`, a `{{name}}` was renamed in `fr.json`, a key is defined twice | `bidi-kit translations` fails your build |
| `margin-left`, `left: 0` or `text-align: right` break the right-to-left layout | `bidi-kit css` lists them with the logical property to use |

## Install

```bash
npm install ngx-bidi-kit
```

`@angular/cdk` is optional: install it only if you use `withCdkDirectionality()` (you need it if you use CDK
overlays, menus or Angular Material).

## Quick start

```ts
// app.config.ts
import { provideBidiKit, TRILINGUAL_EN_FR_AR } from 'ngx-bidi-kit';
import { withCdkDirectionality } from 'ngx-bidi-kit/cdk';

export const appConfig: ApplicationConfig = {
  providers: [
    provideBidiKit({ languages: TRILINGUAL_EN_FR_AR, defaultLanguage: 'en' }, withCdkDirectionality()),
  ],
};
```

```ts
// any component
import { BIDI_KIT, BkLanguageService } from 'ngx-bidi-kit';

@Component({
  imports: [BIDI_KIT],
  template: `
    @for (l of lang.languages; track l.code) {
      <button [attr.lang]="l.code" [attr.aria-pressed]="l.code === lang.code()" (click)="lang.use(l.code)">{{ l.label }}</button>
    }
    <p>{{ invoice.total | bkMoney: invoice.currency }} · {{ invoice.date | bkDate: 'long' }}</p>
    <p>Last login: <span bkLtr>{{ lastLogin | bkDate: 'datetime' }}</span></p>
    <p>Customer: <span bkAuto>{{ customer.name }}</span></p>
  `,
})
export class InvoiceComponent {
  protected readonly lang = inject(BkLanguageService);
}
```

## Languages

```ts
interface BkLanguage {
  code: string;                    // 'en', 'fr', 'ar', 'ar-MA', 'he'...
  label: string;                   // shown in a switcher, in the language itself
  dir?: 'ltr' | 'rtl';             // default: computed from code
  locale?: string;                 // locale for formatting; default: code
  numerals?: 'latn' | 'native';    // default: native (what the locale says)
  calendar?: string;               // default: 'gregory'
  bidiMarks?: 'keep' | 'strip';    // default: 'keep'
}
```

Presets: `ENGLISH`, `FRENCH`, `ARABIC` (Arabic with Latin digits, as written in the Maghreb and in most business
software) and `TRILINGUAL_EN_FR_AR`. For the Gulf or Egypt, use `{ code: 'ar', label: 'العربية' }` (native digits).

Configuration mistakes (no language, a duplicate, a default that is not in the list, an invalid locale or calendar)
throw a readable error at startup, not a blank page later.

### Formatting policy (the defaults, and why)

| Default | Why | Change it with |
|---|---|---|
| Gregorian calendar | Browsers may show a Hijri year for `ar-SA` and a Solar Hijri year for `fa`; your data is Gregorian | `calendar: 'islamic-umalqura'`, `'persian'`... |
| The locale's own digits | Correct for each locale | `numerals: 'latn'` (the `ARABIC` preset does it) |
| Direction marks kept | They make Arabic dates read in Arabic order (day first, on the right) | `bidiMarks: 'strip'`: dates and numbers read exactly as in French or English |
| No `-0.00` | A rounded `-0.004` or a `-0` is shown as `0.00` | — |
| Unknown currency → plain number | Printing a currency you are not sure of states a false amount | — |

## Language service

| Member | |
|---|---|
| `languages` | every configured language, resolved |
| `language()`, `code()`, `dir()`, `isRtl()` | signals of the current language |
| `use(code)` | switches language (case-insensitive); returns `false` and changes nothing if `code` is not configured |
| `onChange(listener, { emitCurrent })` | called **synchronously** on every switch; returns an unsubscribe function |

The first language is, in order: the user's stored choice, then the browser's preferred languages (exact match
first, then `ar-MA` → `ar`), then `defaultLanguage`. `<html lang>` and `<html dir>` are set before the first render.
The choice is stored in `localStorage` (`storageKey`, default `bk-language`; `null` to disable); a blocked storage is
tolerated. On the server (server-side rendering), storage and browser detection are skipped and the default
language is used.

## Pipes and functions

| Pipe | Example | Function |
|---|---|---|
| `bkNumber` | `{{ 1234.5 \| bkNumber }}` → `1,234.5` | `formatNumber(value, lang, options?)` |
| `bkPercent` | `{{ 0.125 \| bkPercent }}` → `12.5%` | `formatPercent(value, lang, options?)` |
| `bkMoney` | `{{ 1234.5 \| bkMoney: 'EUR' }}` → `€1,234.50` | `formatMoney(value, currency, lang, options?)` |
| `bkDate` | `{{ d \| bkDate: 'datetime' }}` | `formatDate(value, lang, style?)` |

Date styles: `date`, `datetime`, `time`, `long`, `monthYear`, or any `Intl.DateTimeFormatOptions` (add `timeZone`
there if needed). Every pipe and function accepts a last `fallback` argument (default `''`) used for `null`,
`undefined`, `NaN` or an invalid date — never "NaN" or "Invalid Date" on screen. The pipes follow language switches and
only recompute when the value, the arguments or the language change. The functions take a resolved language
(`inject(BkLanguageService).language()` or `resolveLanguage(...)`), so they work in services and tests too.

## Bidi directives

- **`[bkLtr]`** — on the inline element holding a value made of digits and punctuation: a date with a time, a
  percentage, a phone number, an IBAN, an IP address, a reference, code. In a right-to-left page, such text has no
  letter to give it a direction and its pieces appear reversed (`14:05 30/09/2026`). Put it on a `<span>` around the
  value, not on the table cell or paragraph: on a block it would also flip the block's alignment.
- **`[bkAuto]`** — on text typed by users (names, comments, addresses): its direction comes from its own first letter
  and it is isolated from the sentence around it.

## Angular CDK and Material

The CDK reads `<html dir>` once, at startup. `withCdkDirectionality()` updates it synchronously on every switch and
emits `Directionality.change`, so everything that reads the CDK direction (overlays, menus, tooltips, drag and
drop, and Angular Material components, which are built on it) follows the new direction without a reload. A browser
test proves it on a CDK menu.

## Translation libraries

ngx-bidi-kit decides the language; your translation library follows it. Both recipes are covered by tests.

```ts
// ngx-translate
provideAppInitializer(() => {
  const translate = inject(TranslateService);
  inject(BkLanguageService).onChange((lang) => translate.use(lang.code), { emitCurrent: true });
}),
```

```ts
// Transloco
provideAppInitializer(() => {
  const transloco = inject(TranslocoService);
  inject(BkLanguageService).onChange((lang) => transloco.setActiveLang(lang.code), { emitCurrent: true });
}),
```

## Command line checks

```bash
npx bidi-kit translations src/assets/i18n --base en [--allow bidi-kit.allow.json] [--json]
npx bidi-kit css src [--json]
```

Exit code `0` = no problem, `1` = problems found, `2` = wrong usage: add them to your CI.

**`translations`** compares every `<lang>.json` with the base language and reports: invalid JSON (with the line),
**duplicate keys** (which `JSON.parse` silently hides), values that are not strings, missing and extra keys, empty
values, different placeholders (`{{name}}` and ICU arguments, including those inside `plural`/`select`), a sentence of
two words or more identical to the base language, and Latin words with no right-to-left letter in an RTL file. URLs,
e-mail addresses and acronyms (PDF, VAT) are not counted as untranslated. Words that are rightly identical (brand
names) go in an allow file:

```json
{ "sameAsBase": ["app.brand"], "rtlWithoutRtlText": ["app.brand", "export.excel"] }
```

**`css`** scans `.css`, `.scss`, `.sass`, `.less` and the `styles` of Angular components, and reports physical
properties and values (`margin-left`, `padding-right`, `border-left`, `left`, `right`, corner radii, `text-align`,
`float`, `clear` set to `left`/`right`) with their logical replacement (`margin-inline-start`, `inset-inline-end`,
`text-align: end`...). It also reports shorthands whose right and left values differ (`inset: 0 auto 0 0`,
`margin: 0 8px 0 16px`, `border-radius: 8px 0 0 8px`) and, in templates and component files, style bindings on a
physical side (`[style.left.%]`, `[style.margin-right.px]`). Comments and strings are ignored. Silence a line on purpose
with `/* bidi-kit-ignore */` (`<!-- bidi-kit-ignore -->` in a template), or the next one with
`/* bidi-kit-ignore-next-line */`. Not detected: transforms such as `translateX(-100%)`, and `[ngStyle]` objects.

## Compatibility

Angular 21, standalone APIs (tested with zoneless change detection). Browsers supported by Angular 21. Tested in Chromium (real rendering, with
Playwright) and in Node; not yet tested in Firefox and Safari. Exact formatted strings come from each browser's CLDR
data and may differ slightly between browsers and versions.

## Demo

`npm start` in the repository, then switch languages: every feature is on one page, with the problem and the fix side
by side.

## Need the whole interface?

This kit covers language and direction. If you also need the screens, we sell
[Zellige UI](https://izwebservices.gumroad.com/l/zellige-ui?utm_source=npm&utm_medium=readme&utm_campaign=ngx-bidi-kit), an Angular 21
admin UI kit with forms, tables, charts and an application shell, all working right to left.
[Try the live demo in Arabic](https://zellige.izwebservices.ma/?lang=ar). `ngx-bidi-kit` does not depend on it and stays free.

## License

MIT © 2026 IZ WEB SERVICES. See `LICENSE`.
