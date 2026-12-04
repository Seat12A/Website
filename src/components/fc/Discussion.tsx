/*
 * The discussion of a fact-check (Tower: GET /v1/cases/{id}/discussion and the routes of docs/api-tower.md §3.5). The
 * thread is read on the server (public, cached with the page) and shown without JavaScript; once in the browser it is
 * read again from Tower with the visitor's session, to write, reply, react and moderate.
 *
 * Rules that come from Tower (docs/tower/discussions.md): simple messages in Markdown, chronological, one level of
 * replies, reactions that never order the thread; mentions `<@account_id>` and `<#short_id>`; moderators
 * (`discussions:moderate`) hide messages with a public reason and close the discussion.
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
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Spinner } from '@/components/ui/spinner';
import { Textarea } from '@/components/ui/textarea';
import { Message as MessageRow, MessageAvatar, MessageContent, MessageFooter, MessageGroup, MessageHeader } from '@/components/ui/message';
import { AddReactionIcon, LockIcon, LockOpenIcon, ReplyIcon, VisibilityIcon, VisibilityOffIcon } from '@/components/icons';
import { call, can, currentAccount, signInHref, TowerError, type Me } from '@/lib/tower-browser';
import { clock, errorText, shortDate } from '@/lib/labels.js';
import { cn } from '@/lib/utils';
import { MessageBody } from './MessageBody';

export interface Reaction { emoji: string; count: number; mine: boolean }
export interface Message {
  id: string; parent_id: string | null; body: string | null; lang: string; ai_assisted: boolean;
  author_id: string | null; author_name: string | null; mentions: string[]; case_mentions: string[];
  status: string; moderation_reason: string | null; reactions: Reaction[]; created_at: string;
}
export interface Thread {
  case: string; closed: boolean; closed_until: string | null; reason: string | null; messages: Message[];
}

const MAX_BODY = 4000;
/* The reactions offered in one click; Tower accepts any single emoji or :shortcode:. */
const PALETTE = ['👍', '❤️', '😂', '😮', '🤔', '👀', '✅', '🙏'];

const failure = (e: unknown) => errorText(e instanceof TowerError ? e.code : null);

export function Discussion({ caseId, initial }: { caseId: string; initial: Thread | null }) {
  const [thread, setThread] = React.useState<Thread | null>(initial);
  const [me, setMe] = React.useState<Me | null>(null);
  const [known, setKnown] = React.useState(false);          // the session has been checked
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
  const canPost = can(me, 'discussions:post');
  const canModerate = can(me, 'discussions:moderate');
  const canWrite = canPost && (!thread.closed || canModerate);
  // Names of the people in the thread: for mention chips and for the @ suggestions of the composer.
  const names = new Map<string, string>();
  for (const m of thread.messages) if (m.author_id && m.author_name) names.set(m.author_id, m.author_name);

  async function act(run: () => Promise<unknown>, done?: string) {
    setNotice(null);
    try {
      await run();
      if (done) setNotice({ ok: true, text: done });
      await reload();
    } catch (e) {
      setNotice({ ok: false, text: failure(e) });
    }
  }

  async function toggleReaction(m: Message, emoji: string) {
    const mine = m.reactions.some((r) => r.emoji === emoji && r.mine);
    setNotice(null);
    try {
      const reactions = await call<Reaction[]>(mine ? 'DELETE' : 'PUT',
        `/v1/discussion/messages/${encodeURIComponent(m.id)}/reactions/${encodeURIComponent(emoji)}`);
      setThread((t) => t && { ...t, messages: t.messages.map((x) => (x.id === m.id ? { ...x, reactions } : x)) });
    } catch (e) {
      setNotice({ ok: false, text: failure(e) });
    }
  }

  const messageProps = (m: Message) => ({
    m, me, names, canModerate,
    onReact: canPost ? (emoji: string) => toggleReaction(m, emoji) : undefined,
    onHide: (reason: string) => act(() => call('POST', `/v1/discussion/messages/${encodeURIComponent(m.id)}/hide`, { reason }), 'Le message est masqué.'),
    onRestore: () => act(() => call('POST', `/v1/discussion/messages/${encodeURIComponent(m.id)}/restore`), 'Le message est de nouveau visible.'),
  });

  return (
    <div className="flex flex-col gap-6">
      <p className="text-[15px] leading-relaxed text-muted-foreground">
        Questions, sources, remarques : la discussion nourrit la vérification, sans la décider. Le verdict ne change que
        par des preuves ajoutées à la vérification, jamais par le nombre de messages ou de réactions. Les messages sont
        dans l’ordre où ils ont été écrits.
      </p>

      {thread.closed && (
        <Alert>
          <LockIcon />
          <AlertTitle>La discussion est fermée{thread.closed_until ? ` jusqu’au ${shortDate(thread.closed_until)}` : ''}.</AlertTitle>
          <AlertDescription>{thread.reason ? `${thread.reason}. ` : ''}Elle reste lisible ; seule la modération peut y écrire.</AlertDescription>
        </Alert>
      )}

      {canModerate && (
        <ClosureControl closed={thread.closed}
          onSubmit={(closed, reason) => act(() => call('PUT', `${path}/closure`, { closed, ...(reason ? { reason } : {}) }))} />
      )}

      {notice && (
        <Alert variant={notice.ok ? 'default' : 'destructive'}>
          <AlertDescription>{notice.text}</AlertDescription>
        </Alert>
      )}

      {thread.messages.length === 0
        ? <p className="text-sm text-muted-foreground">Personne n’a encore écrit dans cette discussion.</p>
        : (
          <ol className="flex flex-col gap-6">
            {roots.map((m) => (
              <li key={m.id}>
                <MessageView {...messageProps(m)}
                  onReply={canWrite && m.status === 'visible' ? () => setReplyTo(replyTo === m.id ? null : m.id) : undefined} />
                {(replies(m.id).length > 0 || replyTo === m.id) && (
                  <ol className="mt-4 ml-4 flex flex-col gap-5 border-l pl-4 md:pl-6">
                    {replies(m.id).map((r) => (
                      <li key={r.id}><MessageView {...messageProps(r)} /></li>
                    ))}
                    {replyTo === m.id && (
                      <li>
                        <Composer path={path} parentId={m.id} names={names} compact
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
      ) : canWrite ? (
        <Composer path={path} names={names} onDone={reload} />
      ) : null}
    </div>
  );
}

function MessageView({ m, me, names, canModerate, onReply, onReact, onHide, onRestore }: {
  m: Message; me: Me | null; names: Map<string, string>; canModerate: boolean; onReply?: () => void;
  onReact?: (emoji: string) => Promise<void>; onHide: (reason: string) => Promise<void>; onRestore: () => Promise<void>;
}) {
  const hidden = m.status !== 'visible';
  const shown = m.body !== null;                    // moderators still read a hidden message
  const mine = !!me && me.id === m.author_id;
  const footer = (!hidden && (m.ai_assisted || m.reactions.length > 0 || !!onReact)) || !!onReply || canModerate;
  return (
    <MessageGroup id={`message-${m.id}`} className="gap-3">
      <MessageRow>
        <MessageAvatar className="self-start group-has-data-[slot=message-footer]/message:translate-y-0">
          <Avatar className="size-8"><AvatarFallback className="text-[11px]">{initials(m.author_name)}</AvatarFallback></Avatar>
        </MessageAvatar>
        <MessageContent className="gap-1.5">
          <MessageHeader className="flex-wrap gap-x-2 gap-y-1 px-0 text-[13px]">
            <span className="font-semibold text-foreground">{m.author_name || 'Un participant'}</span>
            {mine && <Badge variant="secondary">Vous</Badge>}
            {hidden && <Badge variant="outline" className="font-normal">Masqué</Badge>}
            <time className="font-normal tabular-nums" dateTime={m.created_at}>{shortDate(m.created_at)} à {clock(m.created_at)}</time>
          </MessageHeader>
          <Bubble variant={hidden ? 'outline' : 'muted'} className="max-w-full md:max-w-[85%]">
            <BubbleContent className="text-[15px]">
              {hidden && (
                <p className={cn('text-muted-foreground italic', shown && 'mb-2')}>
                  Message masqué par la modération{m.moderation_reason ? ` : ${m.moderation_reason}` : '.'}
                </p>
              )}
              {shown && (
                <div className={cn(hidden && 'opacity-70')}>
                  <MessageBody body={m.body ?? ''} people={m.mentions} cases={m.case_mentions} names={names} />
                </div>
              )}
            </BubbleContent>
          </Bubble>
          {footer && (
            <MessageFooter className="flex-wrap items-center gap-x-3 gap-y-1 px-0 font-normal">
              {!hidden && m.reactions.length > 0 && (
                <span className="flex flex-wrap gap-1" aria-label="Réactions">
                  {m.reactions.map((r) => (
                    <Button key={r.emoji} variant={r.mine ? 'secondary' : 'outline'} size="sm" disabled={!onReact}
                      aria-pressed={r.mine} aria-label={`${r.emoji} : ${r.count}${r.mine ? ', dont vous' : ''}`}
                      className={cn('h-7 gap-1 rounded-full px-2 tabular-nums disabled:opacity-100', r.mine && 'ring-1 ring-primary/40')}
                      onClick={() => onReact?.(r.emoji)}>
                      <span>{r.emoji}</span>{r.count}
                    </Button>
                  ))}
                </span>
              )}
              {!hidden && m.ai_assisted && <span>Préparé avec une IA, selon son auteur</span>}
              <span className="-ml-2 flex gap-1">
                {!hidden && onReact && <ReactionPicker onPick={onReact} />}
                {onReply && <Button variant="ghost" size="sm" className="text-muted-foreground" onClick={onReply}><ReplyIcon data-icon="inline-start" />Répondre</Button>}
                {canModerate && (hidden
                  ? <Button variant="ghost" size="sm" className="text-muted-foreground" onClick={onRestore}><VisibilityIcon data-icon="inline-start" />Rétablir</Button>
                  : <ReasonDialog trigger={<><VisibilityOffIcon data-icon="inline-start" />Masquer</>} title="Masquer ce message"
                      description="Le message garde sa place, avec ce motif visible de tous, sans son texte." label="Motif public"
                      action="Masquer" required onSubmit={onHide} />)}
              </span>
            </MessageFooter>
          )}
        </MessageContent>
      </MessageRow>
    </MessageGroup>
  );
}

const initials = (name: string | null) => (name ?? '').trim().split(/\s+/).slice(0, 2).map((w) => [...w][0] ?? '').join('').toUpperCase() || '?';

function ReactionPicker({ onPick }: { onPick: (emoji: string) => Promise<void> }) {
  const [open, setOpen] = React.useState(false);
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button variant="ghost" size="sm" className="text-muted-foreground"><AddReactionIcon data-icon="inline-start" />Réagir</Button>
      </PopoverTrigger>
      <PopoverContent className="w-auto p-1.5" align="start">
        <div className="flex gap-0.5">
          {PALETTE.map((e) => (
            <Button key={e} variant="ghost" size="sm" className="size-9 p-0 text-lg" aria-label={e}
              onClick={async () => { setOpen(false); await onPick(e); }}>{e}</Button>
          ))}
        </div>
      </PopoverContent>
    </Popover>
  );
}

/* A moderator action with a reason (hide a message, close the discussion). */
function ReasonDialog({ trigger, title, description, label, action, required, onSubmit }: {
  trigger: React.ReactNode; title: string; description: string; label: string; action: string; required?: boolean;
  onSubmit: (reason: string) => Promise<void>;
}) {
  const [open, setOpen] = React.useState(false);
  const [reason, setReason] = React.useState('');
  const [busy, setBusy] = React.useState(false);
  return (
    <Dialog open={open} onOpenChange={(o) => { setOpen(o); if (!o) setReason(''); }}>
      <DialogTrigger asChild>
        <Button variant="ghost" size="sm" className="text-muted-foreground">{trigger}</Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-md">
        <form className="flex flex-col gap-6" onSubmit={async (e) => {
          e.preventDefault(); setBusy(true);
          try { await onSubmit(reason.trim()); } finally { setBusy(false); setOpen(false); setReason(''); }
        }}>
          <DialogHeader>
            <DialogTitle>{title}</DialogTitle>
            <DialogDescription>{description}</DialogDescription>
          </DialogHeader>
          <Field>
            <FieldLabel htmlFor="moderation-reason">{label}{required ? '' : ' (facultatif)'}</FieldLabel>
            <Input id="moderation-reason" maxLength={1000} required={required} value={reason} onChange={(e) => setReason(e.target.value)} />
          </Field>
          <DialogFooter>
            <DialogClose asChild><Button type="button" variant="outline">Annuler</Button></DialogClose>
            <Button type="submit" disabled={busy || (required && !reason.trim())}>{busy && <Spinner data-icon="inline-start" />}{action}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function ClosureControl({ closed, onSubmit }: { closed: boolean; onSubmit: (closed: boolean, reason: string) => Promise<void> }) {
  return (
    <div className="-ml-2 flex items-center gap-2">
      {closed
        ? <Button variant="ghost" size="sm" className="text-muted-foreground" onClick={() => onSubmit(false, '')}><LockOpenIcon data-icon="inline-start" />Rouvrir la discussion</Button>
        : <ReasonDialog trigger={<><LockIcon data-icon="inline-start" />Fermer la discussion</>} title="Fermer la discussion"
            description="Elle reste lisible, mais seule la modération pourra y écrire, jusqu’à ce que vous la rouvriez." label="Motif affiché"
            action="Fermer la discussion" onSubmit={(reason) => onSubmit(true, reason)} />}
    </div>
  );
}

const LANGS: Record<string, string> = { fr: 'Français', en: 'Anglais', es: 'Espagnol', de: 'Allemand', it: 'Italien', pt: 'Portugais', ar: 'Arabe', nl: 'Néerlandais' };

interface Suggestion { insert: string; label: string; hint?: string }

/* The token being typed just before the caret: `@name` (a person) or `#words` (a fact-check). */
function tokenAt(text: string, caret: number): { kind: '@' | '#'; query: string; start: number } | null {
  const m = /(^|\s)([@#])([^\s@#<>]{0,40})$/.exec(text.slice(0, caret));
  return m ? { kind: m[2] as '@' | '#', query: m[3], start: caret - m[3].length - 1 } : null;
}

function Composer({ path, parentId, names, compact, onDone, onCancel }: {
  path: string; parentId?: string; names: Map<string, string>; compact?: boolean; onDone: () => void | Promise<void>; onCancel?: () => void;
}) {
  const [body, setBody] = React.useState('');
  const [ai, setAi] = React.useState(false);
  const [lang, setLang] = React.useState('fr');
  const [busy, setBusy] = React.useState(false);
  const [problem, setProblem] = React.useState<string | null>(null);
  const [suggestions, setSuggestions] = React.useState<{ start: number; items: Suggestion[] } | null>(null);
  const [active, setActive] = React.useState(0);
  const area = React.useRef<HTMLTextAreaElement>(null);
  const searchSeq = React.useRef(0);
  const id = parentId ? `reply-${parentId}` : 'new-message';

  async function suggest(text: string, caret: number) {
    const seq = ++searchSeq.current;
    const token = tokenAt(text, caret);
    if (!token) { setSuggestions(null); return; }
    const q = token.query.toLowerCase();
    if (token.kind === '@') {
      const items = [...names].filter(([, name]) => name.toLowerCase().includes(q)).slice(0, 6)
        .map(([key, name]) => ({ insert: `<@${key}> `, label: `@${name}` }));
      setSuggestions(items.length ? { start: token.start, items } : null); setActive(0);
      return;
    }
    if (q.length < 2) { setSuggestions(null); return; }
    try {
      const found = await call<{ items: { short_id: string; title: string }[] }>('GET', `/v1/cases/search?q=${encodeURIComponent(token.query)}&per_page=5`);
      if (seq !== searchSeq.current) return;              // a newer keystroke won
      const items = found.items.map((c) => ({ insert: `<#${c.short_id}> `, label: `#${c.short_id}`, hint: c.title }));
      setSuggestions(items.length ? { start: token.start, items } : null); setActive(0);
    } catch { if (seq === searchSeq.current) setSuggestions(null); }
  }

  function pick(s: Suggestion) {
    const el = area.current;
    if (!el || !suggestions) return;
    const next = body.slice(0, suggestions.start) + s.insert + body.slice(el.selectionStart);
    const at = suggestions.start + s.insert.length;
    setBody(next); setSuggestions(null);
    requestAnimationFrame(() => { el.focus(); el.setSelectionRange(at, at); });
  }

  function onKeyDown(e: React.KeyboardEvent<HTMLTextAreaElement>) {
    if (!suggestions) return;
    const n = suggestions.items.length;
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      setActive((a) => (a + (e.key === 'ArrowDown' ? 1 : n - 1)) % n);
    } else if (e.key === 'Enter' || e.key === 'Tab') {
      e.preventDefault(); pick(suggestions.items[active]);
    } else if (e.key === 'Escape') {
      setSuggestions(null);
    }
  }

  async function submit(ev: React.FormEvent) {
    ev.preventDefault();
    setBusy(true); setProblem(null);
    try {
      await call('POST', `${path}/messages`, { body: body.trim(), lang, ai_assisted: ai, ...(parentId ? { parent_id: parentId } : {}) });
      setBody(''); setAi(false);
      await onDone();
    } catch (e) {
      setProblem(failure(e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} className={cn(!compact && 'rounded-xl bg-muted/60 p-4 md:p-5')}>
      <FieldGroup className="gap-4">
        {!compact && <h3 className="text-sm font-semibold">Participer à la discussion</h3>}
        <Field>
          <FieldLabel htmlFor={`${id}-body`}>{parentId ? 'Votre réponse' : 'Votre message'}</FieldLabel>
          <div className="relative">
            <Textarea id={`${id}-body`} ref={area} required maxLength={MAX_BODY} value={body}
              onChange={(e) => { setBody(e.target.value); suggest(e.target.value, e.target.selectionStart); }}
              onKeyDown={onKeyDown} onBlur={() => setTimeout(() => setSuggestions(null), 150)}
              aria-autocomplete="list" aria-expanded={!!suggestions} className="min-h-24 bg-background" />
            {suggestions && (
              <ul role="listbox" className="absolute inset-x-0 top-full z-10 mt-1 max-h-60 overflow-auto rounded-md border bg-popover p-1 shadow-md">
                {suggestions.items.map((s, i) => (
                  <li key={s.insert} role="option" aria-selected={i === active}>
                    <button type="button" onMouseDown={(e) => { e.preventDefault(); pick(s); }}
                      className={cn('flex w-full items-baseline gap-2 rounded-sm px-2 py-1.5 text-left text-sm', i === active && 'bg-accent')}>
                      <span className="font-medium">{s.label}</span>
                      {s.hint && <span className="truncate text-muted-foreground">{s.hint}</span>}
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
          <FieldDescription className="flex flex-wrap justify-between gap-2">
            <span>Markdown accepté (**gras**, *italique*, listes, liens). Tapez @ pour citer quelqu’un de la discussion, # pour citer une vérification.</span>
            <span className="tabular-nums">{body.length.toLocaleString('fr-FR')} / {MAX_BODY.toLocaleString('fr-FR')}</span>
          </FieldDescription>
        </Field>
        <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
          <Field orientation="horizontal" className="w-auto">
            <FieldLabel htmlFor={`${id}-lang`} className="font-normal">Langue</FieldLabel>
            <Select value={lang} onValueChange={setLang}>
              <SelectTrigger id={`${id}-lang`} size="sm" className="w-36 bg-background"><SelectValue /></SelectTrigger>
              <SelectContent>
                {Object.entries(LANGS).map(([k, label]) => <SelectItem key={k} value={k}>{label}</SelectItem>)}
              </SelectContent>
            </Select>
          </Field>
          <Field orientation="horizontal" className="w-auto">
            <Checkbox id={`${id}-ai`} checked={ai} onCheckedChange={(v) => setAi(v === true)} />
            <FieldLabel htmlFor={`${id}-ai`} className="font-normal">J’ai préparé ce message avec une IA</FieldLabel>
          </Field>
        </div>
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
