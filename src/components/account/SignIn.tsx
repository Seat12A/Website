/*
 * Sign-in (/connexion). The methods come from Tower (GET /v1/auth/providers, read by the page on the server): a
 * passkey (WebAuthn, in the browser), a link by e-mail, or a provider (X, Discord, Google, GitHub, Apple), which is a
 * plain link to Tower: Tower sends the person to the provider and back to `back` with its session cookie.
 */
import * as React from 'react';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Button, buttonVariants } from '@/components/ui/button';
import { Field, FieldDescription, FieldLabel } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { KeyIcon, MailIcon } from '@/components/icons';
import { cancelled, call, currentAccount, passkeysSupported, signInWithPasskey, TowerError, type Me } from '@/lib/tower-browser';
import { SIGNIN_METHODS, errorText } from '@/lib/labels.js';
import { cn } from '@/lib/utils';

interface Props { methods: string[]; api: string; origin: string; back: string; error: string | null }

export function SignIn({ methods, api, origin, back, error }: Props) {
  const [me, setMe] = React.useState<Me | null>(null);
  const [busy, setBusy] = React.useState<string | null>(null);
  const [problem, setProblem] = React.useState<string | null>(error ? errorText(error) : null);
  const [email, setEmail] = React.useState('');
  const [sent, setSent] = React.useState(false);
  const [passkeys, setPasskeys] = React.useState(true);
  const returnTo = `${origin}${back}`;
  const providers = methods.filter((m) => m !== 'passkey' && m !== 'email');

  React.useEffect(() => {
    setPasskeys(passkeysSupported());
    currentAccount().then(setMe).catch(() => {});
  }, []);

  const fail = (e: unknown) => setProblem(e instanceof TowerError && e.status === 0 && !e.code
    ? 'Le service de connexion ne répond pas depuis cette adresse. Réessayez dans quelques minutes.'
    : errorText(e instanceof TowerError ? e.code : null));

  async function passkey() {
    setBusy('passkey'); setProblem(null);
    try {
      await signInWithPasskey();
      location.assign(back);
    } catch (e) {
      if (!cancelled(e)) fail(e);
      setBusy(null);
    }
  }

  async function sendLink(ev: React.FormEvent) {
    ev.preventDefault();
    setBusy('email'); setProblem(null);
    try {
      await call('POST', '/v1/auth/email', { email: email.trim(), return_to: returnTo });
      setSent(true);
    } catch (e) {
      fail(e);
    } finally {
      setBusy(null);
    }
  }

  if (me) {
    return (
      <div className="flex flex-col gap-4">
        <p className="text-base">Vous êtes connecté{me.display_name ? <> en tant que <span className="font-medium">{me.display_name.replace(/\.$/, '')}</span></> : null}.</p>
        <div className="flex flex-wrap gap-2">
          <a className={buttonVariants()} href={back}>Continuer</a>
          <a className={buttonVariants({ variant: 'outline' })} href="/compte">Mon compte</a>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-8">
      {problem && (
        <Alert variant="destructive">
          <AlertTitle>La connexion n’a pas abouti.</AlertTitle>
          <AlertDescription>{problem}</AlertDescription>
        </Alert>
      )}

      {methods.length === 0 && (
        <p className="text-base text-muted-foreground">Aucune méthode de connexion n’est ouverte pour le moment.</p>
      )}

      {methods.includes('passkey') && (
        <section className="flex flex-col gap-3">
          <Button size="lg" className="w-full sm:w-auto sm:self-start" onClick={passkey} disabled={!!busy || !passkeys}>
            <KeyIcon /> {busy === 'passkey' ? 'En attente de votre clé…' : 'Se connecter avec une clé d’accès'}
          </Button>
          <p className="text-sm text-muted-foreground">
            {passkeys
              ? 'Une clé d’accès remplace le mot de passe : votre téléphone ou votre ordinateur la garde, déverrouillée par votre empreinte, votre visage ou votre code. Il faut l’avoir enregistrée sur votre compte Seat 12A.'
              : 'Ce navigateur ne gère pas les clés d’accès.'}
          </p>
        </section>
      )}

      {providers.length > 0 && (
        <section className="flex flex-col gap-2">
          {providers.map((p) => (
            <a key={p} className={cn(buttonVariants({ variant: 'outline', size: 'lg' }), 'w-full sm:w-72 justify-start')}
              href={`${api}/v1/auth/login/${encodeURIComponent(p)}?return_to=${encodeURIComponent(returnTo)}`}>
              Continuer avec {SIGNIN_METHODS[p as keyof typeof SIGNIN_METHODS] ?? p}
            </a>
          ))}
          <p className="text-sm text-muted-foreground">Seat 12A ne lit que l’identifiant de votre compte, jamais vos posts ni vos messages.</p>
        </section>
      )}

      {methods.includes('email') && (
        <section>
          {sent ? (
            <Alert>
              <MailIcon />
              <AlertTitle>Regardez votre boîte mail.</AlertTitle>
              <AlertDescription>Si l’adresse est valide, un lien de connexion vient d’y être envoyé. Il marche pendant 15 minutes.</AlertDescription>
            </Alert>
          ) : (
            <form onSubmit={sendLink} className="flex flex-col gap-3">
              <Field>
                <FieldLabel htmlFor="email">Recevoir un lien par e-mail</FieldLabel>
                <div className="flex gap-2 max-sm:flex-col">
                  <Input id="email" type="email" required autoComplete="email" maxLength={254} value={email} onChange={(e) => setEmail(e.target.value)} placeholder="vous@exemple.fr" className="h-10 sm:w-72" />
                  <Button type="submit" size="lg" variant="outline" disabled={!!busy}>{busy === 'email' ? 'Envoi…' : 'Envoyer le lien'}</Button>
                </div>
                <FieldDescription>Pas de mot de passe : le lien vous connecte. Les adresses jetables sont refusées.</FieldDescription>
              </Field>
            </form>
          )}
        </section>
      )}
    </div>
  );
}
