import { Directive } from '@angular/core';

/**
 * `[bkLtr]` — the content always reads left-to-right, as one isolated block, even in an RTL page.
 *
 * Use it on the INLINE element that holds a value made of digits and punctuation: a date with a
 * time (`30/09/2026 14:05`), a percentage (`0 %`), a phone number, an IBAN, an IP address (`::1`),
 * a reference (`INV-2026-0042`), a code snippet. Such text has no strong letter of its own, so in an
 * Arabic or Hebrew page its pieces follow the page and appear reversed (`14:05 30/09/2026`).
 *
 * Put it on a `<span>` around the value, not on the cell or paragraph that contains it: on a block
 * it would also flip the block's alignment.
 */
@Directive({
  selector: '[bkLtr]',
  host: { dir: 'ltr', style: 'unicode-bidi: isolate' },
})
export class BkLtrDirective {}

/**
 * `[bkAuto]` — for text typed by users (names, comments, addresses): its direction is taken from
 * its own first strong letter, and it is isolated from the surrounding text. An Arabic name in an
 * English table, or an English product name in an Arabic sentence, no longer drags the
 * punctuation around it.
 */
@Directive({
  selector: '[bkAuto]',
  host: { dir: 'auto', style: 'unicode-bidi: isolate' },
})
export class BkAutoDirective {}
