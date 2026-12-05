/* What the panes of the workspace ask of it: open another fact-check without leaving the page (mentions, links). */
import * as React from "react"

export interface Workspace { openCase: (id: string) => void }
const Ctx = React.createContext<Workspace>({ openCase: (id) => { location.href = `/fact-checks/${id}` } })
export const WorkspaceProvider = Ctx.Provider
export const useWorkspace = () => React.useContext(Ctx)
