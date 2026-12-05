/*
 * One sentence for any error from Tower, in the visitor's language: what happened and what to do. Specific codes
 * can be translated under errors.<CODE> in messages/<l>/errors.json (e.g. "TWR-DSC-003"); otherwise the HTTP status
 * picks a generic sentence. Never show Tower's English `message` to visitors.
 */
import { TowerError } from '@/lib/tower-browser';
import { hasKey, type T, type Formatters } from '@/i18n/index';
import type { Locale } from '@/i18n/config';

export function errorMessage(e: unknown, t: T, locale: Locale, f?: Formatters): string {
  if (!(e instanceof TowerError)) return t('common.errors.network');
  if (e.code && hasKey(locale, `errors.${e.code}`)) return t(`errors.${e.code}`);
  if (e.status === 0) return t('common.errors.network');
  if (e.code === 'TWR-AUTH-006') return t('common.errors.secureRequired');
  if (e.status === 429) return t('common.errors.quota', { when: f ? f.relative(String(e.details?.resets_at ?? '')) : '' });
  if (e.status === 401) return t('common.signInRequired');
  if (e.status === 403) return t('common.errors.forbidden');
  if (e.status === 404) return t('common.errors.notFound');
  if (e.status === 409) return t('common.errors.conflict');
  return t('common.errors.generic', { code: e.code ?? e.status });
}
