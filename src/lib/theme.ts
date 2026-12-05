/*
 * Light and dark. Automatic by default (the computer's setting, followed live); a signed-in person can force one in
 * the settings. The choice is a cookie (`s12a_theme`) so the server renders the right class on <html> and nothing
 * flashes; for "system", the inline script in layouts/Base.astro decides before the first paint.
 * Tailwind's `dark:` variant and the shadcn tokens key off the `.dark` class (styles/global.css).
 */
import * as React from 'react';

export const THEMES = ['system', 'light', 'dark'] as const;
export type Theme = (typeof THEMES)[number];
export const THEME_COOKIE = 's12a_theme';
export const isTheme = (v: unknown): v is Theme => typeof v === 'string' && (THEMES as readonly string[]).includes(v);

const media = () => window.matchMedia('(prefers-color-scheme: dark)');

export function applyTheme(theme: Theme) {
  const dark = theme === 'dark' || (theme === 'system' && media().matches);
  document.documentElement.classList.toggle('dark', dark);
  document.documentElement.style.colorScheme = dark ? 'dark' : 'light';
}

function readTheme(): Theme {
  if (typeof document === 'undefined') return 'system';
  const m = document.cookie.match(new RegExp(`(?:^|;\\s*)${THEME_COOKIE}=([a-z]+)`));
  return isTheme(m?.[1]) ? m[1] : 'system';
}

/** The chosen theme and the one actually shown ("system" resolved). */
export function useTheme() {
  const [theme, setThemeState] = React.useState<Theme>(readTheme);
  const [resolved, setResolved] = React.useState<'light' | 'dark'>('light');
  React.useEffect(() => {
    const update = () => setResolved(document.documentElement.classList.contains('dark') ? 'dark' : 'light');
    update();
    const mq = media();
    const onChange = () => { if (readTheme() === 'system') { applyTheme('system'); update(); } };
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);
  const setTheme = React.useCallback((t: Theme) => {
    document.cookie = `${THEME_COOKIE}=${t}; Path=/; Max-Age=31536000; SameSite=Lax`;
    applyTheme(t);
    setThemeState(t);
    setResolved(document.documentElement.classList.contains('dark') ? 'dark' : 'light');
  }, []);
  return { theme, resolvedTheme: resolved, setTheme };
}
