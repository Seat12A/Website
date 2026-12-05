/* The discussion of a fact-check (GET /v1/cases/{id}/discussion), read in the browser with the session so that the
   reactions marked "mine" and the text of hidden messages (moderators) are right. */
import * as React from "react"
import { call, qs, TowerError } from "@/lib/tower-browser"

export interface Reaction { emoji: string; count: number; mine: boolean }
export interface DiscussionMessage {
  id: string; parent_id: string | null; body: string | null; lang: string; ai_assisted: boolean
  author_id: string | null; author_name: string | null; mentions: string[]; case_mentions: string[]
  status: string; moderation_reason: string | null; reactions: Reaction[]; created_at: string
}
export interface Thread { case: string; closed: boolean; closed_until: string | null; reason: string | null; messages: DiscussionMessage[] }
export type DiscussionState = ReturnType<typeof useDiscussion>

const cache = new Map<string, Thread>()

export function useDiscussion(caseId: string | null, sessionKey: string) {
  const [thread, setThread] = React.useState<Thread | null>(caseId ? (cache.get(caseId) ?? null) : null)
  const [status, setStatus] = React.useState<"loading" | "ready" | "unavailable">(caseId && cache.has(caseId) ? "ready" : "loading")
  const seq = React.useRef(0)

  const reload = React.useCallback(async () => {
    if (!caseId) return
    const mine = ++seq.current
    try {
      const t = await call<Thread>("GET", `/v1/cases/${encodeURIComponent(caseId)}/discussion${qs({ limit: 200 })}`)
      if (mine !== seq.current) return
      cache.set(caseId, t); setThread(t); setStatus("ready")
    } catch (e) {
      if (mine !== seq.current) return
      /* 404/403: the discussion of an unpublished fact-check is not for everyone */
      if (!(e instanceof TowerError) || !cache.has(caseId)) setStatus("unavailable")
    }
  }, [caseId])

  React.useEffect(() => {
    if (!caseId) { setThread(null); return }
    const hit = cache.get(caseId) ?? null
    setThread(hit); setStatus(hit ? "ready" : "loading")
    reload()
    return () => { seq.current++ }
  }, [caseId, sessionKey, reload])

  const setReactions = React.useCallback((id: string, reactions: Reaction[]) => {
    setThread((t) => {
      if (!t) return t
      const next = { ...t, messages: t.messages.map((m) => (m.id === id ? { ...m, reactions } : m)) }
      if (caseId) cache.set(caseId, next)
      return next
    })
  }, [caseId])

  return { thread, status, reload, setReactions }
}
