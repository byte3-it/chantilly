import { create } from 'zustand'
import type { Block, BlockType, Project, ProjectSettings } from '../types/project'
import { DEFAULT_PROJECT_SETTINGS } from '../types/project'
import { createDefaultBlock } from '../lib/blockDefaults'
import { generateId } from '../lib/generateId'
import { exportProject } from '../export/exportProject'
import { moveBlockInTree, placeBlock, removeBlockFrom, updateBlockIn } from '../lib/blockTree'
import type { DropTarget } from '../lib/blockTree'

const MAX_HISTORY = 20

const defaultProject: Project = {
  id: generateId(),
  name: 'Untitled Project',
  mode: 'web',
  meta: {
    title: 'My Landing Page',
    description: '',
    lang: 'en',
  },
  blocks: [],
}

interface BuilderState {
  project: Project
  selectedBlockId: string | null
  history: Project[]
  selectBlock: (id: string | null) => void
  addBlock: (type: BlockType, afterId?: string) => void
  addBlockDirect: (block: Block, afterId?: string) => void
  /** Adds a block at a drop target: next to a block, at the end of a column or of the page. */
  addBlockAt: (block: Block, target: DropTarget) => void
  removeBlock: (id: string) => void
  /** Moves a top-level block to an index of the page. */
  moveBlock: (id: string, toIndex: number) => void
  /** Moves a block (also inside or between columns) to a drop target. */
  moveBlockTo: (id: string, target: DropTarget) => void
  updateBlock: (id: string, patch: Partial<Block>) => void
  updateProject: (patch: Partial<Omit<Project, 'blocks'>>) => void
  updateSettings: (patch: Partial<ProjectSettings>) => void
  undo: () => void
  loadProject: (project: Project) => void
  exportHtml: () => string
}

function pushHistory(history: Project[], project: Project): Project[] {
  const next = [...history, project]
  if (next.length > MAX_HISTORY) next.shift()
  return next
}

export const useBuilderStore = create<BuilderState>((set, get) => ({
  project: defaultProject,
  selectedBlockId: null,
  history: [],

  selectBlock: (id) => set({ selectedBlockId: id }),

  addBlock: (type, afterId) => {
    get().addBlockDirect(createDefaultBlock(type), afterId)
  },

  addBlockDirect: (block, afterId) => {
    get().addBlockAt(
      block,
      afterId ? { kind: 'block', targetId: afterId, position: 'after' } : { kind: 'page' },
    )
  },

  addBlockAt: (block, target) => {
    const { project, history } = get()
    set({
      history: pushHistory(history, project),
      project: { ...project, blocks: placeBlock(project.blocks, block, target) },
      selectedBlockId: block.id,
    })
  },

  removeBlock: (id) => {
    const { project, history, selectedBlockId } = get()
    set({
      history: pushHistory(history, project),
      project: { ...project, blocks: removeBlockFrom(project.blocks, id) },
      selectedBlockId: selectedBlockId === id ? null : selectedBlockId,
    })
  },

  moveBlock: (id, toIndex) => {
    const { project, history } = get()
    const blocks = [...project.blocks]
    const fromIndex = blocks.findIndex((b) => b.id === id)
    if (fromIndex === -1) return
    const [block] = blocks.splice(fromIndex, 1)
    blocks.splice(toIndex, 0, block)
    set({
      history: pushHistory(history, project),
      project: { ...project, blocks },
    })
  },

  moveBlockTo: (id, target) => {
    const { project, history } = get()
    const blocks = moveBlockInTree(project.blocks, id, target)
    if (blocks === project.blocks) return // nothing moved: no undo step
    // One history entry, so a single Undo puts the block back
    set({
      history: pushHistory(history, project),
      project: { ...project, blocks },
    })
  },

  updateBlock: (id, patch) => {
    const { project, history } = get()
    set({
      history: pushHistory(history, project),
      project: { ...project, blocks: updateBlockIn(project.blocks, id, patch) },
    })
  },

  updateProject: (patch) => {
    const { project, history } = get()
    set({
      history: pushHistory(history, project),
      project: { ...project, ...patch },
    })
  },

  updateSettings: (patch) => {
    const { project, history } = get()
    const current: ProjectSettings = { ...DEFAULT_PROJECT_SETTINGS, ...project.settings }
    set({
      history: pushHistory(history, project),
      project: { ...project, settings: { ...current, ...patch } },
    })
  },

  undo: () => {
    const { history } = get()
    if (history.length === 0) return
    const prev = history[history.length - 1]
    set({
      history: history.slice(0, -1),
      project: prev,
    })
  },

  loadProject: (project) => {
    set({ project, history: [], selectedBlockId: null })
  },

  exportHtml: () => {
    return exportProject(get().project)
  },
}))
