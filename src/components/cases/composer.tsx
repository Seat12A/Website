/*
 * The message box: Markdown text, a "prepared with an AI" toggle, a round send button, ⌘/Ctrl+Enter to send. The
 * message is in the interface language (no language menu); the remaining characters show only near the limit. Typing @ suggests the
 * people of the discussion, # suggests fact-checks (GET /v1/cases/search); the choice inserts Tower's syntax
 * (`<@id>`, `<#short_id>`).
 */
import * as React from "react"
import { ArrowUpIcon, BotIcon } from "lucide-react"
import { Command, CommandGroup, CommandItem, CommandList } from "@/components/ui/command"
import { Field, FieldError, FieldGroup, FieldLabel } from "@/components/ui/field"
import { InputGroup, InputGroupAddon, InputGroupButton, InputGroupText, InputGroupTextarea } from "@/components/ui/input-group"
import { Kbd } from "@/components/ui/kbd"
import { Popover, PopoverAnchor, PopoverContent } from "@/components/ui/popover"
import { Spinner } from "@/components/ui/spinner"
import { Toggle } from "@/components/ui/toggle"
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip"
import { useI18n } from "@/i18n/react"
import { call, qs } from "@/lib/tower-browser"
import { errorMessage } from "@/lib/errors"

const MAX_BODY = 4000

interface Suggestion { insert: string; label: string; hint?: string }

/* The token being typed just before the caret: `@name` (a person) or `#words` (a fact-check). */
function tokenAt(text: string, caret: number): { kind: "@" | "#"; query: string; start: number } | null {
  const m = /(^|\s)([@#])([^\s@#<>]{0,40})$/.exec(text.slice(0, caret))
  return m ? { kind: m[2] as "@" | "#", query: m[3], start: caret - m[3].length - 1 } : null
}

export function Composer({ caseId, parentId, names, autoFocus, onDone, onCancel, cancelLabel }: {
  caseId: string; parentId?: string; names: Map<string, string>; autoFocus?: boolean
  onDone: () => void | Promise<void>; onCancel?: () => void; cancelLabel?: string
}) {
  const { t, f, locale } = useI18n()
  const [body, setBody] = React.useState("")
  const [ai, setAi] = React.useState(false)
  const [busy, setBusy] = React.useState(false)
  const [problem, setProblem] = React.useState<string | null>(null)
  const [suggest, setSuggest] = React.useState<{ start: number; items: Suggestion[] } | null>(null)
  const [active, setActive] = React.useState(0)
  const area = React.useRef<HTMLTextAreaElement>(null)
  const seq = React.useRef(0)
  const id = parentId ? `reply-${parentId}` : "new-message"

  async function lookup(text: string, caret: number) {
    const mine = ++seq.current
    const token = tokenAt(text, caret)
    if (!token) { setSuggest(null); return }
    const q = token.query.toLowerCase()
    if (token.kind === "@") {
      const items = [...names].filter(([, name]) => name.toLowerCase().includes(q)).slice(0, 6)
        .map(([key, name]) => ({ insert: `<@${key}> `, label: `@${name}` }))
      setSuggest(items.length ? { start: token.start, items } : null); setActive(0)
      return
    }
    if (q.length < 2) { setSuggest(null); return }
    try {
      const found = await call<{ items: { short_id: string; title: string | null }[] }>("GET", `/v1/cases/search${qs({ q: token.query, per_page: 5 })}`)
      if (mine !== seq.current) return                       // a newer keystroke won
      const items = found.items.map((c) => ({ insert: `<#${c.short_id}> `, label: `#${c.short_id}`, hint: c.title ?? undefined }))
      setSuggest(items.length ? { start: token.start, items } : null); setActive(0)
    } catch { if (mine === seq.current) setSuggest(null) }
  }

  function pick(s: Suggestion) {
    const el = area.current
    if (!el || !suggest) return
    const next = body.slice(0, suggest.start) + s.insert + body.slice(el.selectionStart)
    const at = suggest.start + s.insert.length
    setBody(next); setSuggest(null)
    requestAnimationFrame(() => { el.focus(); el.setSelectionRange(at, at) })
  }

  async function send() {
    if (busy || !body.trim()) return
    setBusy(true); setProblem(null)
    try {
      await call("POST", `/v1/cases/${encodeURIComponent(caseId)}/discussion/messages`, { body: body.trim(), lang: locale, ai_assisted: ai, ...(parentId ? { parent_id: parentId } : {}) })
      setBody(""); setAi(false)
      await onDone()
    } catch (e) {
      setProblem(errorMessage(e, t, locale, f))
    } finally {
      setBusy(false)
    }
  }

  function onKeyDown(e: React.KeyboardEvent<HTMLTextAreaElement>) {
    if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) { e.preventDefault(); send(); return }
    if (!suggest) return
    const n = suggest.items.length
    if (e.key === "ArrowDown" || e.key === "ArrowUp") { e.preventDefault(); setActive((a) => (a + (e.key === "ArrowDown" ? 1 : n - 1)) % n) }
    else if (e.key === "Enter" || e.key === "Tab") { e.preventDefault(); pick(suggest.items[active]) }
    else if (e.key === "Escape") { e.stopPropagation(); setSuggest(null) }
  }

  return (
    <form onSubmit={(e) => { e.preventDefault(); send() }}>
      <FieldGroup className="gap-2">
        <Field data-invalid={problem ? true : undefined}>
          <FieldLabel htmlFor={`${id}-body`} className="sr-only">{parentId ? t("discussion.replyLabel") : t("discussion.messageLabel")}</FieldLabel>
          <Popover open={!!suggest}>
            <PopoverAnchor asChild>
              <InputGroup>
                <InputGroupTextarea
                  id={`${id}-body`} ref={area} value={body} rows={2} maxLength={MAX_BODY} autoFocus={autoFocus}
                  placeholder={parentId ? t("discussion.replyPlaceholder") : t("discussion.messagePlaceholder")}
                  aria-invalid={problem ? true : undefined} aria-autocomplete="list" aria-expanded={!!suggest}
                  className="min-h-12 text-sm"
                  onChange={(e) => { setBody(e.target.value); lookup(e.target.value, e.target.selectionStart) }}
                  onKeyDown={onKeyDown} onBlur={() => setTimeout(() => setSuggest(null), 150)}
                />
                <InputGroupAddon align="block-end" className="gap-2">
                  <Tooltip>
                    <TooltipTrigger asChild>
                      <Toggle size="sm" pressed={ai} onPressedChange={setAi} aria-label={t("discussion.aiAssisted")}><BotIcon /></Toggle>
                    </TooltipTrigger>
                    <TooltipContent>{ai ? t("discussion.aiAssistedOn") : t("discussion.aiAssisted")}</TooltipContent>
                  </Tooltip>
                  {body.length > MAX_BODY - 500 && <InputGroupText className="text-xs tabular-nums">{f.number(MAX_BODY - body.length)}</InputGroupText>}
                  <div className="ml-auto flex items-center gap-1">
                    {onCancel && <InputGroupButton variant="ghost" size="sm" onClick={onCancel}>{cancelLabel ?? t("common.cancel")}</InputGroupButton>}
                    <Tooltip>
                      <TooltipTrigger asChild>
                        <InputGroupButton type="submit" variant="default" size="icon-sm" disabled={busy || !body.trim()} aria-label={parentId ? t("discussion.reply") : t("discussion.send")} aria-keyshortcuts="Control+Enter Meta+Enter">
                          {busy ? <Spinner /> : <ArrowUpIcon />}
                        </InputGroupButton>
                      </TooltipTrigger>
                      <TooltipContent>{parentId ? t("discussion.reply") : t("discussion.send")} <Kbd>⌘↵</Kbd></TooltipContent>
                    </Tooltip>
                  </div>
                </InputGroupAddon>
              </InputGroup>
            </PopoverAnchor>
            <PopoverContent align="start" className="w-(--radix-popover-trigger-width) min-w-64 p-0" onOpenAutoFocus={(e) => e.preventDefault()} onCloseAutoFocus={(e) => e.preventDefault()}>
              <Command shouldFilter={false} value={suggest?.items[active]?.insert}>
                <CommandList>
                  <CommandGroup>
                    {suggest?.items.map((s) => (
                      <CommandItem key={s.insert} value={s.insert} onMouseDown={(e) => e.preventDefault()} onSelect={() => pick(s)}>
                        <span className="font-medium">{s.label}</span>
                        {s.hint && <span className="truncate text-muted-foreground">{s.hint}</span>}
                      </CommandItem>
                    ))}
                  </CommandGroup>
                </CommandList>
              </Command>
            </PopoverContent>
          </Popover>
          {problem && <FieldError>{problem}</FieldError>}
        </Field>
      </FieldGroup>
    </form>
  )
}
