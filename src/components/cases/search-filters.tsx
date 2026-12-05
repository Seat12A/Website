/*
 * The search field of the fact-check list, with its filters typed inside it, as in Discord: "verdict:faux",
 * "type:statistique", "statut:publié". A known "key:value" becomes a pill in the field (on Space, Enter or a click on a
 * suggestion); Backspace in an empty field removes the last pill. While the field is empty, or a key is being typed,
 * a list under the field suggests the keys, then their values. The rest of the text is the search itself.
 * Keys are accepted in French and English; values by their label (accents optional) or by their API name.
 */
import * as React from "react"
import { Command as CommandPrimitive } from "cmdk"
import { SearchIcon, XIcon } from "lucide-react"
import { Badge } from "@/components/ui/badge"
import { CommandEmpty, CommandGroup, CommandItem, CommandList } from "@/components/ui/command"
import { InputGroup, InputGroupAddon, InputGroupButton } from "@/components/ui/input-group"
import { Kbd } from "@/components/ui/kbd"
import { Popover, PopoverAnchor, PopoverContent } from "@/components/ui/popover"
import { VerdictDot } from "@/components/cases/verdict-badge"
import { useI18n } from "@/i18n/react"
import { valueLabel, xPostId } from "@/lib/format"
import { cn } from "@/lib/utils"
import { CLAIM_TYPES, CONTEXT_NEEDS, defaultSort, SORTS, STATUS_TABS, VERACITIES, type Filters } from "./filters"

type Key = "verdict" | "type" | "context" | "status" | "sort"
const KEYS: Key[] = ["verdict", "type", "context", "status", "sort"]
/* every spelling a key is recognised by, whatever the interface language */
const ALIASES: Record<string, Key> = {
  verdict: "verdict", veracity: "verdict", type: "type", contexte: "context", context: "context",
  statut: "status", status: "status", tri: "sort", sort: "sort",
}
const norm = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().trim().replace(/\s+/g, "-")
const keyOf = (word: string): Key | null => {
  const i = word.indexOf(":")
  return i > 0 ? ALIASES[norm(word.slice(0, i))] ?? null : null
}
/** The search text without the filters being typed ("verdict:fa chômage" → "chômage"). */
const plainText = (text: string) => text.split(/\s+/).filter((w) => w && !keyOf(w)).join(" ")

interface Token { key: Key; value: string }
/* a value no suggestion has: nothing highlighted (cmdk would otherwise highlight the first one) */
const NONE = "none"
interface Props {
  filters: Filters
  onFilters: (next: Partial<Filters>) => void
  staff: boolean
  inputRef: React.RefObject<HTMLInputElement | null>
}

export function SearchWithFilters({ filters, onFilters, staff, inputRef }: Props) {
  const { t, locale } = useI18n()
  const [text, setText] = React.useState(filters.q)
  const [focused, setFocused] = React.useState(false)
  const [dismissed, setDismissed] = React.useState(false)
  const [selected, setSelected] = React.useState("")
  const timer = React.useRef<ReturnType<typeof setTimeout>>(undefined)
  /* the address changed (back button, "clear filters"): follow it */
  React.useEffect(() => { setText((cur) => (plainText(cur) === filters.q ? cur : filters.q)) }, [filters.q])
  React.useEffect(() => () => clearTimeout(timer.current), [])

  const keys = KEYS.filter((k) => k !== "status" || staff)
  const keyName = (k: Key) => t(`cases.search.keys.${k}`)
  const values = (k: Key): { value: string; label: string }[] => {
    const list: readonly string[] = k === "verdict" ? VERACITIES : k === "type" ? CLAIM_TYPES : k === "context" ? CONTEXT_NEEDS
      : k === "status" ? STATUS_TABS : SORTS.filter((s) => s !== "relevance" || !!filters.q)
    return list.map((v) => ({ value: v, label: label({ key: k, value: v }) }))
  }
  function label({ key, value }: Token) {
    if (key === "verdict") return valueLabel(t, locale, "veracity", value)
    if (key === "type") return valueLabel(t, locale, "claimTypes", value)
    if (key === "context") return valueLabel(t, locale, "contextNeed", value)
    if (key === "status") return value === "all" ? t("cases.list.statusAll") : valueLabel(t, locale, "caseStatus", value)
    return t(`cases.list.sorts.${value}`)
  }

  /* the pills: what the filters hold (the team's default status included, so that it can be seen and removed) */
  const tokens: Token[] = [
    ...(staff && filters.status !== "all" ? [{ key: "status" as const, value: filters.status }] : []),
    ...filters.veracity.map((value) => ({ key: "verdict" as const, value })),
    ...(filters.contextNeed ? [{ key: "context" as const, value: filters.contextNeed }] : []),
    ...filters.claimType.map((value) => ({ key: "type" as const, value })),
    ...(filters.sort !== defaultSort(filters.q) ? [{ key: "sort" as const, value: filters.sort }] : []),
  ]
  const patch = (tk: Token, add: boolean): Partial<Filters> => {
    if (tk.key === "verdict") return { veracity: add ? [...new Set([...filters.veracity, tk.value])] : filters.veracity.filter((x) => x !== tk.value) }
    if (tk.key === "type") return { claimType: add ? [...new Set([...filters.claimType, tk.value])] : filters.claimType.filter((x) => x !== tk.value) }
    if (tk.key === "context") return { contextNeed: add ? tk.value : "" }
    if (tk.key === "status") return { status: add ? tk.value : "all" }
    return { sort: add ? (tk.value as Filters["sort"]) : defaultSort(filters.q) }
  }
  /** A typed "key:value" that names exactly one value, or null. */
  const exact = (word: string): Token | null => {
    const key = keyOf(word)
    if (!key || !keys.includes(key)) return null
    const v = norm(word.slice(word.indexOf(":") + 1))
    if (!v) return null
    const all = values(key)
    const same = all.filter((o) => norm(o.label) === v || o.value === v)
    /* else a unique label starting with it or holding it as a word: "contexte:utile", "statut:instruction" */
    const near = same.length ? same : all.filter((o) => norm(o.label).startsWith(v) || norm(o.label).split("-").includes(v))
    return near.length === 1 ? { key, value: near[0].value } : null
  }

  /* what the field is in the middle of: the last word, a key with part of a value, or the start of a key */
  const last = text.slice(text.lastIndexOf(" ") + 1)
  const typingKey = keyOf(last)
  const partial = typingKey ? norm(last.slice(last.indexOf(":") + 1)) : ""
  const keyItems = typingKey ? [] : keys.filter((k) => !last || norm(keyName(k)).startsWith(norm(last)) || Object.entries(ALIASES).some(([a, x]) => x === k && a.startsWith(norm(last))))
  const valueItems = typingKey && keys.includes(typingKey)
    ? values(typingKey).filter((o) => !tokens.some((tk) => tk.key === typingKey && tk.value === o.value))
      .filter((o) => !partial || norm(o.label).includes(partial) || o.value.startsWith(partial))
    : []
  const open = focused && !dismissed && (!!typingKey || keyItems.length > 0)
  const ids = typingKey ? valueItems.map((o) => `v:${o.value}`) : keyItems.map((k) => `k:${k}`)
  /* while a value is typed, the first match is ready for Enter; for keys, nothing until an arrow is pressed */
  const current = ids.includes(selected) ? selected : typingKey ? ids[0] ?? "" : ""

  const commit = (v: string) => { clearTimeout(timer.current); onFilters({ q: plainText(v).trim().replace(/\s+/g, " ") }) }
  const change = (v: string) => {
    setText(v); setDismissed(false); setSelected("")
    clearTimeout(timer.current)
    timer.current = setTimeout(() => onFilters({ q: plainText(v).trim().replace(/\s+/g, " ") }), 250)
  }
  /** Replaces the last word with `next` (a key to complete, or nothing once it became a pill). */
  const replaceLast = (next: string) => text.slice(0, text.length - last.length) + next
  const addToken = (tk: Token) => {
    const rest = replaceLast("").replace(/\s+$/, "")
    const v = rest ? `${rest} ` : ""
    setText(v); setSelected("")
    clearTimeout(timer.current)
    onFilters({ ...patch(tk, true), q: plainText(v).trim().replace(/\s+/g, " ") })
    inputRef.current?.focus()
  }
  const chooseKey = (k: Key) => { setText(replaceLast(`${keyName(k)}:`)); setSelected(""); inputRef.current?.focus() }
  const clearAll = () => {
    setText(""); clearTimeout(timer.current)
    onFilters({ q: "", veracity: [], claimType: [], contextNeed: "", ...(staff ? { status: "published" } : {}), sort: "newest" })
    inputRef.current?.focus()
  }

  const onKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Escape") {
      if (open) { e.preventDefault(); setDismissed(true) } else if (text) { e.preventDefault(); setText(""); commit("") }
    } else if (e.key === " " && typingKey) {
      const tk = exact(last)
      if (tk) { e.preventDefault(); addToken(tk) }
    } else if (e.key === "Backspace" && !text && tokens.length && e.currentTarget.selectionStart === 0) {
      e.preventDefault(); onFilters(patch(tokens[tokens.length - 1], false))
    } else if (e.key === "Enter") {
      if (open && current) return  /* cmdk picks the highlighted suggestion */
      e.preventDefault(); e.stopPropagation()  /* a search, not a suggestion: cmdk must not pick one */
      /* a pasted link to an X post is not a search: it asks for the verdicts on that post */
      const id = xPostId(text)
      if (id) { location.assign(`/post/x/${id}`); return }
      /* complete "key:value" words typed anywhere become pills; the rest is the search */
      const words = text.split(/\s+/).filter(Boolean)
      const found = words.map(exact)
      const rest = words.filter((_, i) => !found[i]).join(" ")
      const next = found.filter((x): x is Token => !!x).reduce<Partial<Filters>>((acc, tk) => ({ ...acc, ...patchOn(acc, tk) }), {})
      setText(rest); clearTimeout(timer.current)
      onFilters({ ...next, q: plainText(rest).trim().replace(/\s+/g, " ") })
    }
  }
  /* several pills at once: each one patches on top of the previous ones */
  const patchOn = (acc: Partial<Filters>, tk: Token): Partial<Filters> => {
    const f = { ...filters, ...acc }
    if (tk.key === "verdict") return { veracity: [...new Set([...f.veracity, tk.value])] }
    if (tk.key === "type") return { claimType: [...new Set([...f.claimType, tk.value])] }
    return patch(tk, true)
  }

  const empty = !text && tokens.length === 0
  return (
    <Popover open={open}>
      <CommandPrimitive shouldFilter={false} loop value={current || NONE} onValueChange={(v) => setSelected(v === NONE ? "" : v)} label={t("cases.list.searchLabel")} className="min-w-0 flex-1">
        <PopoverAnchor asChild>
          <InputGroup role="search" className="h-auto min-h-9 flex-wrap gap-y-1 py-1">
            <InputGroupAddon className="py-0"><SearchIcon /></InputGroupAddon>
            {tokens.map((tk) => (
              <Badge key={`${tk.key}-${tk.value}`} variant="secondary" className="h-6 gap-1 pr-1 pl-2 font-normal">
                <span className="text-muted-foreground">{keyName(tk.key)}:</span>
                {tk.key === "verdict" && <VerdictDot veracity={tk.value} />}
                {label(tk)}
                <button type="button" aria-label={t("cases.list.removeFilter", { label: `${keyName(tk.key)} ${label(tk)}` })} onClick={() => onFilters(patch(tk, false))}
                  className="flex size-4 items-center justify-center rounded-full outline-none hover:bg-foreground/10 focus-visible:ring-2 focus-visible:ring-ring">
                  <XIcon />
                </button>
              </Badge>
            ))}
            <CommandPrimitive.Input
              ref={inputRef} data-slot="input-group-control" value={text} onValueChange={change} onKeyDown={onKeyDown}
              onFocus={() => setFocused(true)} onBlur={() => { setFocused(false); setDismissed(false) }}
              maxLength={2000} autoComplete="off" spellCheck={false} aria-keyshortcuts="/"
              placeholder={tokens.length ? "" : t("cases.search.placeholder")} aria-label={t("cases.list.searchLabel")}
              className="h-7 min-w-16 flex-1 bg-transparent px-1.5 text-sm outline-hidden placeholder:text-muted-foreground"
            />
            {!empty ? (
              <InputGroupAddon align="inline-end" className="py-0">
                <InputGroupButton size="icon-xs" aria-label={t("cases.search.clear")} onClick={clearAll}><XIcon /></InputGroupButton>
              </InputGroupAddon>
            ) : !focused ? (
              <InputGroupAddon align="inline-end" className="py-0"><Kbd>/</Kbd></InputGroupAddon>
            ) : null}
          </InputGroup>
        </PopoverAnchor>
        <PopoverContent align="start" className="w-(--radix-popover-trigger-width) min-w-64 gap-0 p-1"
          onOpenAutoFocus={(e) => e.preventDefault()} onCloseAutoFocus={(e) => e.preventDefault()}
          onMouseDown={(e) => e.preventDefault()} onEscapeKeyDown={() => setDismissed(true)}>
          {/* nothing chosen yet (Enter searches): cmdk's own default highlight is hidden so it does not mislead */}
          <CommandList className={cn(!current && "[&_[data-selected=true]]:bg-transparent")}>
            {typingKey ? (
              <>
                <CommandEmpty>{t("cases.search.noValue")}</CommandEmpty>
                <CommandGroup heading={keyName(typingKey)}>
                  {valueItems.map((o) => (
                    <CommandItem key={o.value} value={`v:${o.value}`} onSelect={() => addToken({ key: typingKey, value: o.value })}>
                      {typingKey === "verdict" && <VerdictDot veracity={o.value} />}
                      {o.label}
                    </CommandItem>
                  ))}
                </CommandGroup>
              </>
            ) : (
              <CommandGroup heading={t("cases.search.filterBy")}>
                {keyItems.map((k) => (
                  <CommandItem key={k} value={`k:${k}`} onSelect={() => chooseKey(k)}>
                    <span className="font-medium">{keyName(k)}:</span>
                    <span className="truncate text-muted-foreground">{t(`cases.search.help.${k}`)}</span>
                  </CommandItem>
                ))}
              </CommandGroup>
            )}
          </CommandList>
        </PopoverContent>
      </CommandPrimitive>
    </Popover>
  )
}
