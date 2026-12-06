import { DOCUMENT, Injectable, PLATFORM_ID, Signal, computed, inject, isDevMode, signal } from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import { BIDI_KIT_CONFIG } from './config';
import { Direction, ResolvedLanguage, resolveLanguage } from './languages';

/** Called synchronously each time the language changes. */
export type LanguageListener = (language: ResolvedLanguage, previous: ResolvedLanguage | null) => void;

/**
 * The current language of the application, as signals.
 *
 * `use(code)` switches language WITHOUT reloading the page: it updates `<html lang>` and
 * `<html dir>`, remembers the choice, then notifies listeners synchronously (the Angular CDK, your
 * translation library), so nothing renders with the old direction.
 */
@Injectable({ providedIn: 'root' })
export class BkLanguageService {
  private readonly config = (() => {
    const c = inject(BIDI_KIT_CONFIG, { optional: true });
    if (!c) throw new Error('ngx-bidi-kit: call provideBidiKit(...) in your application providers.');
    return c;
  })();
  private readonly document = inject(DOCUMENT);
  private readonly isBrowser = isPlatformBrowser(inject(PLATFORM_ID));
  private readonly listeners = new Set<LanguageListener>();

  /** Every configured language, resolved, in configuration order. */
  readonly languages: readonly ResolvedLanguage[] = this.config.languages.map(resolveLanguage);

  private readonly current = signal<ResolvedLanguage>(this.initial());

  /** The current language. */
  readonly language: Signal<ResolvedLanguage> = this.current.asReadonly();
  /** Code of the current language, e.g. `ar`. */
  readonly code = computed(() => this.current().code);
  /** `ltr` or `rtl`. */
  readonly dir: Signal<Direction> = computed(() => this.current().dir);
  /** `true` when the current language is written right-to-left. */
  readonly isRtl = computed(() => this.current().dir === 'rtl');

  constructor() {
    this.applyToDocument(this.current());
  }

  /**
   * Switches to the language `code` (matched without regard to case). Returns `false`, and changes
   * nothing, if that language is not configured.
   */
  use(code: string): boolean {
    const next = this.find(code);
    if (!next) {
      if (isDevMode()) console.warn(`ngx-bidi-kit: language "${code}" is not configured; ignored.`);
      return false;
    }
    const previous = this.current();
    this.save(next.code);
    if (next.code === previous.code) return true;
    this.current.set(next);
    this.applyToDocument(next);
    for (const listener of [...this.listeners]) listener(next, previous);
    return true;
  }

  /**
   * Registers a listener called synchronously on every change (and once immediately with
   * `{ emitCurrent: true }`). Returns a function that unregisters it.
   */
  onChange(listener: LanguageListener, options: { emitCurrent?: boolean } = {}): () => void {
    this.listeners.add(listener);
    if (options.emitCurrent) listener(this.current(), null);
    return () => this.listeners.delete(listener);
  }

  private find(code: string | null | undefined): ResolvedLanguage | undefined {
    if (typeof code !== 'string') return undefined;
    const wanted = code.trim().toLowerCase();
    return this.languages.find((l) => l.code.toLowerCase() === wanted);
  }

  private initial(): ResolvedLanguage {
    const stored = this.load();
    const fromStorage = this.find(stored);
    if (fromStorage) return fromStorage;
    if (this.config.detectBrowserLanguage && this.isBrowser) {
      const nav = this.document.defaultView?.navigator;
      const wanted = nav ? (nav.languages?.length ? nav.languages : [nav.language]) : [];
      const match = this.matchBrowser(wanted.filter(Boolean));
      if (match) return match;
    }
    return this.find(this.config.defaultLanguage)!;
  }

  /** First exact match in the user's order; otherwise first match on the primary subtag (`ar-MA` → `ar`). */
  private matchBrowser(wanted: readonly string[]): ResolvedLanguage | undefined {
    for (const w of wanted) {
      const exact = this.find(w);
      if (exact) return exact;
    }
    const primary = (c: string) => c.toLowerCase().split(/[-_]/)[0];
    for (const w of wanted) {
      const p = primary(w);
      const close = this.languages.find((l) => primary(l.code) === p);
      if (close) return close;
    }
    return undefined;
  }

  private applyToDocument(lang: ResolvedLanguage): void {
    const html = this.document.documentElement;
    if (!html) return;
    html.setAttribute('lang', lang.code);
    html.setAttribute('dir', lang.dir);
  }

  private storage(): Storage | null {
    if (!this.isBrowser || !this.config.storageKey) return null;
    try {
      return this.document.defaultView?.localStorage ?? null;
    } catch {
      return null; // storage blocked (privacy settings, sandboxed iframe)
    }
  }

  private load(): string | null {
    try {
      return this.storage()?.getItem(this.config.storageKey!) ?? null;
    } catch {
      return null;
    }
  }

  private save(code: string): void {
    try {
      this.storage()?.setItem(this.config.storageKey!, code);
    } catch {
      // quota exceeded or storage blocked: the choice simply is not remembered
    }
  }
}
