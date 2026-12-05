/*
 * The sidebar, the same for everyone: each entry names the permissions that show it (any of them). Visitors see the
 * public entries; a signed-in person also sees what their roles allow. Labels are i18n keys (messages/<l>/nav.json).
 * `id` is what a page passes to the shell as `active`.
 */
import type { LucideIcon } from 'lucide-react';
import {
  BadgeCheckIcon, BookCheckIcon, ChartNoAxesColumnIcon, FilePenLineIcon,
  HistoryIcon, InboxIcon, LibraryBigIcon, ScrollTextIcon, SendIcon, ShieldCheckIcon, TriangleAlertIcon, UsersIcon,
  EyeIcon, SigmaIcon,
} from 'lucide-react';

export interface NavItem { id: string; href: string; icon: LucideIcon; label: string; any?: string[] }
export interface NavGroup { id: string; label: string; items: NavItem[] }

export const NAV: NavGroup[] = [
  { id: 'browse', label: 'nav.groups.browse', items: [
    { id: 'fact-checks', href: '/fact-checks', icon: BookCheckIcon, label: 'nav.factChecks' },
    { id: 'request', href: '/demander', icon: SendIcon, label: 'nav.request' },
    { id: 'corrections', href: '/corrections', icon: HistoryIcon, label: 'nav.corrections' },
  ] },
  { id: 'work', label: 'nav.groups.work', items: [
    { id: 'queue', href: '/file', icon: InboxIcon, label: 'nav.queue', any: ['cases:read'] },
    { id: 'drafts', href: '/brouillons', icon: FilePenLineIcon, label: 'nav.drafts', any: ['cases:read'] },
    { id: 'reference-facts', href: '/faits-de-reference', icon: SigmaIcon, label: 'nav.referenceFacts', any: ['cases:read'] },
  ] },
  { id: 'sources', label: 'nav.groups.sources', items: [
    { id: 'registry', href: '/registre', icon: LibraryBigIcon, label: 'nav.registry', any: ['registry:write', 'cases:read'] },
    { id: 'watchlist', href: '/suivi', icon: EyeIcon, label: 'nav.watchlist', any: ['watchlist:read'] },
    { id: 'badges', href: '/badges', icon: BadgeCheckIcon, label: 'nav.badges', any: ['badges:read'] },
  ] },
  { id: 'admin', label: 'nav.groups.admin', items: [
    { id: 'accounts', href: '/equipe/comptes', icon: UsersIcon, label: 'nav.accounts', any: ['users:read'] },
    { id: 'roles', href: '/equipe/roles', icon: ShieldCheckIcon, label: 'nav.roles', any: ['roles:manage'] },
    { id: 'audit', href: '/equipe/journal', icon: ScrollTextIcon, label: 'nav.audit', any: ['audit:read'] },
    { id: 'usage', href: '/exploitation/usage', icon: ChartNoAxesColumnIcon, label: 'nav.usage', any: ['usage:read'] },
    { id: 'errors', href: '/exploitation/erreurs', icon: TriangleAlertIcon, label: 'nav.errors', any: ['errors:read'] },
  ] },
];


export const visibleNav = (has: (p: string) => boolean) =>
  NAV.map((g) => ({ ...g, items: g.items.filter((i) => !i.any || i.any.some(has)) })).filter((g) => g.items.length);
