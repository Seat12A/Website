/* Shapes of the Tower answers used by the fact-check workspace (docs/tower/api-reference.md: CaseSummaryOut, CaseDetailsOut). */

export interface CaseSummary {
  short_id: string
  public_id: string
  kind: string
  title: string | null
  platform: string | null
  x_post_id: string | null
  external_id: string | null
  url: string | null
  published_url: string | null
  published_at: string | null
  created_at: string
  updated_at: string
  claim_type: string | null
  claim_lang: string | null
  jurisdictions: string[]
  veracity: string | null
  context_need: string | null
  verdict_state: string | null
  /* team only */
  status: string | null
  priority: number | null
  assigned_to: string | null
}

export interface CaseDetails extends CaseSummary {
  under_investigation?: boolean
  content: { platform: string; external_id: string; url: string | null; lang: string | null } | null
  claim: {
    text: string | null; lang: string | null; text_fr: string | null; claim_type: string | null; subject: string | null
    place: string | null; period_start: string | null; period_end: string | null; jurisdictions: string[]
  } | null
  verdict: {
    id: string; veracity: string | null; context_need: string | null; context_types: string[]; validated_at: string | null
    expires_at: string | null; state: string | null
  } | null
  note: { lang: string; text: string; fact_sheet: string | null; machine_translated: boolean; links: string[] } | null
  posts_count: number
  timeline: { status: string; at: string; from_status?: string | null; actor?: string | null; reason?: string | null }[]
  internal?: {
    discord_thread_id: string | null; draft_id: string | null; verdict_status: string | null; confidence: number | null
    level: string | null; version: number; opened_by: string
  } | null
}

export interface ListData {
  items: CaseSummary[]
  total: number
  pages: number
  page: number
  failed: boolean
}

/* What the server rendered for the case of the address: nothing asked, found, unknown (404) or Tower down. */
export interface DetailSeed {
  state: "none" | "ok" | "missing" | "failed"
  data: CaseDetails | null
}

/* The verdict of the instruction circuit (GET /v1/cases/{id}/verdict), for the corrections of a case. */
export interface CaseVerdictInfo {
  under_investigation?: boolean
  published: { correction_kind?: string | null; correction_reason?: string | null; published_at?: string | null; version?: number } | null
}
