import React, { useEffect, useRef, useState } from 'react'

interface Props {
  initialUrl: string
  labels: { linkPlaceholder: string; linkApply: string; linkRemove: string }
  onApply: (url: string) => void
  onRemove: () => void
  onClose: () => void
}

// Small box under the toolbar to type the address of a link
export function LinkPopover({ initialUrl, labels, onApply, onRemove, onClose }: Props) {
  const [url, setUrl] = useState(initialUrl)
  const inputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    inputRef.current?.focus()
  }, [])

  return (
    <div className="absolute left-2 top-full z-10 mt-1 flex items-center gap-2 rounded-md border border-gray-200 bg-white p-2 shadow-md dark:border-neutral-700 dark:bg-neutral-900">
      <input
        ref={inputRef}
        type="text"
        value={url}
        placeholder={labels.linkPlaceholder}
        onChange={(e) => setUrl(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Enter') {
            e.preventDefault()
            onApply(url)
          }
          if (e.key === 'Escape') onClose()
        }}
        className="w-64 rounded-md border border-gray-300 bg-transparent px-2 py-1 text-sm text-gray-900 focus:border-blue-500 focus:outline-none dark:border-neutral-600 dark:text-neutral-100"
      />
      <button
        type="button"
        onClick={() => onApply(url)}
        className="rounded-md bg-blue-600 px-2.5 py-1 text-xs font-medium text-white hover:bg-blue-700"
      >
        {labels.linkApply}
      </button>
      {initialUrl && (
        <button
          type="button"
          onClick={onRemove}
          className="rounded-md px-2.5 py-1 text-xs font-medium text-gray-600 hover:bg-gray-100 dark:text-neutral-300 dark:hover:bg-neutral-800"
        >
          {labels.linkRemove}
        </button>
      )}
    </div>
  )
}
