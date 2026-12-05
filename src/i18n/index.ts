/*
 * Translations. Every text shown to visitors is a key: t('cases.list.empty'). The first segment is the namespace,
 * i.e. the file name in src/i18n/messages/<locale>/<namespace>.json; the rest walks the JSON object.
 *
 * - Variables: "Hello {name}" with t(key, { name }).
 * - Plurals: when `count` is given and the value is an object, its key is chosen with Intl.PluralRules
 *   ({ "one": "{count} message", "other": "{count} messages" }); `zero` is used for 0 when present.
 * - A missing key falls back to French, then to the key itself (visible, so it gets noticed), never to an empty string.
 */
import { DEFAULT_LOCALE, LOCALE_TAGS, type Locale } from './config';

type Tree = { [key: string]: string | Tree };
const files = import.meta.glob<Tree>('./messages/*/*.json', { eager: true, import: 'default' });

export const MESSAGES: Record<string, Tree> = {};
for (const [path, tree] of Object.entries(files)) {
  const [, locale, ns] = path.match(/\.\/messages\/([^/]+)\/([^/]+)\.json$/)!;
  (MESSAGES[locale] ??= {})[ns] = tree;
}

export type Vars = Record<string, string | number | null | undefined>;
export type T = (key: string, vars?: Vars) => string;

/* Walks the key segment by segment; a JSON key may itself contain dots (values.quotas."cases.create"), so when a
   segment is missing, the rest of the key is tried as one name. */
function lookup(locale: string, key: string): string | Tree | undefined {
  let node: string | Tree | undefined = MESSAGES[locale];
  const parts = key.split('.');
  for (let i = 0; i < parts.length; i++) {
    if (node == null || typeof node === 'string') return undefined;
    const next: string | Tree | undefined = node[parts[i]];
    if (next === undefined) return node[parts.slice(i).join('.')];
    node = next;
  }
  return node;
}

export function createT(locale: Locale): T {
  const plural = new Intl.PluralRules(LOCALE_TAGS[locale]);
  const number = new Intl.NumberFormat(LOCALE_TAGS[locale]);
  return (key, vars) => {
    let value = lookup(locale, key) ?? lookup(DEFAULT_LOCALE, key);
    if (value && typeof value === 'object' && vars && typeof vars.count === 'number') {
      const n = vars.count;
      value = (n === 0 && value.zero) || value[plural.select(n)] || value.other;
    }
    if (typeof value !== 'string') return key;
    return value.replace(/\{(\w+)\}/g, (m, name) => {
      const v = vars?.[name];
      if (v == null) return m;
      return typeof v === 'number' ? number.format(v) : String(v);
    });
  };
}

/** Does the key exist (in this language or in French)? For optional labels, e.g. an API value without a translation. */
export const hasKey = (locale: Locale, key: string) => typeof (lookup(locale, key) ?? lookup(DEFAULT_LOCALE, key)) === 'string';

/* ---------- Formatting with the visitor's language (never hand-built date or number strings) ---------- */

export function formatters(locale: Locale) {
  const tag = LOCALE_TAGS[locale];
  const dateFmt = new Intl.DateTimeFormat(tag, { day: 'numeric', month: 'short', year: 'numeric' });
  const dateTimeFmt = new Intl.DateTimeFormat(tag, { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });
  const shortFmt = new Intl.DateTimeFormat(tag, { day: 'numeric', month: 'short' });
  const rel = new Intl.RelativeTimeFormat(tag, { numeric: 'auto', style: 'short' });
  const num = new Intl.NumberFormat(tag);
  const parse = (d: string | Date | null | undefined) => (d ? (d instanceof Date ? d : new Date(d)) : null);
  return {
    /** 4 déc. 2026 */
    date: (d: string | Date | null | undefined) => { const x = parse(d); return x ? dateFmt.format(x) : ''; },
    /** 4 déc. 2026, 09:30 (tooltips, logs) */
    dateTime: (d: string | Date | null | undefined) => { const x = parse(d); return x ? dateTimeFmt.format(x) : ''; },
    /** "il y a 5 min" for the last week, then "4 déc." this year, then the full date. */
    relative: (d: string | Date | null | undefined, now = Date.now()) => {
      const x = parse(d);
      if (!x) return '';
      const s = Math.round((x.getTime() - now) / 1000), a = Math.abs(s);
      if (a < 60) return rel.format(0, 'second');
      if (a < 3600) return rel.format(Math.round(s / 60), 'minute');
      if (a < 86400) return rel.format(Math.round(s / 3600), 'hour');
      if (a < 7 * 86400) return rel.format(Math.round(s / 86400), 'day');
      return x.getFullYear() === new Date(now).getFullYear() ? shortFmt.format(x) : dateFmt.format(x);
    },
    number: (n: number | null | undefined) => (n == null ? '' : num.format(n)),
  };
}
export type Formatters = ReturnType<typeof formatters>;
