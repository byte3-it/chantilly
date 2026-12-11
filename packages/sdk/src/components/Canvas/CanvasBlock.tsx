import React, { useContext, useState } from 'react'
import { useDraggable, useDroppable } from '@dnd-kit/core'
import { GripVertical, Trash2 } from 'lucide-react'
import type { Block } from '../../types/project'
import { useBuilderStore } from '../../store/builderStore'
import { DropTargetContext } from './DropTargetContext'
import { HeadingBlock } from './blocks/HeadingBlock'
import { TextBlock } from './blocks/TextBlock'
import { ImageBlock } from './blocks/ImageBlock'
import { ButtonBlock } from './blocks/ButtonBlock'
import { DividerBlock } from './blocks/DividerBlock'
import { SpacerBlock } from './blocks/SpacerBlock'
import { CustomBlock } from './blocks/CustomBlock'
import { CountdownBlock } from './blocks/CountdownBlock'
import { TableBlock } from './blocks/TableBlock'
import { ColumnsBlock } from './blocks/ColumnsBlock'

interface Props {
  block: Block
  isSelected: boolean
}

function BlockRenderer({ block, isSelected, onClick }: { block: Block; isSelected: boolean; onClick: () => void }) {
  switch (block.type) {
    case 'heading': return <HeadingBlock block={block} isSelected={isSelected} onClick={onClick} />
    case 'text': return <TextBlock block={block} isSelected={isSelected} onClick={onClick} />
    case 'image': return <ImageBlock block={block} isSelected={isSelected} onClick={onClick} />
    case 'button': return <ButtonBlock block={block} isSelected={isSelected} onClick={onClick} />
    case 'divider': return <DividerBlock block={block} isSelected={isSelected} onClick={onClick} />
    case 'spacer': return <SpacerBlock block={block} isSelected={isSelected} onClick={onClick} />
    case 'countdown': return <CountdownBlock block={block} isSelected={isSelected} onClick={onClick} />
    case 'table': return <TableBlock block={block} isSelected={isSelected} onClick={onClick} />
    case 'columns': return <ColumnsBlock block={block} isSelected={isSelected} onClick={onClick} />
    case 'custom': return <CustomBlock block={block} isSelected={isSelected} onClick={onClick} />
  }
}

export function CanvasBlock({ block, isSelected }: Props) {
  const { selectBlock, removeBlock } = useBuilderStore()
  const dropTarget = useContext(DropTargetContext)
  // Hover is tracked per block (not with CSS group-hover), so hovering a block
  // inside a column doesn't also show the handles of its sibling blocks.
  const [hovered, setHovered] = useState(false)

  // The handle (⋮⋮) drags the block...
  const { attributes, listeners, setNodeRef: setDragRef, isDragging } = useDraggable({
    id: block.id,
    data: { source: 'canvas' },
  })
  // ...and the whole block is a place where other blocks can be dropped
  const { setNodeRef: setDropRef } = useDroppable({
    id: block.id,
    data: { source: 'block' },
  })

  // Blue line above or below this block while something is dragged next to it
  const line =
    dropTarget?.kind === 'block' && dropTarget.targetId === block.id ? dropTarget.position : null

  const handleVisibility = hovered ? 'opacity-100' : 'opacity-0'

  return (
    <div
      ref={setDropRef}
      style={{ opacity: isDragging ? 0.4 : 1 }}
      className="relative"
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      // A block inside a column must not also select the columns block around it
      onClick={(e) => e.stopPropagation()}
    >
      {line && (
        <div
          className={`absolute left-0 right-0 h-1 rounded-full bg-blue-500 pointer-events-none z-10 ${
            line === 'before' ? '-top-2.5' : '-bottom-2.5'
          }`}
        />
      )}

      {/* Drag handle */}
      <div
        ref={setDragRef}
        {...attributes}
        {...listeners}
        className={`absolute -left-7 top-1/2 -translate-y-1/2 ${handleVisibility} transition-opacity cursor-grab active:cursor-grabbing p-1 rounded hover:bg-gray-100 text-gray-400`}
      >
        <GripVertical size={14} />
      </div>

      <BlockRenderer
        block={block}
        isSelected={isSelected}
        onClick={() => selectBlock(block.id)}
      />

      {/* Delete button */}
      <button
        onClick={(e) => {
          e.stopPropagation()
          removeBlock(block.id)
        }}
        className={`absolute -right-7 top-1/2 -translate-y-1/2 ${handleVisibility} transition-opacity p-1 rounded hover:bg-red-100 text-gray-400 hover:text-red-600`}
      >
        <Trash2 size={14} />
      </button>
    </div>
  )
}
