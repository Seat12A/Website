/*
 * The discussion of a fact-check (Tower: GET /v1/cases/{id}/discussion and the routes of docs/api-tower.md §3.5). The
 * thread is read on the server (public, cached with the page) and shown without JavaScript; once in the browser it is
 * read again from Tower with the visitor's session, to write, reply and report.
 *
 * Rules that come from Tower (its docs/discussions.md): typed messages, chronological, no votes; one level of replies;
 * method objections and correction requests always get a written answer from the team; a hidden message keeps its
 * place, its kind and the public reason, without its text.
 */
import * as React from 'react';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import { Bubble, BubbleContent } from '@/components/ui/bubble';
import { Badge } from '@/components/ui/badge';
import { Button, buttonVariants } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Field, FieldDescription, FieldGroup, FieldLabel } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Spinner } from '@/components/ui/spinner';
import { Textarea } from '@/components/ui/textarea';
import { Message as MessageRow, MessageAvatar, MessageContent, MessageFooter, MessageGroup, MessageHeader } from '@/components/ui/message';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { FlagIcon, LinkIcon, ReplyIcon } from '@/components/icons';
import { call, can, currentAccount, signInHref, TowerError, type Me } from '@/lib/tower-browser';
import { MESSAGE_KINDS, REPORT_REASONS, RESPONSES, clock, errorText, plural, safeUrl, shortDate, sourceLabel } from '@/lib/labels.js';
import { cn } from '@/lib/utils';

export interface Message {
  id: string; parent_id: string | null; kind: string; body: string | null; lang: string; source_url: string | null;
  ai_assisted: boolean; author_id: string | null; author_name: string | null; post_author: boolean; team: boolean;
  status: string; moderation_reason: string | null; response: string | null; response_text: string | null;
  responded_at: string | null; evidence_id: string | null; created_at: string;
}
export interface Thread {
  case: string; slow_mode_s: number; closed: boolean; closed_until: string | null; reason: string | null;
  summary: { pending: number; handled: number }; messages: Message[];
}

const KINDS = Object.keys(MESSAGE_KINDS) as (keyof typeof MESSAGE_KINDS)[];
const kindLabel = (k: string) => MESSAGE_KINDS[k as keyof typeof MESSAGE_KINDS]?.label ?? k;
const MAX_BODY = 4000;

export function Discussion({ caseId, initial }: { caseId: string; initial: Thread | null }) {
  const [thread, setThread] = React.useState<Thread | null>(initial);
  const [me, setMe] = React.useState<Me | null>(null);
  const [known, setKnown] = React.useState(false);          // the session has been checked
  const [filter, setFilter] = React.useState<string | null>(null);
  const [replyTo, setReplyTo] = React.useState<string | null>(null);
  const [notice, setNotice] = React.useState<{ ok: boolean; text: string } | null>(null);

  const path = `/v1/cases/${encodeURIComponent(caseId)}/discussion`;
  const reload = React.useCallback(async () => {
    try { setThread(await call<Thread>('GET', `${path}?limit=200`)); } catch { /* keep what the server rendered */ }
  }, [path]);

  React.useEffect(() => {
    currentAccount().then((a) => { setMe(a); setKnown(true); if (a) reload(); }).catch(() => setKnown(true));
  }, [reload]);

  if (!thread) {
    return <p className="text-sm text-muted-foreground">La discussion n’est pas disponible pour le moment.</p>;
  }

  const roots = thread.messages.filter((m) => !m.parent_id);
  const replies = (id: string) => thread.messages.filter((m) => m.parent_id === id);
  const shown = filter ? roots.filter((m) => m.kind === filter || replies(m.id).some((r) => r.kind === filter)) : roots;
  const counts = KINDS.map((k) => [k, thread.messages.filter((m) => m.kind === k).length] as const).filter(([, n]) => n > 0);
  const canPost = can(me, 'discussions:post');
  const canReport = !!me;

  async function report(m: Message, reason: string, note: string) {
    setNotice(null);
    try {
      await call('POST', `/v1/discussion/messages/${encodeURIComponent(m.id)}/reports`, { reason, ...(note ? { note } : {}) });
      setNotice({ ok: true, text: 'Merci : le message a été signalé à la modération.' });
    } catch (e) {
      setNotice({ ok: false, text: errorText(e instanceof TowerError ? e.code : null) });
    }
  }

  return (
    <div className="flex flex-col gap-6">
      <p className="text-[15px] leading-relaxed text-muted-foreground">
        Questions, sources, objections : la discussion nourrit la vérification, sans la décider. Le verdict ne change que
        par des preuves versées à la vérification et des objections auxquelles l’équipe a répondu, jamais par le nombre
        de messages. Pas de votes : les messages sont dans l’ordre où ils ont été écrits.
      </p>

      {(thread.summary.pending > 0 || thread.summary.handled > 0) && (
        <p className="text-sm tabular-nums">
          Objections et demandes de correction : {plural(thread.summary.pending, 'en attente de réponse', 'en attente de réponse', 'aucune en attente')}
          {' · '}{plural(thread.summary.handled, 'traitée', 'traitées', 'aucune traitée')}
        </p>
      )}

      {thread.closed && (
        <Alert>
          <AlertTitle>La discussion est fermée{thread.closed_until ? ` jusqu’au ${shortDate(thread.closed_until)}` : ''}.</AlertTitle>
          <AlertDescription>{thread.reason ? `${thread.reason}. ` : ''}Les demandes de correction restent possibles.</AlertDescription>
        </Alert>
      )}
      {!thread.closed && thread.slow_mode_s > 0 && (
        <p className="text-sm text-muted-foreground">Mode lent : un message toutes les {Math.ceil(thread.slow_mode_s / 60)} minute{thread.slow_mode_s > 60 ? 's' : ''} par personne.</p>
      )}

      {notice && (
        <Alert variant={notice.ok ? 'default' : 'destructive'}>
          <AlertDescription>{notice.text}</AlertDescription>
        </Alert>
      )}

      {counts.length > 1 && (
        <Tabs value={filter ?? 'all'} onValueChange={(v) => setFilter(v === 'all' ? null : v)} className="-mx-1 overflow-x-auto border-b">
          <TabsList variant="line" aria-label="Filtrer les messages par type" className="justify-start">
            <TabsTrigger value="all" className="flex-none">Tous <span className="tabular-nums text-muted-foreground">{thread.messages.length}</span></TabsTrigger>
            {counts.map(([k, n]) => (
              <TabsTrigger key={k} value={k} className="flex-none">{kindLabel(k)} <span className="tabular-nums text-muted-foreground">{n}</span></TabsTrigger>
            ))}
          </TabsList>
        </Tabs>
      )}

      {thread.messages.length === 0
        ? <p className="text-sm text-muted-foreground">Personne n’a encore écrit dans cette discussion.</p>
        : (
          <ol className="flex flex-col gap-6">
            {shown.map((m) => (
              <li key={m.id}>
                <MessageView m={m} me={me} canReport={canReport} onReport={report}
                  onReply={canPost && m.status === 'visible' ? () => setReplyTo(replyTo === m.id ? null : m.id) : undefined} />
                {(replies(m.id).length > 0 || replyTo === m.id) && (
                  <ol className="mt-4 ml-4 flex flex-col gap-5 border-l pl-4 md:pl-6">
                    {replies(m.id).map((r) => (
                      <li key={r.id}><MessageView m={r} me={me} canReport={canReport} onReport={report} /></li>
                    ))}
                    {replyTo === m.id && (
                      <li>
                        <Composer path={path} parentId={m.id} closed={thread.closed} compact
                          onDone={async () => { setReplyTo(null); await reload(); }} onCancel={() => setReplyTo(null)} />
                      </li>
                    )}
                  </ol>
                )}
              </li>
            ))}
          </ol>
        )}

      {!known ? null : !me ? (
        <div className="flex flex-wrap items-center gap-3">
          <a className={buttonVariants({ variant: 'outline' })} href={signInHref()}>Se connecter pour participer</a>
          <span className="text-sm text-muted-foreground">Un compte suffit, la lecture reste ouverte à tous.</span>
        </div>
      ) : !canPost ? (
        <p className="text-sm text-muted-foreground">Votre compte ne peut pas écrire dans les discussions pour le moment.</p>
      ) : (
        <Composer path={path} closed={thread.closed} onDone={reload} />
      )}
    </div>
  );
}

function MessageView({ m, me, canReport, onReport, onReply }: {
  m: Message; me: Me | null; canReport: boolean; onReport: (m: Message, reason: string, note: string) => Promise<void>; onReply?: () => void;
}) {
  const hidden = m.status !== 'visible' || m.body === null;
  const source = safeUrl(m.source_url);
  const mine = !!me && me.id === m.author_id;
  const needsAnswer = (MESSAGE_KINDS as Record<string, { answer?: boolean }>)[m.kind]?.answer;
  const actions = !!onReply || (canReport && !mine && !hidden);
  return (
    <MessageGroup id={`message-${m.id}`} className="gap-3">
      <MessageRow>
        <MessageAvatar className="self-start group-has-data-[slot=message-footer]/message:translate-y-0">
          <Avatar className="size-8"><AvatarFallback className="text-[11px]">{initials(m.author_name)}</AvatarFallback></Avatar>
        </MessageAvatar>
        <MessageContent className="gap-1.5">
          <MessageHeader className="flex-wrap gap-x-2 gap-y-1 px-0 text-[13px]">
            <span className="font-semibold text-foreground">{m.author_name || 'Un participant'}</span>
            {m.team && <Badge variant="secondary">Équipe Seat 12A</Badge>}
            {m.post_author && <Badge variant="secondary">Auteur du post</Badge>}
            <Badge variant="outline" className="font-normal">{kindLabel(m.kind)}</Badge>
            <time className="font-normal tabular-nums" dateTime={m.created_at}>{shortDate(m.created_at)} à {clock(m.created_at)}</time>
          </MessageHeader>
          <Bubble variant={hidden ? 'outline' : 'muted'} className="max-w-full md:max-w-[85%]">
            <BubbleContent className={cn('text-[15px]', hidden && 'text-muted-foreground italic')}>
              {hidden
                ? <>Message masqué par la modération{m.moderation_reason ? ` : ${m.moderation_reason}` : '.'}</>
                : <p className="whitespace-pre-line">{m.body}</p>}
              {!hidden && source && (
                <a href={source} rel="noopener noreferrer nofollow ugc" target="_blank" className="mt-2 flex w-fit items-center gap-1.5 text-sm text-primary underline-offset-4 hover:underline">
                  <LinkIcon /> {sourceLabel(source).host}{sourceLabel(source).path}
                </a>
              )}
            </BubbleContent>
          </Bubble>
          {(m.ai_assisted || m.evidence_id || actions) && (
            <MessageFooter className="flex-wrap gap-x-3 gap-y-1 px-0 font-normal">
              {!hidden && m.ai_assisted && <span>Préparé avec une IA, selon son auteur</span>}
              {m.evidence_id && <span>Versé à la vérification comme élément de preuve</span>}
              {actions && (
                <span className="-ml-2 flex gap-1">
                  {onReply && <Button variant="ghost" size="sm" className="text-muted-foreground" onClick={onReply}><ReplyIcon data-icon="inline-start" />Répondre</Button>}
                  {canReport && !mine && !hidden && <ReportDialog onSubmit={(reason, note) => onReport(m, reason, note)} />}
                </span>
              )}
            </MessageFooter>
          )}
        </MessageContent>
      </MessageRow>

      {needsAnswer && m.response && (
        <MessageRow className="pl-10">
          <MessageContent className="gap-1.5">
            <MessageHeader className="px-0 text-[13px]">
              <span className="font-semibold text-foreground">{RESPONSES[m.response as keyof typeof RESPONSES] ?? m.response}</span>
              {m.responded_at && <span className="ml-2 font-normal tabular-nums">{shortDate(m.responded_at)}</span>}
            </MessageHeader>
            {m.response_text && (
              <Bubble variant="tinted" className="max-w-full md:max-w-[85%]">
                <BubbleContent className="text-[15px]"><p className="whitespace-pre-line">{m.response_text}</p></BubbleContent>
              </Bubble>
            )}
          </MessageContent>
        </MessageRow>
      )}
    </MessageGroup>
  );
}

const initials = (name: string | null) => (name ?? '').trim().split(/\s+/).slice(0, 2).map((w) => [...w][0] ?? '').join('').toUpperCase() || '?';

/* Report a message to the moderators: a reason (Tower's list) and an optional note. */
function ReportDialog({ onSubmit }: { onSubmit: (reason: string, note: string) => Promise<void> }) {
  const [open, setOpen] = React.useState(false);
  const [reason, setReason] = React.useState('');
  const [note, setNote] = React.useState('');
  const [busy, setBusy] = React.useState(false);
  return (
    <Dialog open={open} onOpenChange={(o) => { setOpen(o); if (!o) { setReason(''); setNote(''); } }}>
      <DialogTrigger asChild>
        <Button variant="ghost" size="sm" className="text-muted-foreground"><FlagIcon data-icon="inline-start" />Signaler</Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-md">
        <form className="flex flex-col gap-6" onSubmit={async (e) => { e.preventDefault(); setBusy(true); await onSubmit(reason, note.trim()); setBusy(false); setOpen(false); }}>
          <DialogHeader>
            <DialogTitle>Signaler ce message</DialogTitle>
            <DialogDescription>Un modérateur le lira. S’il retient le signalement, le message est masqué avec un motif public. Personne ne saura que c’est vous.</DialogDescription>
          </DialogHeader>
          <RadioGroup value={reason} onValueChange={setReason} aria-label="Motif du signalement">
            {Object.entries(REPORT_REASONS).map(([k, label]) => (
              <div key={k} className="flex items-center gap-3">
                <RadioGroupItem value={k} id={`report-${k}`} />
                <Label htmlFor={`report-${k}`} className="font-normal">{label}</Label>
              </div>
            ))}
          </RadioGroup>
          <Field>
            <FieldLabel htmlFor="report-note">Précision (facultatif)</FieldLabel>
            <Textarea id="report-note" maxLength={500} value={note} onChange={(e) => setNote(e.target.value)} className="min-h-16" />
          </Field>
          <DialogFooter>
            <DialogClose asChild><Button type="button" variant="outline">Annuler</Button></DialogClose>
            <Button type="submit" disabled={!reason || busy}>{busy && <Spinner data-icon="inline-start" />}Signaler</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

const LANGS = { fr: 'Français', en: 'Anglais', es: 'Espagnol', de: 'Allemand', it: 'Italien', pt: 'Portugais', ar: 'Arabe', nl: 'Néerlandais' };

function Composer({ path, parentId, closed, compact, onDone, onCancel }: {
  path: string; parentId?: string; closed: boolean; compact?: boolean; onDone: () => void | Promise<void>; onCancel?: () => void;
}) {
  const [kind, setKind] = React.useState<string>(closed ? 'correction_request' : parentId ? 'comment' : 'question');
  const [body, setBody] = React.useState('');
  const [source, setSource] = React.useState('');
  const [ai, setAi] = React.useState(false);
  const [lang, setLang] = React.useState('fr');
  const [busy, setBusy] = React.useState(false);
  const [problem, setProblem] = React.useState<string | null>(null);
  const id = parentId ? `reply-${parentId}` : 'new-message';
  const kinds = closed ? (['correction_request'] as const) : KINDS;
  const sourced = kind === 'refutes' || kind === 'supports';

  async function submit(ev: React.FormEvent) {
    ev.preventDefault();
    setBusy(true); setProblem(null);
    try {
      await call('POST', `${path}/messages`, {
        kind, body: body.trim(), lang, ai_assisted: ai,
        ...(source.trim() ? { source_url: source.trim() } : {}),
        ...(parentId ? { parent_id: parentId } : {}),
      });
      setBody(''); setSource(''); setAi(false);
      await onDone();
    } catch (e) {
      const err = e instanceof TowerError ? e : null;
      const wait = Number(err?.details?.retry_after_s);
      setProblem(err?.code === 'TWR-DSC-004' && wait > 0 ? `Mode lent : vous pourrez écrire à nouveau dans ${Math.ceil(wait / 60)} minute${wait > 60 ? 's' : ''}.` : errorText(err?.code ?? null));
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} className={cn(!compact && 'rounded-xl bg-muted/60 p-4 md:p-5')}>
      <FieldGroup className="gap-4">
        {!compact && <h3 className="text-sm font-semibold">Participer à la discussion</h3>}
        <div className="grid gap-4 sm:grid-cols-[minmax(0,1fr)_10rem]">
          <Field>
            <FieldLabel htmlFor={`${id}-kind`}>Type de message</FieldLabel>
            <Select value={kind} onValueChange={setKind}>
              <SelectTrigger id={`${id}-kind`} className="w-full bg-background"><SelectValue /></SelectTrigger>
              <SelectContent>
                {kinds.map((k) => <SelectItem key={k} value={k}>{kindLabel(k)}</SelectItem>)}
              </SelectContent>
            </Select>
            <FieldDescription>{MESSAGE_KINDS[kind as keyof typeof MESSAGE_KINDS]?.hint}</FieldDescription>
          </Field>
          <Field>
            <FieldLabel htmlFor={`${id}-lang`}>Langue</FieldLabel>
            <Select value={lang} onValueChange={setLang}>
              <SelectTrigger id={`${id}-lang`} className="w-full bg-background"><SelectValue /></SelectTrigger>
              <SelectContent>
                {Object.entries(LANGS).map(([k, label]) => <SelectItem key={k} value={k}>{label}</SelectItem>)}
              </SelectContent>
            </Select>
          </Field>
        </div>
        <Field>
          <FieldLabel htmlFor={`${id}-body`}>{parentId ? 'Votre réponse' : 'Votre message'}</FieldLabel>
          <Textarea id={`${id}-body`} required maxLength={MAX_BODY} value={body} onChange={(e) => setBody(e.target.value)} className="min-h-24 bg-background" />
          <FieldDescription className="text-right tabular-nums">{body.length.toLocaleString('fr-FR')} / {MAX_BODY.toLocaleString('fr-FR')}</FieldDescription>
        </Field>
        <Field>
          <FieldLabel htmlFor={`${id}-source`}>Lien vers une source{sourced ? '' : ' (facultatif)'}</FieldLabel>
          <Input id={`${id}-source`} type="url" required={sourced} maxLength={2000} value={source} onChange={(e) => setSource(e.target.value)} placeholder="https://…" className="bg-background" />
          {sourced && <FieldDescription>Un élément sourcé peut être versé à la vérification comme preuve.</FieldDescription>}
        </Field>
        <Field orientation="horizontal">
          <Checkbox id={`${id}-ai`} checked={ai} onCheckedChange={(v) => setAi(v === true)} />
          <FieldLabel htmlFor={`${id}-ai`} className="font-normal">J’ai préparé ce message avec une IA</FieldLabel>
        </Field>
        {problem && (
          <Alert variant="destructive"><AlertDescription>{problem}</AlertDescription></Alert>
        )}
        <div className="flex flex-wrap items-center gap-2">
          <Button type="submit" disabled={busy || !body.trim()}>{busy && <Spinner data-icon="inline-start" />}{parentId ? 'Répondre' : 'Publier'}</Button>
          {onCancel && <Button type="button" variant="ghost" onClick={onCancel}>Annuler</Button>}
        </div>
      </FieldGroup>
    </form>
  );
}
