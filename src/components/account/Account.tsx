/*
 * The account page (/compte), entirely in the browser: Tower's session cookie lives on the API host. What a person can
 * see and do about their own account: name and status, today's limits (GET /v1/me/quotas), sign-in methods (list,
 * link another provider, add a passkey, remove one), open sessions (revoke), sign out. The team tools (roles,
 * permissions, secure sessions, second factors) are not on the public site.
 */
import * as React from 'react';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button, buttonVariants } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { KeyIcon, LogoutIcon } from '@/components/icons';
import {
  addPasskey, apiBase, call, cancelled, currentAccount, passkeysSupported, returnUrl, signInHref, TowerError, type Me,
} from '@/lib/tower-browser';
import { QUOTAS, SIGNIN_METHODS, clock, errorText, longDate, shortDate } from '@/lib/labels.js';
import { cn } from '@/lib/utils';

interface Quota { quota: string; limit: number; used: number; remaining: number; resets_at: string }
interface Method { kind: string; id: string; label: string | null; created_at: string }
interface Session { id: string; kind: string; method: string | null; user_agent: string | null; created_at: string; last_seen_at: string; expires_at: string; current: boolean }

const h2 = 'text-base font-semibold';
const section = 'flex flex-col gap-4 border-b py-8 last:border-b-0';
const methodLabel = (k: string | null) => (k ? SIGNIN_METHODS[k as keyof typeof SIGNIN_METHODS] ?? k : 'Autre');

/* "Firefox sur Windows" from a user agent: enough to recognise one's own devices, nothing more. */
function device(ua: string | null) {
  if (!ua) return 'Appareil inconnu';
  const browser = /Edg\//.test(ua) ? 'Edge' : /Firefox\//.test(ua) ? 'Firefox' : /Chrome\//.test(ua) ? 'Chrome' : /Safari\//.test(ua) ? 'Safari' : 'Navigateur';
  const os = /iPhone|iPad/.test(ua) ? 'iOS' : /Android/.test(ua) ? 'Android' : /Mac OS X/.test(ua) ? 'macOS' : /Windows/.test(ua) ? 'Windows' : /Linux/.test(ua) ? 'Linux' : '';
  return os ? `${browser} sur ${os}` : browser;
}

export function Account() {
  const [state, setState] = React.useState<'loading' | 'out' | 'in' | 'failed'>('loading');
  const [me, setMe] = React.useState<Me | null>(null);
  const [quotas, setQuotas] = React.useState<Quota[]>([]);
  const [methods, setMethods] = React.useState<Method[]>([]);
  const [sessions, setSessions] = React.useState<Session[]>([]);
  const [providers, setProviders] = React.useState<string[]>([]);
  const [problem, setProblem] = React.useState<string | null>(null);
  const [notice, setNotice] = React.useState<string | null>(null);
  const [keyName, setKeyName] = React.useState('');
  const [busy, setBusy] = React.useState<string | null>(null);

  const load = React.useCallback(async () => {
    try {
      const account = await currentAccount();
      if (!account) { setState('out'); return; }
      setMe(account);
      const [q, m, s, p] = await Promise.all([
        call<{ items: Quota[] }>('GET', '/v1/me/quotas').catch(() => ({ items: [] })),
        call<Method[]>('GET', '/v1/auth/methods').catch(() => []),
        call<Session[]>('GET', '/v1/auth/sessions').catch(() => []),
        call<{ methods: string[] }>('GET', '/v1/auth/providers').catch(() => ({ methods: [] })),
      ]);
      setQuotas(q.items ?? []); setMethods(m); setSessions(s); setProviders(p.methods ?? []);
      setState('in');
    } catch {
      setState('failed');
    }
  }, []);
  React.useEffect(() => { load(); }, [load]);

  /* Tower sends ?error=TWR-… back here when linking a provider fails */
  React.useEffect(() => {
    const code = new URLSearchParams(location.search).get('error');
    if (code && /^TWR-[A-Z]+-\d{3}$/.test(code)) setProblem(errorText(code));
  }, []);

  async function act(name: string, run: () => Promise<unknown>, done?: string) {
    setBusy(name); setProblem(null); setNotice(null);
    try {
      await run();
      if (done) setNotice(done);
      await load();
    } catch (e) {
      if (!cancelled(e)) setProblem(errorText(e instanceof TowerError ? e.code : null));
    } finally {
      setBusy(null);
    }
  }

  async function signOut() {
    setBusy('logout');
    try { await call('POST', '/v1/auth/logout'); } catch { /* the session may already be gone */ }
    location.assign('/fact-checks');
  }

  if (state === 'loading') return <p className="py-8 text-sm text-muted-foreground" aria-live="polite">Chargement du compte…</p>;
  if (state === 'failed') return <p className="py-8 text-base text-muted-foreground">Le service des comptes ne répond pas. Réessayez dans quelques minutes.</p>;
  if (state === 'out' || !me) {
    return (
      <div className="flex flex-col items-start gap-4 py-8">
        <p className="text-base">Vous n’êtes pas connecté.</p>
        <a className={buttonVariants()} href={signInHref('/compte')}>Se connecter</a>
      </div>
    );
  }

  const linked = new Set(methods.map((m) => m.kind));
  const linkable = providers.filter((p) => p !== 'passkey' && p !== 'email' && !linked.has(p));
  const publicRoles = me.roles.filter((r) => r.public);

  return (
    <div className="flex flex-col">
      {(problem || notice) && (
        <Alert variant={problem ? 'destructive' : 'default'} className="mt-6">
          <AlertTitle>{problem ? 'Ça n’a pas marché.' : 'C’est fait.'}</AlertTitle>
          <AlertDescription>{problem ?? notice}</AlertDescription>
        </Alert>
      )}

      <section className={section}>
        <div className="flex flex-wrap items-center gap-3">
          <p className="text-2xl font-semibold tracking-tight">{me.display_name || 'Votre compte'}</p>
          {publicRoles.map((r) => <Badge key={r.id} variant="secondary">{r.name}</Badge>)}
        </div>
        <p className="text-sm text-muted-foreground">Compte créé le {longDate(me.created_at)}.</p>
        {me.status === 'restricted' && (
          <Alert>
            <AlertTitle>Votre compte est restreint{me.restricted_until ? ` jusqu’au ${longDate(me.restricted_until)}` : ''}.</AlertTitle>
            <AlertDescription>Vous pouvez lire, mais pas écrire dans les discussions ni demander de vérification.</AlertDescription>
          </Alert>
        )}
      </section>

      {quotas.length > 0 && (
        <section className={section}>
          <h2 className={h2}>Vos limites du jour</h2>
          <dl className="grid gap-x-8 gap-y-3 sm:grid-cols-[auto_1fr]">
            {quotas.map((q) => (
              <React.Fragment key={q.quota}>
                <dt className="text-sm text-muted-foreground">{QUOTAS[q.quota as keyof typeof QUOTAS] ?? q.quota}</dt>
                <dd className="text-sm tabular-nums">{q.limit === 0 ? 'Non disponible' : `${q.used} sur ${q.limit}`}</dd>
              </React.Fragment>
            ))}
          </dl>
          {quotas[0]?.resets_at && <p className="text-[13px] text-muted-foreground">Remise à zéro le {shortDate(quotas[0].resets_at)} à {clock(quotas[0].resets_at)}.</p>}
        </section>
      )}

      <section className={section}>
        <h2 className={h2}>Méthodes de connexion</h2>
        <ul className="flex flex-col divide-y">
          {methods.map((m) => (
            <li key={`${m.kind}-${m.id}`} className="flex flex-wrap items-center gap-x-4 gap-y-1 py-3">
              <span className="text-sm font-medium">{methodLabel(m.kind)}</span>
              {m.label && <span className="text-sm text-muted-foreground">{m.label}</span>}
              <span className="text-[13px] text-muted-foreground">depuis le {shortDate(m.created_at)}</span>
              <Button variant="ghost" size="sm" className="ml-auto" disabled={!!busy || methods.length < 2}
                onClick={() => act(`rm-${m.id}`, () => call('DELETE', `/v1/auth/methods/${encodeURIComponent(m.kind)}/${encodeURIComponent(m.id)}`), 'La méthode a été retirée.')}>
                Retirer
              </Button>
            </li>
          ))}
        </ul>
        {methods.length < 2 && <p className="text-[13px] text-muted-foreground">Votre dernière méthode de connexion ne peut pas être retirée.</p>}

        {linkable.length > 0 && (
          <div className="flex flex-wrap gap-2">
            {linkable.map((p) => (
              <a key={p} className={buttonVariants({ variant: 'outline', size: 'sm' })}
                href={`${apiBase()}/v1/auth/login/${encodeURIComponent(p)}?link=true&return_to=${encodeURIComponent(returnUrl('/compte'))}`}>
                Lier {methodLabel(p)}
              </a>
            ))}
          </div>
        )}

        {providers.includes('passkey') && passkeysSupported() && (
          <form className="flex flex-col gap-2" onSubmit={(e) => { e.preventDefault(); act('key', () => addPasskey(keyName.trim()), 'La clé d’accès a été enregistrée.'); }}>
            <label htmlFor="key-name" className="text-sm font-medium">Ajouter une clé d’accès</label>
            <div className="flex gap-2 max-sm:flex-col">
              <Input id="key-name" maxLength={60} value={keyName} onChange={(e) => setKeyName(e.target.value)} placeholder="Nom de l’appareil (facultatif)" className="h-9 sm:w-64" />
              <Button type="submit" variant="outline" disabled={!!busy}><KeyIcon /> {busy === 'key' ? 'En attente de votre clé…' : 'Ajouter'}</Button>
            </div>
            <p className="text-[13px] text-muted-foreground">Pour ajouter une clé, il faut vous être connecté il y a moins de dix minutes.</p>
          </form>
        )}
      </section>

      <section className={section}>
        <h2 className={h2}>Sessions ouvertes</h2>
        <ul className="flex flex-col divide-y">
          {sessions.map((s) => (
            <li key={s.id} className="flex flex-wrap items-center gap-x-4 gap-y-1 py-3">
              <span className="text-sm font-medium">{device(s.user_agent)}</span>
              <span className="text-[13px] text-muted-foreground">
                {methodLabel(s.method)} · vue le {shortDate(s.last_seen_at)} à {clock(s.last_seen_at)}
              </span>
              {s.current
                ? <Badge variant="secondary" className="ml-auto">Cet appareil</Badge>
                : <Button variant="ghost" size="sm" className="ml-auto" disabled={!!busy}
                    onClick={() => act(`s-${s.id}`, () => call('DELETE', `/v1/auth/sessions/${encodeURIComponent(s.id)}`), 'La session a été fermée.')}>Déconnecter</Button>}
            </li>
          ))}
        </ul>
        <Button variant="outline" className={cn('self-start')} onClick={signOut} disabled={busy === 'logout'}>
          <LogoutIcon /> Se déconnecter
        </Button>
      </section>
    </div>
  );
}
