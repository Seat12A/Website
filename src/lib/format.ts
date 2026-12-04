/* Locale-aware helpers for API values (replaces the French-only lib/labels.js). */
import type { Locale } from '@/i18n/config';
import { LOCALE_TAGS } from '@/i18n/config';
import { hasKey, type T } from '@/i18n/index';

/** Label of an API enum value under values.<group>, or the raw value when untranslated. */
export const valueLabel = (t: T, locale: Locale, group: string, value: string | null | undefined) =>
  !value ? '' : hasKey(locale, `values.${group}.${value}`) ? t(`values.${group}.${value}`) : value;

export function jurisdictionName(t: T, locale: Locale, code: string | null | undefined) {
  if (!code) return '';
  const c = code.toUpperCase();
  if (c === 'EU' || c === 'INT') return t(`values.jurisdiction.${c}`);
  try { return new Intl.DisplayNames([LOCALE_TAGS[locale]], { type: 'region' }).of(c) ?? c; } catch { return c; }
}
export function languageName(locale: Locale, code: string | null | undefined) {
  if (!code) return '';
  try { return new Intl.DisplayNames([LOCALE_TAGS[locale]], { type: 'language' }).of(code) ?? code; } catch { return code; }
}
/** A claim between the language's quotation marks (French: « … » with non-breaking spaces). */
export const quote = (locale: Locale, text: string) => (locale === 'fr' ? `« ${text.trim()} »` : `“${text.trim()}”`);

export { xPostId, sourceLabel, safeUrl, title as clampTitle } from './labels.js';
