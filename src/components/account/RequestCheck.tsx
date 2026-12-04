/*
 * Ask for a fact-check (/demander). From an X link: the post's state first (GET /v1/factcheck/status, public), then,
 * for a signed-in person, POST /v1/cases {kind: "fact_check", x_post_id}. Tower never opens a second case for the same
 * post: a request on a post already being checked joins it, one request per person, and the number of requests is one
 * of the criteria of the team's queue.
 */
import * as React from 'react';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Button, buttonVariants } from '@/components/ui/button';
import { Field, FieldDescription, FieldLabel } from '@/components/ui/field';
import { InputGroup, InputGroupAddon, InputGroupInput } from '@/components/ui/input-group';
import { Spinner } from '@/components/ui/spinner';
import { LinkIcon } from '@/components/icons';
import { VerdictBadge } from '@/components/fc/VerdictBadge';
import { call, can, currentAccount, signInHref, TowerError, type Me } from '@/lib/tower-browser';
import { errorText, xPostId } from '@/lib/labels.js';

interface Status { status: 'unverified' | 'in_progress' | 'verified'; case: string | null; veracity: string | null }

export function RequestCheck({ initial }: { initial: string }) {
  const [link, setLink] = React.useState(initial);
  const [post, setPost] = React.useState<string | null>(null);
  const [status, setStatus] = React.useState<Status | null>(null);
  const [me, setMe] = React.useState<Me | null>(null);
  const [busy, setBusy] = React.useState(false);
  const [done, setDone] = React.useState(false);
  const [problem, setProblem] = React.useState<string | null>(null);

  const look = React.useCallback(async (value: string) => {
    const id = xPostId(value) ?? (/^\d{1,20}$/.test(value.trim()) ? value.trim() : null);
    setProblem(null); setDone(false); setStatus(null); setPost(id);
    if (!id) { if (value.trim()) setProblem('Ce n’est pas un lien de post X. Il ressemble à https://x.com/compte/status/1234…'); return; }
    setBusy(true);
    try {
      setStatus(await call<Status>('GET', `/v1/factcheck/status?platform=x&external_id=${id}`));
      history.replaceState(null, '', `/demander?post=${id}`);
    } catch (e) {
      setProblem(errorText(e instanceof TowerError ? e.code : null));
    } finally {
      setBusy(false);
    }
  }, []);

  React.useEffect(() => {
    currentAccount().then(setMe).catch(() => {});
    if (initial) look(initial);
  }, [initial, look]);

  async function ask() {
    if (!post) return;
    setBusy(true); setProblem(null);
    try {
      await call('POST', '/v1/cases', { kind: 'fact_check', x_post_id: post });
      setDone(true);
    } catch (e) {
      setProblem(errorText(e instanceof TowerError ? e.code : null));
    } finally {
      setBusy(false);
    }
  }

  const back = post ? `/demander?post=${post}` : '/demander';
  return (
    <div className="flex flex-col gap-8">
      <form onSubmit={(e) => { e.preventDefault(); look(link); }}>
        <Field>
          <FieldLabel htmlFor="post-link">Lien du post X</FieldLabel>
          <div className="flex gap-2 max-sm:flex-col">
            <InputGroup className="h-10 flex-1">
              <InputGroupAddon><LinkIcon /></InputGroupAddon>
              <InputGroupInput id="post-link" value={link} onChange={(e) => setLink(e.target.value)} placeholder="https://x.com/compte/status/1234…" autoComplete="off" spellCheck={false} maxLength={300} />
            </InputGroup>
            <Button type="submit" size="lg" disabled={busy}>{busy && !status && <Spinner data-icon="inline-start" />}Vérifier l’état</Button>
          </div>
          <FieldDescription>Sur X, « Partager » puis « Copier le lien » sous le post.</FieldDescription>
        </Field>
      </form>

      {problem && (
        <Alert variant="destructive"><AlertTitle>Ça n’a pas marché.</AlertTitle><AlertDescription>{problem}</AlertDescription></Alert>
      )}

      {status?.status === 'verified' && (
        <section className="flex flex-col gap-3">
          <h2 className="text-base font-semibold">Ce post a déjà été vérifié.</h2>
          {status.veracity && <VerdictBadge veracity={status.veracity} size="lg" className="self-start" />}
          <a className={buttonVariants({ className: 'self-start' })} href={status.case ? `/fact-checks/${status.case}` : `/post/x/${post}`}>Voir la vérification</a>
        </section>
      )}

      {status && status.status !== 'verified' && (
        <section className="flex flex-col gap-3">
          <h2 className="text-base font-semibold">
            {status.status === 'in_progress' ? 'Une vérification de ce post est déjà en cours.' : 'Ce post n’a pas encore été vérifié.'}
          </h2>
          <p className="text-[15px] leading-relaxed text-muted-foreground">
            {status.status === 'in_progress'
              ? 'Vous pouvez ajouter votre demande : chaque personne compte une fois, et le nombre de demandes fait partie des critères qui ordonnent la file de l’équipe.'
              : 'Votre demande ouvre une vérification dans la file de l’équipe. Si d’autres personnes demandent le même post, leurs demandes s’ajoutent à la vôtre.'}
          </p>
          {done ? (
            <Alert><AlertTitle>Votre demande est enregistrée.</AlertTitle><AlertDescription>Si la vérification aboutit, elle sera publiée dans les fact-checks.</AlertDescription></Alert>
          ) : !me ? (
            <a className={buttonVariants({ className: 'self-start' })} href={signInHref(back)}>Se connecter pour demander</a>
          ) : !can(me, 'cases:create') ? (
            <p className="text-sm text-muted-foreground">Votre compte ne peut pas demander de vérification pour le moment.</p>
          ) : (
            <Button className="self-start" onClick={ask} disabled={busy}>{busy && <Spinner data-icon="inline-start" />}
              {status.status === 'in_progress' ? 'Ajouter ma demande' : 'Demander une vérification'}
            </Button>
          )}
        </section>
      )}
    </div>
  );
}
