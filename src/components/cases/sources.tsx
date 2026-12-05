/* The sources of a note: a plain list, one link per row with hairline separators, the site first, then the path. */
import * as React from "react"
import { ExternalLinkIcon } from "lucide-react"
import { Item, ItemActions, ItemContent, ItemDescription, ItemGroup, ItemSeparator, ItemTitle } from "@/components/ui/item"
import { sourceLabel } from "@/lib/format"

export function Sources({ links }: { links: string[] }) {
  return (
    <ItemGroup className="gap-0">
      {links.map((url, i) => {
        const { host, path } = sourceLabel(url)
        return (
          <React.Fragment key={url}>
            {i > 0 && <ItemSeparator className="my-0" />}
            <Item asChild className="rounded-none px-0 py-3">
              <a href={url} target="_blank" rel="noopener noreferrer">
                <ItemContent className="min-w-0 gap-0">
                  <ItemTitle className="max-w-full truncate">{host}</ItemTitle>
                  {path && <ItemDescription className="truncate">{path}</ItemDescription>}
                </ItemContent>
                <ItemActions><ExternalLinkIcon className="text-muted-foreground" /></ItemActions>
              </a>
            </Item>
          </React.Fragment>
        )
      })}
    </ItemGroup>
  )
}
