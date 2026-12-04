import React, { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { Bold, Heading2, Image, Italic, Link, List, ListOrdered, Loader2 } from 'lucide-react'
import { LinkPopover } from './LinkPopover'

// A simple text editor: headings, bold, italic, lists, links and images, saved as HTML.
// Built on the browser's own editing (contentEditable + document.execCommand), with no editor library:
// enough for this small toolbar. The HTML comes from the browser, so the host must clean it on its
// server before showing it to other people.

export interface RichTextEditorLabels {
  heading: string
  bold: string
  italic: string
  bulletList: string
  orderedList: string
  link: string
  image: string
  linkPlaceholder: string
  linkApply: string
  linkRemove: string
}

const DEFAULT_LABELS: RichTextEditorLabels = {
  heading: 'Heading',
  bold: 'Bold',
  italic: 'Italic',
  bulletList: 'List',
  orderedList: 'Numbered list',
  link: 'Link',
  image: 'Image',
  linkPlaceholder: 'https://…',
  linkApply: 'Apply',
  linkRemove: 'Remove link',
}

export interface RichTextEditorProps {
  /** Starting HTML. Read only when the editor opens: to load other content, change the React `key`. */
  value: string
  /** Called with the new HTML at every change ("" when the editor is empty). */
  onChange: (html: string) => void
  /** Uploads an image picked from the toolbar and returns its URL, or null to cancel (the host shows errors).
   *  Without it the image button is hidden. */
  onUploadImage?: (file: File) => Promise<string | null>
  labels?: Partial<RichTextEditorLabels>
  placeholder?: string
  className?: string
}

type ActiveFormats = { heading: boolean; bold: boolean; italic: boolean; bulletList: boolean; orderedList: boolean }

const NO_FORMATS: ActiveFormats = { heading: false, bold: false, italic: false, bulletList: false, orderedList: false }

// The browser leaves "<p><br></p>" or "<br>" when everything is deleted
const isEmptyHtml = (html: string) => html.replace(/<p>|<\/p>|<br\s*\/?>/gi, '').trim() === ''

// "example.com" → "https://example.com"; only web and mail links
const normalizeUrl = (url: string) => {
  const trimmed = url.trim()
  if (!trimmed) return ''
  if (/^(https?:|mailto:)/i.test(trimmed)) return trimmed
  if (/^[a-z][a-z0-9+.-]*:/i.test(trimmed)) return '' // javascript:, data:, … refused
  return trimmed.includes('@') && !trimmed.includes('/') ? `mailto:${trimmed}` : `https://${trimmed}`
}

const exec = (command: string, value?: string) => document.execCommand(command, false, value)

export function RichTextEditor({
  value,
  onChange,
  onUploadImage,
  labels: labelsProp,
  placeholder,
  className = '',
}: RichTextEditorProps) {
  const labels = { ...DEFAULT_LABELS, ...labelsProp }
  const editorRef = useRef<HTMLDivElement>(null)
  const fileInputRef = useRef<HTMLInputElement>(null)
  // selection saved when a toolbar box takes the focus (link address, image picker)
  const savedRange = useRef<Range | null>(null)
  const [isEmpty, setIsEmpty] = useState(isEmptyHtml(value))
  const [active, setActive] = useState<ActiveFormats>(NO_FORMATS)
  const [link, setLink] = useState<{ url: string } | null>(null)
  const [uploading, setUploading] = useState(false)

  // The content is set once: rewriting it at every change would move the cursor to the start
  useLayoutEffect(() => {
    if (editorRef.current) editorRef.current.innerHTML = value
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // Toolbar state follows the cursor
  useEffect(() => {
    const update = () => {
      const selection = document.getSelection()
      if (!selection?.anchorNode || !editorRef.current?.contains(selection.anchorNode)) return
      setActive({
        heading: String(document.queryCommandValue('formatBlock')).toLowerCase() === 'h2',
        bold: document.queryCommandState('bold'),
        italic: document.queryCommandState('italic'),
        bulletList: document.queryCommandState('insertUnorderedList'),
        orderedList: document.queryCommandState('insertOrderedList'),
      })
    }
    document.addEventListener('selectionchange', update)
    return () => document.removeEventListener('selectionchange', update)
  }, [])

  const emitChange = () => {
    const html = editorRef.current?.innerHTML ?? ''
    const empty = isEmptyHtml(html)
    setIsEmpty(empty)
    onChange(empty ? '' : html)
  }

  // Same tags in every browser: <p> for new lines (not <div>), <b>/<i> instead of inline styles
  const prepare = () => {
    exec('defaultParagraphSeparator', 'p')
    exec('styleWithCSS', 'false')
  }

  const run = (command: string, commandValue?: string) => {
    editorRef.current?.focus()
    prepare()
    exec(command, commandValue)
    emitChange()
  }

  const saveSelection = () => {
    const selection = document.getSelection()
    const range = selection?.rangeCount ? selection.getRangeAt(0) : null
    savedRange.current = range && editorRef.current?.contains(range.commonAncestorContainer) ? range : null
  }

  const restoreSelection = () => {
    editorRef.current?.focus()
    const selection = document.getSelection()
    if (savedRange.current && selection) {
      selection.removeAllRanges()
      selection.addRange(savedRange.current)
    }
  }

  const currentLink = () => {
    const node = savedRange.current?.commonAncestorContainer
    const element = node instanceof Element ? node : node?.parentElement
    return element?.closest('a') ?? null
  }

  const openLink = () => {
    saveSelection()
    setLink({ url: currentLink()?.getAttribute('href') ?? '' })
  }

  const applyLink = (rawUrl: string) => {
    const url = normalizeUrl(rawUrl)
    setLink(null)
    restoreSelection()
    if (!url) return
    const anchor = currentLink()
    if (anchor) {
      anchor.setAttribute('href', url)
      emitChange()
    } else if (savedRange.current?.collapsed) {
      // no text selected: the address itself becomes the link text
      const escaped = url.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;')
      run('insertHTML', `<a href="${escaped}">${escaped}</a>`)
    } else {
      run('createLink', url)
    }
  }

  const removeLink = () => {
    setLink(null)
    restoreSelection()
    const anchor = currentLink()
    if (anchor) {
      // select the whole link, so unlink removes all of it
      const range = document.createRange()
      range.selectNodeContents(anchor)
      document.getSelection()?.removeAllRanges()
      document.getSelection()?.addRange(range)
    }
    run('unlink')
  }

  const pickImage = () => {
    saveSelection()
    fileInputRef.current?.click()
  }

  const uploadImage = async (file: File) => {
    if (!onUploadImage) return
    setUploading(true)
    try {
      const url = await onUploadImage(file)
      if (url) {
        restoreSelection()
        run('insertImage', url)
      }
    } finally {
      setUploading(false)
    }
  }

  const toolbarButton = (
    key: keyof ActiveFormats | 'link' | 'image',
    icon: React.ReactNode,
    onClick: () => void,
    showLabel = false,
  ) => {
    const isActive = key in active && active[key as keyof ActiveFormats]
    return (
      <button
        key={key}
        type="button"
        title={labels[key]}
        aria-label={labels[key]}
        aria-pressed={key in active ? isActive : undefined}
        // mousedown would move the focus out of the text and lose the selection
        onMouseDown={(e) => e.preventDefault()}
        onClick={onClick}
        disabled={key === 'image' && uploading}
        className={`inline-flex items-center gap-1 rounded-md px-2 py-1 text-sm transition-colors disabled:opacity-50 ${
          isActive
            ? 'bg-gray-200 text-gray-900 dark:bg-neutral-700 dark:text-neutral-50'
            : 'text-gray-700 hover:bg-gray-100 dark:text-neutral-300 dark:hover:bg-neutral-800'
        }`}
      >
        {icon}
        {showLabel && <span>{labels[key]}</span>}
      </button>
    )
  }

  return (
    <div
      className={`relative rounded-md border border-gray-300 bg-white dark:border-neutral-700 dark:bg-neutral-950 ${className}`}
    >
      <div className="relative flex flex-wrap items-center gap-1 border-b border-gray-200 px-2 py-1.5 dark:border-neutral-800">
        {toolbarButton('heading', <Heading2 size={16} />, () => run('formatBlock', active.heading ? '<p>' : '<h2>'))}
        {toolbarButton('bold', <Bold size={16} />, () => run('bold'))}
        {toolbarButton('italic', <Italic size={16} />, () => run('italic'))}
        {toolbarButton('bulletList', <List size={16} />, () => run('insertUnorderedList'), true)}
        {toolbarButton('orderedList', <ListOrdered size={16} />, () => run('insertOrderedList'), true)}
        {toolbarButton('link', <Link size={16} />, openLink, true)}
        {onUploadImage &&
          toolbarButton(
            'image',
            uploading ? <Loader2 size={16} className="animate-spin" /> : <Image size={16} />,
            pickImage,
            true,
          )}
        {link && (
          <LinkPopover
            initialUrl={link.url}
            labels={labels}
            onApply={applyLink}
            onRemove={removeLink}
            onClose={() => setLink(null)}
          />
        )}
      </div>

      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={(e) => {
          const file = e.target.files?.[0]
          e.target.value = ''
          if (file) void uploadImage(file)
        }}
      />

      <div className="relative">
        {isEmpty && placeholder && (
          <div className="pointer-events-none absolute left-4 top-3 text-sm text-gray-400 dark:text-neutral-500">
            {placeholder}
          </div>
        )}
        <div
          ref={editorRef}
          contentEditable
          suppressContentEditableWarning
          role="textbox"
          aria-multiline="true"
          onInput={emitChange}
          onFocus={() => {
            // start inside a paragraph, so the first line is a <p> and not loose text
            if (editorRef.current && isEmptyHtml(editorRef.current.innerHTML)) {
              editorRef.current.innerHTML = '<p><br></p>'
              const range = document.createRange()
              range.setStart(editorRef.current.firstChild!, 0)
              document.getSelection()?.removeAllRanges()
              document.getSelection()?.addRange(range)
            }
          }}
          // pasted text arrives without formatting: Word and web pages bring their own markup
          onPaste={(e) => {
            e.preventDefault()
            prepare()
            exec('insertText', e.clipboardData.getData('text/plain'))
          }}
          // dropped files would be inserted as huge inline images
          onDrop={(e) => {
            if (e.dataTransfer.files.length) e.preventDefault()
          }}
          className="min-h-[200px] px-4 py-3 text-sm text-gray-900 outline-none dark:text-neutral-100 [&_a]:text-blue-600 [&_a]:underline dark:[&_a]:text-blue-400 [&_h2]:mb-1 [&_h2]:mt-3 [&_h2]:text-lg [&_h2]:font-semibold [&_img]:my-2 [&_img]:max-w-full [&_img]:rounded [&_ol]:list-decimal [&_ol]:pl-6 [&_p]:my-1 [&_ul]:list-disc [&_ul]:pl-6"
        />
      </div>
    </div>
  )
}
