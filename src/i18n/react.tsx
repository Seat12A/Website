import * as React from 'react';
import { createT, formatters, type Formatters, type T } from './index';
import { DEFAULT_LOCALE, LOCALE_COOKIE, type Locale } from './config';

interface I18n { locale: Locale; t: T; f: Formatters; setLocale: (l: Locale) => void }
const Ctx = React.createContext<I18n | null>(null);

/** Provides t() and formatters to an island. `locale` comes from the server (src/middleware.ts). */
export function I18nProvider({ locale, children }: { locale: Locale; children: React.ReactNode }) {
  const value = React.useMemo<I18n>(() => ({
    locale,
    t: createT(locale),
    f: formatters(locale),
    setLocale: (l) => {
      document.cookie = `${LOCALE_COOKIE}=${l}; Path=/; Max-Age=31536000; SameSite=Lax`;
      location.reload();          // every text is rendered by the server in the new language
    },
  }), [locale]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useI18n(): I18n {
  const v = React.useContext(Ctx);
  if (v) return v;
  // outside a provider (should not happen): French, so a forgotten provider is visible but never crashes
  return { locale: DEFAULT_LOCALE, t: createT(DEFAULT_LOCALE), f: formatters(DEFAULT_LOCALE), setLocale: () => {} };
}
export const useT = () => useI18n().t;
