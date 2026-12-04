/* The sources of a note: one link per row, the site first, then the path. */
import { ExternalLinkIcon } from "lucide-react"
import { Item, ItemActions, ItemContent, ItemDescription, ItemGroup, ItemTitle } from "@/components/ui/item"
import { sourceLabel } from "@/lib/format"

export function Sources({ links }: { links: string[] }) {
  return (
    <ItemGroup className="gap-1.5">
      {links.map((url) => {
        const { host, path } = sourceLabel(url)
        return (
          <Item key={url} size="sm" variant="outline" asChild>
            <a href={url} target="_blank" rel="noopener noreferrer">
              <ItemContent className="gap-0">
                <ItemTitle className="max-w-full truncate">{host}</ItemTitle>
                {path && <ItemDescription className="truncate">{path}</ItemDescription>}
              </ItemContent>
              <ItemActions><ExternalLinkIcon className="text-muted-foreground" /></ItemActions>
            </a>
          </Item>
        )
      })}
    </ItemGroup>
  )
}
