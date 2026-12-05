/*
 * Languages of the site. The visible language is chosen in this order: the visitor's own choice (cookie `s12a_lang`,
 * set from the settings of a signed-in account), then the browser's languages (Accept-Language / navigator.languages),
 * then French. Tower stores no preference: the choice lives in this browser only.
 *
 * To add a language: add it here, then copy src/i18n/messages/fr/ to messages/<code>/ and translate every file.
 */
export const LOCALES = ['fr', 'en'] as const;
export type Locale = (typeof LOCALES)[number];
export const DEFAULT_LOCALE: Locale = 'fr';
export const LOCALE_COOKIE = 's12a_lang';
/* Each language's name written in itself, for the language picker. */
export const LOCALE_NAMES: Record<Locale, string> = { fr: 'Français', en: 'English' };
/* BCP 47 tags for Intl (dates, numbers, plurals) and og:locale. */
export const LOCALE_TAGS: Record<Locale, string> = { fr: 'fr-FR', en: 'en-GB' };

export const isLocale = (v: unknown): v is Locale => typeof v === 'string' && (LOCALES as readonly string[]).includes(v);

/** The best supported language for a list of preferred ones (["en-US", "fr"] → "en"). */
export function matchLocale(preferred: readonly string[]): Locale | null {
  for (const tag of preferred) {
    const base = tag.trim().toLowerCase().split(/[-_;]/)[0];
    if (isLocale(base)) return base;
  }
  return null;
}

/** Parses an Accept-Language header by decreasing weight. */
export function parseAcceptLanguage(header: string | null): string[] {
  if (!header) return [];
  return header.split(',').map((part) => {
    const [tag, q] = part.trim().split(';q=');
    return { tag, q: q ? Number(q) : 1 };
  }).filter((x) => x.tag && x.tag !== '*').sort((a, b) => b.q - a.q).map((x) => x.tag);
}
