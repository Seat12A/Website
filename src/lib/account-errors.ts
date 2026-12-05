/*
 * Errors of the account screens. Same as errorMessage(), plus the account-specific codes of messages/<l>/account.json
 * (errors.TWR-…) that the shared errors namespace does not cover (e.g. no second factor yet).
 */
import { TowerError } from '@/lib/tower-browser';
import { errorMessage } from '@/lib/errors';
import { hasKey, type T, type Formatters } from '@/i18n/index';
import type { Locale } from '@/i18n/config';

export function accountError(e: unknown, t: T, locale: Locale, f?: Formatters): string {
  if (e instanceof TowerError && e.code && hasKey(locale, `account.errors.${e.code}`)) return t(`account.errors.${e.code}`);
  return errorMessage(e, t, locale, f);
}

/** The code is a recent-sign-in requirement (TWR-AUTH-015). */
export const needsRecentSignIn = (e: unknown) => e instanceof TowerError && e.code === 'TWR-AUTH-015';
