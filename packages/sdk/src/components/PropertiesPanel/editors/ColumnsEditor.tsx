import React from 'react'
import type { ColumnsBlock } from '../../../types/project'
import { useBuilderStore } from '../../../store/builderStore'
import { Select } from '../../ui/Select'

interface Props { block: ColumnsBlock }

const layoutOptions = [
  { value: '1', label: '1 column' },
  { value: '2', label: '2 columns' },
]

export function ColumnsEditor({ block }: Props) {
  const { updateBlock } = useBuilderStore()

  const changeLayout = (layout: 1 | 2) => {
    if (layout === block.layout) return
    if (layout === 1) {
      // Nothing is lost: the right column's blocks go under the left column's blocks
      const [left, right] = block.columns
      updateBlock(block.id, { layout: 1, columns: [[...left, ...right], []] })
    } else {
      updateBlock(block.id, { layout: 2 })
    }
  }

  return (
    <div className="flex flex-col gap-4">
      <Select
        label="Layout"
        value={String(block.layout)}
        options={layoutOptions}
        onChange={(e) => changeLayout(e.target.value === '1' ? 1 : 2)}
      />
    </div>
  )
}
