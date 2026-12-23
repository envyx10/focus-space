import { CodeBlockLowlight } from '@tiptap/extension-code-block-lowlight'
import { Image } from '@tiptap/extension-image'
import { TaskItem, TaskList } from '@tiptap/extension-list'
import { TableKit } from '@tiptap/extension-table'
import { Placeholder } from '@tiptap/extensions'
import { Markdown } from '@tiptap/markdown'
import { NodeSelection } from '@tiptap/pm/state'
import type { EditorView } from '@tiptap/pm/view'
import { EditorContent, NodeViewWrapper, ReactNodeViewRenderer, useEditor, useEditorState, type Editor, type NodeViewProps } from '@tiptap/react'
import { BubbleMenu } from '@tiptap/react/menus'
import { StarterKit } from '@tiptap/starter-kit'
import bash from 'highlight.js/lib/languages/bash'
import css from 'highlight.js/lib/languages/css'
import diff from 'highlight.js/lib/languages/diff'
import javascript from 'highlight.js/lib/languages/javascript'
import json from 'highlight.js/lib/languages/json'
import markdown from 'highlight.js/lib/languages/markdown'
import python from 'highlight.js/lib/languages/python'
import sql from 'highlight.js/lib/languages/sql'
import typescript from 'highlight.js/lib/languages/typescript'
import xml from 'highlight.js/lib/languages/xml'
import yaml from 'highlight.js/lib/languages/yaml'
import { createLowlight } from 'lowlight'
import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { useT, type Key } from '@/i18n'
import { openFilePicker } from '@/shared/lib/filePicker'
import { plain } from '@/shared/lib/format'
import Icon, { type IconName } from '@/shared/ui/Icon'
import { resolveImage, saveImage } from './imageStore'
import './editor.css'

type Props = {
  /** The description, as Markdown: what is stored, synced and exported. */
  value: string
  onChange: (markdown: string) => void
  onBlur?: () => void
  /** This browser couldn't store a pasted image. */
  onImageFailed?: () => void
  label: string
  placeholder: string
}

/** A description image: `fs-img:` addresses come from the image store, https ones load as they are. */
function StoredImage({ node, selected }: NodeViewProps) {
  const t = useT()
  const src = node.attrs.src as string
  const [url, setUrl] = useState<string | null | undefined>(undefined)
  useEffect(() => {
    let live = true
    let found = false
    const look = () => {
      if (!found && document.visibilityState !== 'hidden') void resolveImage(src).then((u) => live && ((found = u !== null), setUrl(u)))
    }
    look()
    // Missing: it may be on its way from another device, or the connection be back.
    addEventListener('online', look)
    document.addEventListener('visibilitychange', look)
    return () => {
      live = false
      removeEventListener('online', look)
      document.removeEventListener('visibilitychange', look)
    }
  }, [src])
  return (
    <NodeViewWrapper className={`rx-img${selected ? ' is-selected' : ''}`} data-drag-handle>
      {url ? <img src={url} alt={(node.attrs.alt as string) || ''} draggable={false} /> : url === null ? <span className="rx-img-missing">{t('editor.imageMissing')}</span> : <span className="rx-img-loading" />}
    </NodeViewWrapper>
  )
}

const DescImage = Image.extend({ addNodeView: () => ReactNodeViewRenderer(StoredImage) }).configure({ allowBase64: false })

const imagesIn = (list: FileList | null | undefined) => Array.from(list ?? []).filter((f) => f.type.startsWith('image/'))

/**
 * Stores each image and inserts it at `pos` (the drop point) or in place of what was selected when it was pasted.
 * Storing takes a moment (shrinking, IndexedDB): the target range is noted first and carried through every edit
 * made meanwhile, so a selection made while it saves is never the one replaced.
 */
async function insertImages(view: EditorView, editor: Editor, files: File[], onFailed?: () => void, pos?: number) {
  let from = pos ?? view.state.selection.from
  let to = pos ?? view.state.selection.to
  const follow = ({ transaction }: { transaction: { mapping: { map: (p: number, assoc?: number) => number } } }) => {
    from = transaction.mapping.map(from, -1)
    to = transaction.mapping.map(to, 1)
  }
  editor.on('transaction', follow)
  try {
    for (const file of files) {
      const src = await saveImage(file)
      // The task was switched or the view closed while it saved: there is no editor to put it in any more.
      if (editor.isDestroyed) return
      const node = view.state.schema.nodes.image?.create({ src, alt: file.name.replace(/\.[^.]+$/, '') })
      if (!node) continue
      const size = view.state.doc.content.size
      view.dispatch(view.state.tr.replaceRangeWith(Math.min(from, size), Math.min(to, size), node))
      // The next image goes right after this one.
      from = to
    }
    editor.commands.focus()
  } catch {
    onFailed?.()
  } finally {
    editor.off('transaction', follow)
  }
}

// The languages people write in task notes. Not all of highlight.js: each one adds weight to the editor's chunk.
const lowlight = createLowlight({ bash, css, diff, javascript, json, markdown, python, sql, typescript, xml, yaml })

type Block = {
  key: string
  label: Key
  desc: Key
  /** The app's own line icon for it (shared/ui/Icon). */
  icon: IconName
  /** The Markdown shortcut that makes the same block while typing, shown on the right. */
  hint: string
  /** Null for the image, which opens the file picker instead. */
  run: ((e: Editor) => void) | null
}

/** What "/" offers, like Notion's block menu: blocks to write with, then media. */
const BLOCKS: Block[] = [
  { key: 'text', label: 'editor.text', desc: 'editor.textDesc', icon: 'text', hint: '', run: (e) => e.chain().focus().setParagraph().run() },
  { key: 'h1', label: 'editor.h1', desc: 'editor.h1Desc', icon: 'h1', hint: '#', run: (e) => e.chain().focus().setHeading({ level: 1 }).run() },
  { key: 'h2', label: 'editor.h2', desc: 'editor.h2Desc', icon: 'h2', hint: '##', run: (e) => e.chain().focus().setHeading({ level: 2 }).run() },
  { key: 'h3', label: 'editor.h3', desc: 'editor.h3Desc', icon: 'h3', hint: '###', run: (e) => e.chain().focus().setHeading({ level: 3 }).run() },
  { key: 'todo', label: 'editor.todo', desc: 'editor.todoDesc', icon: 'todo', hint: '[ ]', run: (e) => e.chain().focus().toggleTaskList().run() },
  { key: 'bullet', label: 'editor.bullet', desc: 'editor.bulletDesc', icon: 'list', hint: '-', run: (e) => e.chain().focus().toggleBulletList().run() },
  { key: 'ordered', label: 'editor.ordered', desc: 'editor.orderedDesc', icon: 'ordered', hint: '1.', run: (e) => e.chain().focus().toggleOrderedList().run() },
  { key: 'quote', label: 'editor.quote', desc: 'editor.quoteDesc', icon: 'quote', hint: '>', run: (e) => e.chain().focus().toggleBlockquote().run() },
  { key: 'code', label: 'editor.code', desc: 'editor.codeDesc', icon: 'code', hint: '```', run: (e) => e.chain().focus().toggleCodeBlock().run() },
  { key: 'divider', label: 'editor.divider', desc: 'editor.dividerDesc', icon: 'divider', hint: '---', run: (e) => e.chain().focus().setHorizontalRule().run() },
  { key: 'image', label: 'editor.image', desc: 'editor.imageDesc', icon: 'image', hint: '', run: null },
]
const MEDIA = new Set(['image'])

/**
 * Where the menu goes, in viewport pixels (it is position: fixed, so no scrolling column can clip it): under the
 * line, or (with `up`) over it when it wouldn't fit below. `left` is kept inside the window.
 */
type Slash = { query: string; from: number; left: number; top: number; up: boolean }
/** The menu's size in editor.css (width, and max height plus its gap to the line). */
const MENU_WIDTH = 320
const MENU_SPACE = 372
const EDGE = 12

/** Where the menu goes for the cursor at `pos` (see Slash). */
function placeAt(view: EditorView, pos: number): Pick<Slash, 'left' | 'top' | 'up'> {
  const at = view.coordsAtPos(pos)
  const up = at.bottom + MENU_SPACE > window.innerHeight && at.top > MENU_SPACE
  const left = Math.round(Math.max(EDGE, Math.min(at.left, window.innerWidth - MENU_WIDTH - EDGE)))
  return { left, top: Math.round(up ? at.top : at.bottom), up }
}

/** "/" at the start of an empty line, and what was typed after it. */
function slashAt(editor: Editor): Omit<Slash, 'left' | 'top' | 'up'> | null {
  const { $from, empty } = editor.state.selection
  if (!empty || $from.parent.type.name !== 'paragraph') return null
  const before = $from.parent.textBetween(0, $from.parentOffset)
  const m = /^\/([\p{L}\d ]{0,20})$/u.exec(before)
  return m ? { query: m[1], from: $from.start() } : null
}

/**
 * The task description as a document, Notion-style: type and format in place (no edit/view switch). Select text for
 * the formatting bar; "/" on an empty line inserts a block; paste or drop images. Markdown shortcuts work too
 * (`#`, `-`, `[ ]`, `>`, `**`…). It reads and writes Markdown, so sync, import and export stay as they were.
 */
export default function RichEditor({ value, onChange, onBlur, onImageFailed, label, placeholder }: Props) {
  const t = useT()
  const picker = useRef<HTMLInputElement>(null)
  const [slash, setSlash] = useState<Slash | null>(null)
  const [active, setActive] = useState(0)
  const box = useRef<HTMLDivElement>(null)
  // The editor's key handler is created once; it reads the menu's current state through this ref.
  const menu = useRef({ slash, active, items: BLOCKS })
  // Where the "/" was when Escape closed the menu: it stays closed for that "/" (a new one opens it again).
  const dismissed = useRef<number | null>(null)

  // The text as the editor first gave it back, until something is really changed.
  const opened = useRef<string | null>(null)

  const editor = useEditor({
    extensions: [
      StarterKit.configure({
        heading: { levels: [1, 2, 3] },
        // Underline has no Markdown form, so it would be lost on save.
        underline: false,
        // Replaced by the highlighted code block below.
        codeBlock: false,
        link: { openOnClick: true, autolink: true, defaultProtocol: 'https', HTMLAttributes: { rel: 'noopener noreferrer', target: '_blank' } },
      }),
      // Code blocks keep the syntax colours the formatted description had (highlight.js, as before).
      CodeBlockLowlight.configure({ lowlight, HTMLAttributes: { class: 'hljs' } }),
      TaskList,
      TaskItem.configure({ nested: true }),
      DescImage,
      // Not offered to insert, but an imported one must survive the first keystroke.
      TableKit.configure({ table: { resizable: false } }),
      Placeholder.configure({ placeholder: ({ editor: e }) => (e.isEmpty ? placeholder : t('editor.slashHint')) }),
      Markdown,
    ],
    content: value,
    contentType: 'markdown',
    immediatelyRender: true,
    editorProps: {
      attributes: { class: 'rx md', 'aria-label': label, 'aria-multiline': 'true', role: 'textbox' },
      handlePaste: (view, event) => {
        const files = imagesIn(event.clipboardData?.files)
        if (!files.length || !editor) return false
        void insertImages(view, editor, files, onImageFailed)
        return true
      },
      handleDrop: (view, event, _slice, moved) => {
        const files = moved ? [] : imagesIn(event.dataTransfer?.files)
        if (!files.length || !editor) return false
        const pos = view.posAtCoords({ left: event.clientX, top: event.clientY })?.pos
        void insertImages(view, editor, files, onImageFailed, pos)
        return true
      },
      handleKeyDown: (_view, event) => {
        const m = menu.current
        if (!m.slash) return false
        // Escape closes the menu even when the filter left nothing in it.
        if (event.key === 'Escape') {
          dismissed.current = m.slash.from
          setSlash(null)
          return true
        }
        if (!m.items.length) return false
        if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
          setActive((i) => (i + (event.key === 'ArrowDown' ? 1 : m.items.length - 1)) % m.items.length)
          return true
        }
        if (event.key === 'Enter' || event.key === 'Tab') {
          choose(m.items[m.active])
          return true
        }
        return false
      },
    },
    onUpdate: ({ editor: e }) => {
      const md = e.getMarkdown()
      // Just focusing can add an empty last line: nobody has written anything yet.
      if (md.trim() === opened.current) return
      opened.current = null
      onChange(md)
    },
    onBlur: () => onBlur?.(),
    onTransaction: ({ editor: e }) => {
      const found = slashAt(e)
      if (!found || found.from === dismissed.current) {
        if (!found) dismissed.current = null
        return setSlash(null)
      }
      const next = { ...found, ...placeAt(e.view, e.state.selection.from) }
      const cur = menu.current.slash
      // Same menu, same place: keep the state as it is. A new object would re-render, and every render hands
      // TipTap its options again, which is one more transaction: a loop.
      if (cur && cur.query === next.query && cur.from === next.from && cur.left === next.left && cur.top === next.top && cur.up === next.up) return
      if (cur?.query !== next.query) setActive(0)
      setSlash(next)
    },
  })

  useLayoutEffect(() => {
    opened.current = editor?.getMarkdown().trim() ?? null
    // A text that starts with a picture opens with it selected, and the first key typed would replace it: the cursor
    // goes to the end, on a line of its own if there is none.
    // (TipTap can hand over an editor it has already thrown away; the one that replaces it comes through here too.)
    if (!editor || editor.isDestroyed || !(editor.state.selection instanceof NodeSelection)) return
    const end = editor.state.doc.content.size
    if (!editor.state.doc.lastChild?.isTextblock) editor.commands.insertContentAt(end, { type: 'paragraph' }, { updateSelection: false })
    editor.commands.setTextSelection(editor.state.doc.content.size)
  }, [editor])

  // The menu is fixed to the window: when the page scrolls or the window resizes, it follows the cursor.
  const menuOpen = slash !== null
  useEffect(() => {
    if (!menuOpen || !editor) return
    const follow = () => setSlash((cur) => cur && { ...cur, ...placeAt(editor.view, editor.state.selection.from) })
    addEventListener('scroll', follow, true)
    addEventListener('resize', follow)
    return () => {
      removeEventListener('scroll', follow, true)
      removeEventListener('resize', follow)
    }
  }, [menuOpen, editor])

  // "/cod" finds "Código": typed in a hurry, the accents are the first thing left out.
  const q = plain(slash?.query.trim() ?? '')
  const items = q ? BLOCKS.filter((b) => plain(`${t(b.label)} ${t(b.desc)}`).includes(q)) : BLOCKS
  const current = Math.min(active, Math.max(0, items.length - 1))
  // The key handler reads the menu through the ref; it is brought up to date after each render.
  useLayoutEffect(() => {
    menu.current = { slash, active: current, items }
  })

  function choose(block: Block | undefined) {
    const s = menu.current.slash
    if (!editor || !s || !block) return
    // Take away the "/query" typed, then turn the line into the block.
    editor.chain().focus().deleteRange({ from: s.from, to: editor.state.selection.from }).run()
    setSlash(null)
    if (block.run) block.run(editor)
    else openFilePicker(picker.current)
  }

  const marks = useEditorState({
    editor,
    selector: ({ editor: e }) => ({
      bold: e?.isActive('bold') ?? false,
      italic: e?.isActive('italic') ?? false,
      strike: e?.isActive('strike') ?? false,
      code: e?.isActive('code') ?? false,
      link: e?.isActive('link') ?? false,
      h1: e?.isActive('heading', { level: 1 }) ?? false,
      h2: e?.isActive('heading', { level: 2 }) ?? false,
      quote: e?.isActive('blockquote') ?? false,
    }),
  })

  const setLink = () => {
    if (!editor) return
    if (editor.isActive('link')) return void editor.chain().focus().unsetLink().run()
    const url = prompt(t('editor.linkPrompt'))?.trim()
    if (url) editor.chain().focus().extendMarkRange('link').setLink({ href: /^[a-z]+:/i.test(url) ? url : `https://${url}` }).run()
  }

  const tool = (on: boolean, name: string, run: () => void, text: string, cls = '') => (
    <button type="button" className={`rx-tool ${cls}`} aria-pressed={on} aria-label={name} title={name} onMouseDown={(e) => e.preventDefault()} onClick={run}>
      {text}
    </button>
  )

  return (
    <div className="rx-box" ref={box}>
      {editor && (
        // Inside the editor, not in <body>: the full-screen tasks view covers everything outside it.
        <BubbleMenu editor={editor} className="rx-bubble" appendTo={() => box.current ?? document.body} options={{ placement: 'top', offset: 8 }} shouldShow={({ editor: e, from, to }) => from !== to && !e.isActive('image') && !e.isActive('codeBlock')}>
          {tool(marks?.h1 ?? false, t('editor.h1'), () => editor.chain().focus().toggleHeading({ level: 1 }).run(), 'H1')}
          {tool(marks?.h2 ?? false, t('editor.h2'), () => editor.chain().focus().toggleHeading({ level: 2 }).run(), 'H2')}
          <span className="rx-sep" />
          {tool(marks?.bold ?? false, t('editor.bold'), () => editor.chain().focus().toggleBold().run(), 'B', 'is-bold')}
          {tool(marks?.italic ?? false, t('editor.italic'), () => editor.chain().focus().toggleItalic().run(), 'I', 'is-italic')}
          {tool(marks?.strike ?? false, t('editor.strike'), () => editor.chain().focus().toggleStrike().run(), 'S', 'is-strike')}
          {tool(marks?.code ?? false, t('editor.inlineCode'), () => editor.chain().focus().toggleCode().run(), '</>', 'is-code')}
          <span className="rx-sep" />
          {tool(marks?.quote ?? false, t('editor.quote'), () => editor.chain().focus().toggleBlockquote().run(), '❝')}
          {tool(marks?.link ?? false, marks?.link ? t('editor.unlink') : t('editor.link'), setLink, t('editor.linkShort'))}
        </BubbleMenu>
      )}

      <EditorContent editor={editor} className="rx-content" />

      {slash && (
        <div
          className="rx-slash"
          role="listbox"
          aria-label={t('editor.blocks')}
          style={slash.up ? { left: slash.left, top: slash.top - 6, translate: '0 -100%' } : { left: slash.left, top: slash.top + 6 }}
          onMouseDown={(e) => e.preventDefault()}
        >
          {items.length === 0 && <p className="rx-slash-empty">{t('editor.noBlocks')}</p>}
          {items.map((b, i) => (
            <div key={b.key} className="rx-slash-row">
              {/* Each group opens with its label, the way the app titles its panels. */}
              {(i === 0 || MEDIA.has(b.key) !== MEDIA.has(items[i - 1].key)) && (
                <p className="rx-slash-group lbl">{t(MEDIA.has(b.key) ? 'editor.groupMedia' : 'editor.groupBasic')}</p>
              )}
              <button
                type="button"
                role="option"
                aria-selected={i === current}
                className="rx-slash-item"
                ref={i === current ? (el) => el?.scrollIntoView?.({ block: 'nearest' }) : undefined}
                onMouseEnter={() => setActive(i)}
                onClick={() => choose(b)}
              >
                <Icon name={b.icon} />
                <span className="rx-slash-text">
                  <span className="rx-slash-label">{t(b.label)}</span>
                  <span className="rx-slash-desc">{t(b.desc)}</span>
                </span>
                {b.hint && <kbd className="rx-slash-hint">{b.hint}</kbd>}
              </button>
            </div>
          ))}
        </div>
      )}

      <input
        ref={picker}
        type="file"
        accept="image/*"
        multiple
        hidden
        onChange={(e) => {
          const files = imagesIn(e.target.files)
          e.target.value = ''
          if (editor && files.length) void insertImages(editor.view, editor, files, onImageFailed)
        }}
      />
    </div>
  )
}
