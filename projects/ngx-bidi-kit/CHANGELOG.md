# Changelog

## 1.0.2 — 2026-12-17
- Documentation: link to the Zellige UI live demo; the repository README now describes the 1.0.1 CSS checks.

## 1.0.1 — 2026-12-06

`bidi-kit css` finds three more kinds of styles that break right-to-left pages (reported by real use on a
53-component library):
- asymmetric box shorthands — `inset: 0 auto 0 0`, `margin: 0 8px 0 16px`, `padding`, `border-width`… whose right and
  left values differ (rule `physical-shorthand`);
- asymmetric `border-radius` such as `8px 0 0 8px`;
- Angular style bindings on a physical side in templates and host metadata — `[style.left.%]`,
  `[style.margin-right.px]` (rule `physical-binding`), in `.html` and component `.ts` files.

## 1.0.0 — 2026-12-06

First release.

- `provideBidiKit`, `BkLanguageService`: language switching without reload, `<html lang dir>`, stored choice,
  browser detection, synchronous listeners, configuration checked at startup.
- `withCdkDirectionality()` (`ngx-bidi-kit/cdk`): keeps the Angular CDK direction in step.
- Pipes `bkNumber`, `bkPercent`, `bkMoney`, `bkDate` and the matching functions; per-language digits, calendar and
  direction marks; presets `ENGLISH`, `FRENCH`, `ARABIC`, `TRILINGUAL_EN_FR_AR`.
- Directives `[bkLtr]` and `[bkAuto]`.
- Command line `bidi-kit translations` and `bidi-kit css`.
