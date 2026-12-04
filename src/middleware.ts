/*
 * Per request: the language (cookie, Accept-Language, French), the theme cookie and the sidebar state cookie, so the
 * server renders the page as the visitor will see it (no flash of the wrong language, theme or sidebar width).
 * Pages are rendered on demand (output: 'server'); their HTML depends on these cookies, hence `Vary` and no shared cache.
 */
import { defineMiddleware } from 'astro:middleware';
import { resolveLocale, LOCALE_COOKIE } from './i18n/server';
import { isTheme, THEME_COOKIE } from './lib/theme';

export const onRequest = defineMiddleware(async (ctx, next) => {
  if (ctx.isPrerendered) return next();
  ctx.locals.locale = resolveLocale(ctx.request, ctx.cookies.get(LOCALE_COOKIE)?.value);
  const theme = ctx.cookies.get(THEME_COOKIE)?.value;
  ctx.locals.theme = isTheme(theme) ? theme : 'system';
  ctx.locals.sidebarOpen = ctx.cookies.get('sidebar_state')?.value !== 'false';
  const res = await next();
  res.headers.append('Vary', 'Cookie, Accept-Language');
  return res;
});
