import { DEFAULT_LOCALE, LOCALE_COOKIE, isLocale, matchLocale, parseAcceptLanguage, type Locale } from './config';

/** The language of a request: cookie, then Accept-Language, then French. */
export function resolveLocale(request: Request, cookieValue: string | undefined): Locale {
  if (isLocale(cookieValue)) return cookieValue;
  return matchLocale(parseAcceptLanguage(request.headers.get('accept-language'))) ?? DEFAULT_LOCALE;
}
export { LOCALE_COOKIE };
