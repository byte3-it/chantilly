import React, { useContext } from 'react'
import { useDroppable } from '@dnd-kit/core'
import type { Block, ColumnsBlock as ColumnsBlockType } from '../../../types/project'
import { useBuilderStore } from '../../../store/builderStore'
import { PreviewModeContext } from '../../PreviewModeContext'
import { CanvasBlock } from '../CanvasBlock'
import { DropTargetContext } from '../DropTargetContext'

interface Props {
  block: ColumnsBlockType
  isSelected: boolean
  onClick: () => void
}

export function ColumnsBlock({ block, isSelected, onClick }: Props) {
  const previewMode = useContext(PreviewModeContext)
  // On the mobile preview the two columns are shown one under the other
  const stacked = block.layout === 1 || previewMode === 'mobile'
  const visibleColumns: (0 | 1)[] = block.layout === 1 ? [0] : [0, 1]

  return (
    <div
      onClick={onClick}
      className={`cursor-pointer rounded p-2 -mx-2 ${
        isSelected ? 'ring-2 ring-blue-500' : 'hover:ring-1 hover:ring-gray-300'
      }`}
    >
      <div className={stacked ? 'flex flex-col gap-4' : 'grid grid-cols-2 gap-4'}>
        {visibleColumns.map((column) => (
          <Column key={column} columnsId={block.id} column={column} blocks={block.columns[column]} />
        ))}
      </div>
    </div>
  )
}

function Column({ columnsId, column, blocks }: { columnsId: string; column: 0 | 1; blocks: Block[] }) {
  const { selectedBlockId } = useBuilderStore()
  // The whole column is a drop area. Over an empty column the block goes into it;
  // over a column with blocks, the builder picks the closest block and draws the blue line there.
  const { setNodeRef } = useDroppable({
    id: `column-${columnsId}-${column}`,
    data: { source: 'column', columnsId, column },
  })
  // Highlight the (empty) column the dragged block will go into
  const dropTarget = useContext(DropTargetContext)
  const isOver =
    dropTarget?.kind === 'column' && dropTarget.columnsId === columnsId && dropTarget.column === column

  return (
    <div
      ref={setNodeRef}
      className={`min-h-[96px] rounded border border-dashed px-7 py-3 flex flex-col gap-4 transition-colors ${
        isOver ? 'border-blue-400 bg-blue-50/40' : 'border-gray-300'
      }`}
    >
      {blocks.length === 0 ? (
        <p className="m-auto text-xs text-gray-400 pointer-events-none">Drag blocks here</p>
      ) : (
        blocks.map((b) => (
          <CanvasBlock key={b.id} block={b} isSelected={selectedBlockId === b.id} />
        ))
      )}
    </div>
  )
}
