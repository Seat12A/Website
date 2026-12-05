/*
 * The discussion of a fact-check, rebuilt on the chat primitives (MessageScroller, Message, Bubble, Marker). Rules from
 * Tower (docs/tower/discussions.md): messages in Markdown, chronological, one level of replies, reactions that never
 * order the thread, mentions, hidden messages with a public reason, closing by the moderators.
 */
import * as React from "react"
import {
  BotIcon, EllipsisIcon, EyeIcon, EyeOffIcon, LockIcon, LockOpenIcon, MessageSquareIcon, ReplyIcon, SmilePlusIcon,
} from "lucide-react"
import { toast } from "sonner"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Avatar, AvatarFallback } from "@/components/ui/avatar"
import { Badge } from "@/components/ui/badge"
import { Bubble, BubbleContent, BubbleReactions } from "@/components/ui/bubble"
import { Button } from "@/components/ui/button"
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuGroup, DropdownMenuItem, DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty"
import { Marker, MarkerContent } from "@/components/ui/marker"
import { Message, MessageAvatar, MessageContent, MessageFooter, MessageGroup, MessageHeader } from "@/components/ui/message"
import {
  MessageScroller, MessageScrollerButton, MessageScrollerContent, MessageScrollerItem, MessageScrollerProvider, MessageScrollerViewport,
} from "@/components/ui/message-scroller"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { Skeleton } from "@/components/ui/skeleton"
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip"
import { initials, useSession } from "@/components/app/session"
import { useI18n } from "@/i18n/react"
import { errorMessage } from "@/lib/errors"
import { call, signInHref } from "@/lib/tower-browser"
import { cn } from "@/lib/utils"
import { Composer } from "./composer"
import { CloseDialog, HideDialog } from "./discussion-dialogs"
import { MessageBody } from "./message-body"
import type { DiscussionMessage, DiscussionState, Reaction } from "./use-discussion"

/* The reactions offered in one click; Tower accepts any single emoji or :shortcode:. */
const PALETTE = ["👍", "❤️", "😂", "😮", "🤔", "👀", "✅", "🙏"]

export function Discussion({ caseId, state, className }: { caseId: string; state: DiscussionState; className?: string }) {
  const { t, f, locale } = useI18n()
  const { me, status, can } = useSession()
  const { thread, reload, setReactions } = state
  const [replyTo, setReplyTo] = React.useState<string | null>(null)
  const [hiding, setHiding] = React.useState<DiscussionMessage | null>(null)
  const [closing, setClosing] = React.useState(false)
  React.useEffect(() => setReplyTo(null), [caseId])

  const canPost = can("discussions:post")
  const canModerate = can("discussions:moderate")
  const closed = !!thread?.closed
  const canWrite = canPost && (!closed || canModerate)

  const messages = thread?.messages ?? []
  const roots = React.useMemo(() => messages.filter((m) => !m.parent_id), [messages])
  const repliesOf = React.useMemo(() => {
    const map = new Map<string, DiscussionMessage[]>()
    for (const m of messages) if (m.parent_id) map.set(m.parent_id, [...(map.get(m.parent_id) ?? []), m])
    return map
  }, [messages])
  /* the people of the thread: for the mention chips and the @ suggestions */
  const names = React.useMemo(() => {
    const map = new Map<string, string>()
    for (const m of messages) if (m.author_id && m.author_name) map.set(m.author_id, m.author_name)
    return map
  }, [messages])

  const fail = React.useCallback((e: unknown) => toast.error(errorMessage(e, t, locale, f)), [t, locale, f])

  const react = React.useCallback(async (m: DiscussionMessage, emoji: string) => {
    const mine = m.reactions.some((r) => r.emoji === emoji && r.mine)
    try {
      setReactions(m.id, await call<Reaction[]>(mine ? "DELETE" : "PUT", `/v1/discussion/messages/${encodeURIComponent(m.id)}/reactions/${encodeURIComponent(emoji)}`))
    } catch (e) { fail(e) }
  }, [setReactions, fail])

  const restore = React.useCallback(async (m: DiscussionMessage) => {
    try { await call("POST", `/v1/discussion/messages/${encodeURIComponent(m.id)}/restore`); toast.success(t("discussion.restored")); await reload() } catch (e) { fail(e) }
  }, [reload, fail, t])

  const shared = { names, canPost, canModerate, canReply: canWrite, myId: me?.id ?? null, onReact: react, onRestore: restore, onHide: setHiding }

  async function setClosure(closedNext: boolean, reason = "", until = "") {
    await call("PUT", `/v1/cases/${encodeURIComponent(caseId)}/discussion/closure`, {
      closed: closedNext, ...(reason ? { reason } : {}), ...(until ? { until: new Date(`${until}T23:59:59`).toISOString() } : {}),
    })
    toast.success(closedNext ? t("discussion.closedToast") : t("discussion.reopenedToast"))
    await reload()
  }

  if (state.status === "loading" && !thread) {
    return (
      <div className={cn("flex flex-col gap-6 py-4", className)} aria-busy="true">
        {[0, 1, 2].map((i) => (
          <div key={i} className="flex gap-2"><Skeleton className="size-8 shrink-0 rounded-full" /><div className="flex flex-1 flex-col gap-2"><Skeleton className="h-3 w-32" /><Skeleton className="h-14 w-4/5" /></div></div>
        ))}
      </div>
    )
  }
  if (!thread) {
    return (
      <div className={className}>
        <Alert><MessageSquareIcon /><AlertTitle>{t("discussion.unavailableTitle")}</AlertTitle><AlertDescription>{t("discussion.unavailableDescription")}</AlertDescription></Alert>
      </div>
    )
  }

  return (
    <div className={cn("flex min-h-0 flex-col", className)}>
      {(closed || canModerate) && (
        <div className="flex shrink-0 flex-col gap-3 pb-3">
          {closed && (
            <Alert>
              <LockIcon />
              <AlertTitle>{thread.closed_until ? t("discussion.closedUntil", { date: f.date(thread.closed_until) }) : t("discussion.closedTitle")}</AlertTitle>
              <AlertDescription>{[thread.reason, t("discussion.closedDescription")].filter(Boolean).join(" ")}</AlertDescription>
            </Alert>
          )}
          {canModerate && (
            <div className="flex justify-end">
              {closed ? (
                <Button variant="outline" size="sm" onClick={() => setClosure(false).catch(fail)}><LockOpenIcon data-icon="inline-start" />{t("discussion.reopen")}</Button>
              ) : (
                <Button variant="outline" size="sm" onClick={() => setClosing(true)}><LockIcon data-icon="inline-start" />{t("discussion.close")}</Button>
              )}
            </div>
          )}
        </div>
      )}

      <MessageScrollerProvider autoScroll defaultScrollPosition="end">
        <MessageScroller className="min-h-0 flex-1">
          <MessageScrollerViewport aria-label={t("discussion.thread")}>
            <MessageScrollerContent className="gap-6 pb-4">
              <MessageScrollerItem>
                <Marker variant="separator"><MarkerContent>{t("discussion.rule")}</MarkerContent></Marker>
              </MessageScrollerItem>
              {roots.length === 0 && (
                <MessageScrollerItem>
                  <Empty>
                    <EmptyHeader>
                      <EmptyMedia variant="icon"><MessageSquareIcon /></EmptyMedia>
                      <EmptyTitle>{t("discussion.emptyTitle")}</EmptyTitle>
                      <EmptyDescription>{canWrite ? t("discussion.emptyDescription") : t("discussion.emptyReadOnly")}</EmptyDescription>
                    </EmptyHeader>
                  </Empty>
                </MessageScrollerItem>
              )}
              {roots.map((m) => {
                const replies = repliesOf.get(m.id) ?? []
                return (
                  <MessageScrollerItem key={m.id} messageId={m.id}>
                    <div className="flex flex-col gap-4 pb-3">
                      <MessageItem m={m} {...shared} onReply={m.status === "visible" ? () => setReplyTo(replyTo === m.id ? null : m.id) : undefined} />
                      {(replies.length > 0 || replyTo === m.id) && (
                        <div className="ml-4 flex flex-col gap-4 border-l pl-4 sm:ml-10">
                          {replies.map((r) => <MessageItem key={r.id} m={r} {...shared} />)}
                          {replyTo === m.id && (
                            <Composer caseId={caseId} parentId={m.id} names={names} autoFocus onCancel={() => setReplyTo(null)}
                              onDone={async () => { setReplyTo(null); await reload() }} />
                          )}
                        </div>
                      )}
                    </div>
                  </MessageScrollerItem>
                )
              })}
            </MessageScrollerContent>
          </MessageScrollerViewport>
          <MessageScrollerButton><span className="sr-only">{t("discussion.latest")}</span></MessageScrollerButton>
        </MessageScroller>
      </MessageScrollerProvider>

      <div className="shrink-0 border-t pt-4">
        {status !== "signed-in" ? (
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
            <Button asChild><a href={signInHref()}>{t("discussion.signIn")}</a></Button>
            <p className="text-sm text-muted-foreground">{t("discussion.signInHelp")}</p>
          </div>
        ) : !canPost ? (
          <p className="text-sm text-muted-foreground">{t("discussion.restricted")}</p>
        ) : canWrite ? (
          <Composer caseId={caseId} names={names} onDone={reload} />
        ) : (
          <p className="text-sm text-muted-foreground">{t("discussion.closedReadOnly")}</p>
        )}
      </div>

      <HideDialog open={!!hiding} onOpenChange={(o) => !o && setHiding(null)}
        onSubmit={async (reason) => { await call("POST", `/v1/discussion/messages/${encodeURIComponent(hiding!.id)}/hide`, { reason }); toast.success(t("discussion.hiddenToast")); await reload() }} />
      <CloseDialog open={closing} onOpenChange={setClosing} onSubmit={(reason, until) => setClosure(true, reason, until)} />
    </div>
  )
}

/* ---------- one message ---------- */

interface ItemProps {
  m: DiscussionMessage
  names: Map<string, string>
  canPost: boolean
  canModerate: boolean
  canReply: boolean
  myId: string | null
  onReply?: () => void
  onReact: (m: DiscussionMessage, emoji: string) => void
  onRestore: (m: DiscussionMessage) => void
  onHide: (m: DiscussionMessage) => void
}

const MessageItem = React.memo(function MessageItem({ m, names, canPost, canModerate, canReply, myId, onReply, onReact, onRestore, onHide }: ItemProps) {
  const { t, f } = useI18n()
  const hidden = m.status !== "visible"
  const hasText = m.body !== null                       // moderators still read a hidden message
  const mine = !!myId && myId === m.author_id
  const name = m.author_name || t("discussion.member")
  const reactions = hidden ? [] : m.reactions
  return (
    <MessageGroup id={`message-${m.id}`}>
      <Message>
        <MessageAvatar className="self-start group-has-data-[slot=message-footer]/message:translate-y-0">
          <Avatar><AvatarFallback className="text-xs">{initials(m.author_name)}</AvatarFallback></Avatar>
        </MessageAvatar>
        <MessageContent className="gap-1.5">
          <MessageHeader className="flex-wrap gap-x-2 gap-y-1 px-0 text-[13px]">
            <span className="font-semibold text-foreground">{name}</span>
            {mine && <Badge variant="secondary">{t("discussion.you")}</Badge>}
            {hidden && <Badge variant="outline">{t("discussion.hidden")}</Badge>}
            <time className="font-normal tabular-nums" dateTime={m.created_at} title={f.dateTime(m.created_at)} suppressHydrationWarning>{f.relative(m.created_at)}</time>
            {!hidden && m.ai_assisted && <Badge variant="outline" className="font-normal"><BotIcon data-icon="inline-start" />{t("discussion.aiBadge")}</Badge>}
          </MessageHeader>
          <Bubble variant={hidden ? "outline" : "muted"} className={cn("max-w-full md:max-w-[88%]", reactions.length > 0 && "mb-3")}>
            <BubbleContent className="text-sm">
              {hidden && (
                <p className={cn("text-muted-foreground", hasText && "mb-2")}>
                  {m.moderation_reason ? t("discussion.hiddenWithReason", { reason: m.moderation_reason }) : t("discussion.hiddenNoReason")}
                </p>
              )}
              {hasText && <div className={cn(hidden && "opacity-70")}><MessageBody body={m.body ?? ""} people={m.mentions} cases={m.case_mentions} names={names} /></div>}
            </BubbleContent>
            {reactions.length > 0 && (
              <BubbleReactions side="bottom" align="start">
                {reactions.map((r) => (
                  <Button key={r.emoji} variant={r.mine ? "secondary" : "ghost"} size="xs" disabled={!canPost} aria-pressed={r.mine}
                    aria-label={t("discussion.reactionLabel", { emoji: r.emoji, count: r.count })}
                    className="rounded-full px-2 tabular-nums disabled:opacity-100" onClick={() => onReact(m, r.emoji)}>
                    <span>{r.emoji}</span>{r.count}
                  </Button>
                ))}
              </BubbleReactions>
            )}
          </Bubble>
          {(!hidden && (canPost || onReply)) || canModerate ? (
            <MessageFooter className="gap-1 px-0">
              {!hidden && canPost && <ReactionPicker onPick={(e) => onReact(m, e)} />}
              {onReply && canReply && (
                <Button variant="ghost" size="xs" className="text-muted-foreground" onClick={onReply}><ReplyIcon data-icon="inline-start" />{t("discussion.reply")}</Button>
              )}
              {canModerate && (
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button variant="ghost" size="icon-xs" className="text-muted-foreground" aria-label={t("discussion.moderate")}><EllipsisIcon /></Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="start">
                    <DropdownMenuGroup>
                      {hidden
                        ? <DropdownMenuItem onSelect={() => onRestore(m)}><EyeIcon />{t("discussion.restore")}</DropdownMenuItem>
                        : <DropdownMenuItem onSelect={() => onHide(m)}><EyeOffIcon />{t("discussion.hide")}</DropdownMenuItem>}
                    </DropdownMenuGroup>
                  </DropdownMenuContent>
                </DropdownMenu>
              )}
            </MessageFooter>
          ) : null}
        </MessageContent>
      </Message>
    </MessageGroup>
  )
})

function ReactionPicker({ onPick }: { onPick: (emoji: string) => void }) {
  const { t } = useI18n()
  const [open, setOpen] = React.useState(false)
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <Tooltip>
        <TooltipTrigger asChild>
          <PopoverTrigger asChild>
            <Button variant="ghost" size="icon-xs" className="text-muted-foreground" aria-label={t("discussion.react")}><SmilePlusIcon /></Button>
          </PopoverTrigger>
        </TooltipTrigger>
        <TooltipContent>{t("discussion.react")}</TooltipContent>
      </Tooltip>
      <PopoverContent className="w-auto p-1.5" align="start">
        <div className="flex gap-0.5">
          {PALETTE.map((e) => (
            <Button key={e} variant="ghost" size="icon" className="text-lg" aria-label={e} onClick={() => { setOpen(false); onPick(e) }}>{e}</Button>
          ))}
        </div>
      </PopoverContent>
    </Popover>
  )
}
