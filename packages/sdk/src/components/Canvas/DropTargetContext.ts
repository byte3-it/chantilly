import { createContext } from 'react'
import type { DropTarget } from '../../lib/blockTree'

// Where the block being dragged will land, so the canvas can draw the blue line.
// null when nothing is being dragged.
export const DropTargetContext = createContext<DropTarget | null>(null)
