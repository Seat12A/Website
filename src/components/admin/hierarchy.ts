import { useSession } from "@/components/app/session"
import type { AccountOut } from "./types"

/*
 * Who may touch whom (docs/tower/auth.md): hierarchy (strictly below one's highest role, unless owner or
 * hierarchy:bypass; never an owner) and anti-escalation (only permissions one holds, owners excepted).
 * Tower enforces all of it; this only explains why a control is disabled.
 */
export function useHierarchy() {
  const { me, has } = useSession()
  const bypass = !!me?.is_owner || has("hierarchy:bypass")
  const myRank = me?.rank ?? 0
  return {
    me, bypass, myRank,
    holds: (p: string) => !!me?.is_owner || has(p),
    /** A role at this position cannot be managed (equal or above one's own highest role). */
    roleBlocked: (position: number) => !bypass && position >= myRank,
    /** Why this account cannot be changed by the signed-in person, or null. Oneself is handled by callers. */
    accountBlock: (a: AccountOut): "owner" | "rank" | null =>
      a.is_owner ? "owner" : a.id !== me?.id && !bypass && a.rank >= myRank ? "rank" : null,
  }
}
