/* Shapes of Tower's accounts, roles, audit, usage and errors (docs/tower/api-reference.md). IDs are strings. */
import type { Role } from "@/components/app/session"

export type { Role }
export type PermState = "allow" | "deny" | null

export interface AccountOut {
  id: string; display_name: string | null; status: "active" | "restricted" | "banned"; discord_id: string | null
  is_owner: boolean; rank: number; roles: Role[]; allowed: string[]; denied: string[]
  effective_permissions: string[]; restricted_until: string | null; created_at: string
}
export interface AuditEntry {
  id: string; created_at: string; actor: string; account_id: string | null; channel: string | null; action: string
  outcome: "done" | "denied" | string; target_type: string | null; target_id: string | null; data: Record<string, unknown>
  reason: string | null; request_id: string | null; critical: boolean
}
export interface AuditPage { items: AuditEntry[]; next_before: string | null }
export interface QuotaCatalogItem { quota: string; default_limit: number }
export interface ErrorReport {
  fingerprint: string; code: string; severity: string; title: string; process: string; location: string | null
  exception_type: string | null; last_message: string | null; last_context: Record<string, unknown>; occurrences: number
  first_seen: string; last_seen: string; resolved_at: string | null; resolved_by: string | null; resolution_note: string | null
}
export interface ErrorDetail extends ErrorReport { last_traceback: string | null; hint: string; retryable: boolean }
export interface ErrorCode { code: string; title: string; http_status: number; severity: string; store: boolean; retryable: boolean; hint: string }
export interface LlmUsage {
  day: string; usage_tier: number; period_start: string; period_end: string
  free: { provider: string; free_group: string; used_tokens: number; allowance_tokens: number }[]
  scopes: { scope: string; spent_usd_micros: number; reserved_usd_micros: number; cap_usd_micros: number }[]
}
