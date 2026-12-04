import * as React from "react"
import { KeyRoundIcon, LockIcon, RefreshCwIcon } from "lucide-react"
import { Alert, AlertAction, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty"
import { Skeleton } from "@/components/ui/skeleton"
import { useSession } from "@/components/app/session"
import { useSecureSession } from "@/components/app/secure-session"
import { useI18n } from "@/i18n/react"
import { signInHref } from "@/lib/tower-browser"
import { useAdminError } from "./use-load"

/* Calm inline notice when permissions the person holds are dormant outside a secure session. */
export function SecureNotice({ permissions, className }: { permissions: string[]; className?: string }) {
  const { t } = useI18n()
  const { needsSecure } = useSession()
  const { ensureSecure } = useSecureSession()
  if (!permissions.some(needsSecure)) return null
  return (
    <Alert className={className}>
      <LockIcon />
      <AlertTitle>{t("admin.secure.title")}</AlertTitle>
      <AlertDescription>{t("admin.secure.description")}</AlertDescription>
      <AlertAction className="static col-start-2 mt-2 justify-self-start">
        <Button size="sm" variant="outline" onClick={() => void ensureSecure()}>
          <KeyRoundIcon data-icon="inline-start" />
          {t("admin.secure.open")}
        </Button>
      </AlertAction>
    </Alert>
  )
}

export function PageSkeleton() {
  return (
    <div className="flex flex-col gap-3" aria-busy="true">
      <Skeleton className="h-9 w-full max-w-sm" />
      {[0, 1, 2, 3, 4, 5].map((i) => <Skeleton key={i} className="h-11 w-full" />)}
    </div>
  )
}

/*
 * Guards a page: skeleton while the session loads, sign-in for visitors, "no access" without the permission.
 * With `needsCritical`, content waits for a secure session (the permission is critical and read-only use is impossible).
 */
export function PageGate({ permission, needsCritical = false, children }: { permission: string; needsCritical?: boolean; children: React.ReactNode }) {
  const { t } = useI18n()
  const { status, has, needsSecure } = useSession()
  if (status === "loading") return <PageSkeleton />
  if (status === "visitor") {
    return (
      <Empty className="border">
        <EmptyHeader>
          <EmptyMedia variant="icon"><LockIcon /></EmptyMedia>
          <EmptyTitle>{t("common.signInRequired")}</EmptyTitle>
          <EmptyDescription>{t("admin.gate.visitor")}</EmptyDescription>
        </EmptyHeader>
        <EmptyContent><Button asChild><a href={signInHref()}>{t("common.signIn")}</a></Button></EmptyContent>
      </Empty>
    )
  }
  if (!has(permission)) {
    return (
      <Empty className="border">
        <EmptyHeader>
          <EmptyMedia variant="icon"><LockIcon /></EmptyMedia>
          <EmptyTitle>{t("admin.gate.noAccess")}</EmptyTitle>
          <EmptyDescription>{t("admin.gate.noAccessHint", { permission: t(`permissions.${permission}.label`) })}</EmptyDescription>
        </EmptyHeader>
      </Empty>
    )
  }
  if (needsCritical && needsSecure(permission)) return <SecureNotice permissions={[permission]} />
  return <>{children}</>
}

export function LoadError({ error, onRetry }: { error: unknown; onRetry: () => void }) {
  const { t } = useI18n()
  const message = useAdminError()
  return (
    <Alert variant="destructive">
      <AlertTitle>{t("admin.loadFailed")}</AlertTitle>
      <AlertDescription>{message(error)}</AlertDescription>
      <AlertAction className="static col-start-2 mt-2 justify-self-start">
        <Button size="sm" variant="outline" onClick={onRetry}><RefreshCwIcon data-icon="inline-start" />{t("common.retry")}</Button>
      </AlertAction>
    </Alert>
  )
}
