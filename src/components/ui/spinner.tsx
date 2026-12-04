import { cn } from "@/lib/utils"
import { SpinnerIcon as Loader2Icon } from "@/components/icons"

function Spinner({ className, ...props }: React.ComponentProps<"svg">) {
  return (
    <Loader2Icon data-slot="spinner" role="status" aria-label="Chargement" className={cn("size-4 animate-spin", className)} {...props} />
  )
}

export { Spinner }
