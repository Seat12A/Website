/*
 * Who is here. Tower keeps the session in its own HttpOnly cookie on the API host, so only the browser knows: until
 * /v1/me answers, the shell renders as for a visitor (status "loading"), then the sidebar adds what the person may see.
 *
 * - has(p): the person holds p, possibly dormant (critical permissions outside a secure session). Use it to SHOW pages.
 * - can(p): p is usable right now through this client (`actor_permissions`). Use it to ENABLE actions.
 * - needsSecure(p): held but dormant; the action should offer to open a secure session (SecureSessionDialog).
 * While a secure session is open, the window sends a presence signal every 45 s (Tower ends it after 120 s without).
 */
import * as React from 'react';
import { call, TowerError } from '@/lib/tower-browser';
import { VISITOR_PERMISSIONS } from '@/lib/permissions';

export interface Role { id: string; name: string; kind: 'base' | 'visitors' | 'custom'; position: number; public: boolean; permissions: string[]; members?: number }
export interface Me {
  id: string; display_name: string | null; status: 'active' | 'restricted' | 'banned'; discord_id: string | null;
  is_owner: boolean; rank: number; roles: Role[]; allowed: string[]; denied: string[]; effective_permissions: string[];
  actor_permissions: string[]; restricted_until: string | null; created_at: string;
}
export interface AuthSession { account_id: string; session_id: string; channel: string | null; secure: boolean; secure_factor: string | null; critical_dormant: string[] }

interface SessionValue {
  status: 'loading' | 'visitor' | 'signed-in';
  me: Me | null;
  session: AuthSession | null;
  has: (p: string) => boolean;
  can: (p: string) => boolean;
  needsSecure: (p: string) => boolean;
  refresh: () => Promise<void>;
  signOut: () => Promise<void>;
}
const Ctx = React.createContext<SessionValue | null>(null);

export function SessionProvider({ children }: { children: React.ReactNode }) {
  const [me, setMe] = React.useState<Me | null>(null);
  const [session, setSession] = React.useState<AuthSession | null>(null);
  const [status, setStatus] = React.useState<SessionValue['status']>('loading');

  const refresh = React.useCallback(async () => {
    try {
      const [m, s] = await Promise.all([
        call<Me>('GET', '/v1/me'),
        call<AuthSession>('GET', '/v1/auth/session').catch(() => null),
      ]);
      setMe(m); setSession(s); setStatus('signed-in');
    } catch (e) {
      if (!(e instanceof TowerError) || e.status === 401 || e.status === 403 || e.status === 0) { setMe(null); setSession(null); setStatus('visitor'); }
    }
  }, []);
  React.useEffect(() => { refresh(); }, [refresh]);

  React.useEffect(() => {
    if (!session?.secure) return;
    const id = window.setInterval(() => {
      if (document.visibilityState === 'visible') call('POST', '/v1/auth/secure/presence').catch(() => refresh());
    }, 45_000);
    return () => window.clearInterval(id);
  }, [session?.secure, refresh]);

  const value = React.useMemo<SessionValue>(() => {
    const effective = new Set(me ? me.effective_permissions : VISITOR_PERMISSIONS);
    const actor = new Set(me ? me.actor_permissions : VISITOR_PERMISSIONS);
    const dormant = new Set(session?.critical_dormant ?? []);
    return {
      status, me, session,
      has: (p) => effective.has(p) || actor.has(p),
      can: (p) => actor.has(p) && !dormant.has(p),
      needsSecure: (p) => dormant.has(p) || (effective.has(p) && !actor.has(p)),
      refresh,
      signOut: async () => { await call('POST', '/v1/auth/logout').catch(() => {}); location.href = '/fact-checks'; },
    };
  }, [me, session, status, refresh]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useSession(): SessionValue {
  const v = React.useContext(Ctx);
  if (!v) throw new Error('useSession outside SessionProvider');
  return v;
}

/** Initials for an avatar fallback ("Camille D." → "CD"). */
export const initials = (name: string | null | undefined) =>
  (name ?? '').split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]!.toUpperCase()).join('') || '?';
