import { BkDatePipe, BkMoneyPipe, BkNumberPipe, BkPercentPipe } from './pipes';
import { BkAutoDirective, BkLtrDirective } from './directives';

/** Every pipe and directive, for a component's `imports: [BIDI_KIT]`. */
export const BIDI_KIT = [BkNumberPipe, BkPercentPipe, BkMoneyPipe, BkDatePipe, BkLtrDirective, BkAutoDirective] as const;
