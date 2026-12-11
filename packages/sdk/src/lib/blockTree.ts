import type { Block } from '../types/project'

// A page is a list of blocks. A columns block holds two more lists (left and right).
// These helpers work on all of those lists, so callers don't need to know where a block lives.

/** Where a block (new or moved) lands. */
export type DropTarget =
  | { kind: 'block'; targetId: string; position: 'before' | 'after' } // next to a block
  | { kind: 'column'; columnsId: string; column: 0 | 1 } // at the end of a column
  | { kind: 'page' } // at the end of the page

/** Applies `fn` to the page list and to every column list. Returns a new tree. */
function mapLists(blocks: Block[], fn: (list: Block[]) => Block[]): Block[] {
  return fn(blocks).map((b) =>
    b.type === 'columns' ? { ...b, columns: [fn(b.columns[0]), fn(b.columns[1])] } : b,
  )
}

/** Finds a block anywhere: on the page or inside a column. */
export function findBlock(blocks: Block[], id: string): Block | undefined {
  for (const b of blocks) {
    if (b.id === id) return b
    if (b.type === 'columns') {
      const inner = [...b.columns[0], ...b.columns[1]].find((c) => c.id === id)
      if (inner) return inner
    }
  }
  return undefined
}

/** Id of the columns block that contains this block, or null if it is directly on the page. */
export function findParentColumnsId(blocks: Block[], id: string): string | null {
  for (const b of blocks) {
    if (b.type === 'columns' && [...b.columns[0], ...b.columns[1]].some((c) => c.id === id)) {
      return b.id
    }
  }
  return null
}

export function updateBlockIn(blocks: Block[], id: string, patch: Partial<Block>): Block[] {
  return mapLists(blocks, (list) =>
    list.map((b) => (b.id === id ? ({ ...b, ...patch } as Block) : b)),
  )
}

export function removeBlockFrom(blocks: Block[], id: string): Block[] {
  return mapLists(blocks, (list) => list.filter((b) => b.id !== id))
}

/**
 * No columns inside columns: for a columns block, a target inside a column
 * becomes "next to the columns block around it".
 */
export function targetForColumns(blocks: Block[], target: DropTarget): DropTarget {
  if (target.kind === 'column') {
    return { kind: 'block', targetId: target.columnsId, position: 'after' }
  }
  if (target.kind === 'block') {
    const parentId = findParentColumnsId(blocks, target.targetId)
    if (parentId) return { kind: 'block', targetId: parentId, position: target.position }
  }
  return target
}

/** Puts `block` right before or after `targetId`, in the same list as `targetId`. */
function insertNextTo(blocks: Block[], targetId: string, block: Block, position: 'before' | 'after'): Block[] {
  return mapLists(blocks, (list) => {
    const idx = list.findIndex((b) => b.id === targetId)
    if (idx === -1) return list
    const next = [...list]
    next.splice(position === 'before' ? idx : idx + 1, 0, block)
    return next
  })
}

/** Adds `block` at the end of one column (0 = left, 1 = right) of a columns block. */
function insertIntoColumn(blocks: Block[], columnsId: string, column: 0 | 1, block: Block): Block[] {
  return blocks.map((b) => {
    if (b.id !== columnsId || b.type !== 'columns') return b
    const columns: [Block[], Block[]] = [[...b.columns[0]], [...b.columns[1]]]
    columns[column].push(block)
    return { ...b, columns }
  })
}

/** Puts `block` at `target`. If the target doesn't exist, the block goes at the end of the page. */
export function placeBlock(blocks: Block[], block: Block, target: DropTarget): Block[] {
  const t = block.type === 'columns' ? targetForColumns(blocks, target) : target
  let next: Block[]
  if (t.kind === 'block') next = insertNextTo(blocks, t.targetId, block, t.position)
  else if (t.kind === 'column') next = insertIntoColumn(blocks, t.columnsId, t.column, block)
  else next = [...blocks, block]
  return findBlock(next, block.id) ? next : [...blocks, block]
}

/** Moves an existing block to `target`. Returns the same array when nothing can move. */
export function moveBlockInTree(blocks: Block[], id: string, target: DropTarget): Block[] {
  const block = findBlock(blocks, id)
  if (!block) return blocks
  if (target.kind === 'block' && target.targetId === id) return blocks
  const without = removeBlockFrom(blocks, id)
  // The target must still exist once the block is taken out (it can't be inside the block itself)
  if (target.kind === 'block' && !findBlock(without, target.targetId)) return blocks
  if (target.kind === 'column' && !findBlock(without, target.columnsId)) return blocks
  return placeBlock(without, block, target)
}
