/*
 * The browser side of 12A Tower: everything that needs a signed-in person. Tower keeps the session in its own
 * HttpOnly cookie (`t12a_session`, set on the API host), so the site's server never sees it: these calls go from the
 * browser to Tower with `credentials: 'include'`. Tower allows them from its trusted origins only (CORS with
 * credentials, and an `Origin` check on every write): https://seat12a.org, not the Vercel preview domains.
 *
 * Public reads stay on the server (src/lib/tower.js) so that pages render without JavaScript and are cached.
 * The API address comes from <meta name="tower-api"> (layouts/Page.astro), the same as the server's TOWER_API_URL.
 */

export class TowerError extends Error {
  status: number;
  code: string | null;
  details: Record<string, unknown>;
  constructor(status: number, body: any) {
    super(body?.error?.message ?? `HTTP ${status}`);
    this.status = status;
    this.code = body?.error?.code ?? null;     // stable code: test this, never `message`
    this.details = body?.error?.details ?? {};
  }
}

export function apiBase(): string {
  if (typeof document === 'undefined') return '';
  return (document.querySelector<HTMLMetaElement>('meta[name="tower-api"]')?.content ?? 'https://api.seat12a.org').replace(/\/+$/, '');
}

export async function call<T = any>(method: string, path: string, body?: unknown): Promise<T> {
  let res: Response;
  try {
    res = await fetch(`${apiBase()}${path}`, {
      method,
      credentials: 'include',
      headers: { accept: 'application/json', ...(body !== undefined ? { 'content-type': 'application/json' } : {}) },
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
  } catch {
    throw new TowerError(0, null);                 // network error, or CORS refused (e.g. a preview domain)
  }
  if (res.status === 204) return undefined as T;
  const data = await res.json().catch(() => null);
  if (!res.ok) throw new TowerError(res.status, data);
  return data as T;
}

/* ---------- Session ---------- */

export interface Me {
  id: string; display_name: string | null; status: 'active' | 'restricted' | 'banned'; restricted_until: string | null;
  is_owner: boolean; roles: { id: string; name: string; public: boolean }[]; effective_permissions: string[];
  actor_permissions: string[]; created_at: string;
}

/** The signed-in account, or null for a visitor (401/403 without a session). */
export async function currentAccount(): Promise<Me | null> {
  try {
    return await call<Me>('GET', '/v1/me');
  } catch (e) {
    if (e instanceof TowerError && (e.status === 401 || e.status === 403)) return null;
    throw e;
  }
}

export const can = (me: Me | null, permission: string) => !!me && me.actor_permissions.includes(permission);

/** Where Tower sends a person back after signing in with a provider (only trusted origins are accepted). */
export const returnUrl = (path: string) => `${location.origin}${path.startsWith('/') && !path.startsWith('//') ? path : '/compte'}`;

/** The sign-in page, coming back here afterwards. */
export const signInHref = (back = location.pathname + location.search) => `/connexion?retour=${encodeURIComponent(back)}`;

/* ---------- WebAuthn (passkeys): Tower sends py_webauthn JSON options, base64url everywhere ---------- */

const fromB64 = (s: string) => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/').padEnd(Math.ceil(s.length / 4) * 4, '=')), (c) => c.charCodeAt(0));
const toB64 = (b: ArrayBuffer | null) => (b ? btoa(String.fromCharCode(...new Uint8Array(b))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '') : null);

export const passkeysSupported = () => typeof window !== 'undefined' && !!window.PublicKeyCredential && !!navigator.credentials;

function credentialJSON(c: PublicKeyCredential): Record<string, unknown> {
  const r = c.response;
  const response: Record<string, unknown> = { clientDataJSON: toB64(r.clientDataJSON) };
  if ('signature' in r) {
    const a = r as AuthenticatorAssertionResponse;
    Object.assign(response, { authenticatorData: toB64(a.authenticatorData), signature: toB64(a.signature), userHandle: toB64(a.userHandle) });
  } else {
    const a = r as AuthenticatorAttestationResponse;
    Object.assign(response, { attestationObject: toB64(a.attestationObject), transports: a.getTransports?.() ?? [] });
  }
  return { id: c.id, rawId: toB64(c.rawId), type: c.type, response, clientExtensionResults: c.getClientExtensionResults(), authenticatorAttachment: c.authenticatorAttachment ?? undefined };
}

/** Sign in with a passkey already registered on a Seat 12A account. */
export async function signInWithPasskey(): Promise<void> {
  const { handle, options: o } = await call<{ handle: string; options: any }>('POST', '/v1/auth/passkey/options');
  const cred = (await navigator.credentials.get({
    publicKey: {
      ...o, challenge: fromB64(o.challenge),
      allowCredentials: (o.allowCredentials ?? []).map((c: any) => ({ ...c, id: fromB64(c.id) })),
    },
  })) as PublicKeyCredential | null;
  if (!cred) throw new TowerError(0, null);
  await call('POST', '/v1/auth/passkey', { handle, credential: credentialJSON(cred) });
}

/** Register a passkey (or, with passkey=false, a plain security key) on the signed-in account (Tower asks for a recent sign-in for the first one). */
export async function addPasskey(name: string, passkey = true): Promise<void> {
  const { handle, options: o } = await call<{ handle: string; options: any }>('POST', '/v1/auth/webauthn/options', { passkey });
  const cred = (await navigator.credentials.create({
    publicKey: {
      ...o, challenge: fromB64(o.challenge), user: { ...o.user, id: fromB64(o.user.id) },
      excludeCredentials: (o.excludeCredentials ?? []).map((c: any) => ({ ...c, id: fromB64(c.id) })),
    },
  })) as PublicKeyCredential | null;
  if (!cred) throw new TowerError(0, null);
  await call('POST', '/v1/auth/webauthn', { handle, credential: credentialJSON(cred), name: name.slice(0, 60) || undefined });
}

/** The user cancelled the browser's passkey dialog (not an error to show). */
export const cancelled = (e: unknown) => e instanceof DOMException && (e.name === 'NotAllowedError' || e.name === 'AbortError');

/** Signs a WebAuthn challenge sent by Tower (secure session, reconfirmation) and returns the credential JSON. */
export async function signChallenge(o: any): Promise<Record<string, unknown>> {
  const cred = (await navigator.credentials.get({
    publicKey: {
      ...o, challenge: fromB64(o.challenge),
      allowCredentials: (o.allowCredentials ?? []).map((c: any) => ({ ...c, id: fromB64(c.id) })),
    },
  })) as PublicKeyCredential | null;
  if (!cred) throw new TowerError(0, null);
  return credentialJSON(cred);
}

/** Query string with repeated keys for arrays; empty values skipped. */
export function qs(params: Record<string, unknown> = {}): string {
  const q = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) for (const x of Array.isArray(v) ? v : [v]) if (x != null && x !== '') q.append(k, String(x));
  const s = q.toString();
  return s ? `?${s}` : '';
}
