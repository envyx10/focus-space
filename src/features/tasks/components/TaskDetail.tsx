import { lazy, Suspense, useEffect, useEffectEvent, useRef, useState } from 'react'
import { openBoard, registerPage } from '@/features/board/board'
import { MAX_DESC, MAX_TEXT } from '@/features/tasks/constants'
import { useAutosave } from '@/features/tasks/hooks/useAutosave'
import type { Priority, Task } from '@/features/tasks/types'
import { useT } from '@/i18n'
import { pad2 } from '@/shared/lib/format'
import { openFilePicker } from '@/shared/lib/filePicker'
import Boundary from '@/shared/ui/Boundary'
import Icon from '@/shared/ui/Icon'
import PriorityPicker from './PriorityPicker'

// The editor (TipTap) is its own chunk: it loads when a task is opened, not with the app.
const RichEditor = lazy(() => import('@/features/tasks/editor/RichEditor'))

const SAVE_MS = 600
const NOTES_FILE = /\.(md|markdown|txt)$/i

export type TaskActions = {
  toggle: (id: string) => Promise<void>
  edit: (id: string, text: string) => Promise<void>
  describe: (id: string, description: string) => Promise<void>
  setActive: (id: string | null) => Promise<void>
  prioritize?: (id: string, priority: Priority | null) => Promise<void>
}

type Props = { task: Task; index: number } & TaskActions

/** One task as a page: its title and a long free-form description. Remounted (key) per task, so drafts never leak between them. */
export default function TaskDetail({ task, index, toggle, edit, describe, setActive, prioritize }: Props) {
  const t = useT()
  const [title, setTitle] = useState(task.text)
  const [desc, setDesc] = useState(task.description ?? '')
  // Bumped when a file is imported: the editor starts again from the new text.
  const [version, setVersion] = useState(0)
  // Changed somewhere else (another device, another tab) while this page is open: taken in unless it is being edited here.
  const [seen, setSeen] = useState(task)
  if (seen !== task) {
    setSeen(task)
    if (task.text !== seen.text && title === seen.text) setTitle(task.text)
    const [was, is] = [seen.description ?? '', task.description ?? '']
    if (is !== was && desc === was) {
      setDesc(is)
      setVersion((v) => v + 1)
    }
  }
  const [importError, setImportError] = useState<'' | 'type' | 'size' | 'image'>('')
  const picker = useRef<HTMLInputElement>(null)
  const tooLong = desc.length > MAX_DESC
  // Past the limit nothing is saved (the last saved text stays) until it is short enough again.
  const { flush, saving } = useAutosave(desc, (text) => (text.length > MAX_DESC ? Promise.resolve() : describe(task.id, text)), SAVE_MS)

  const commitTitle = () => {
    if (title.trim() && title !== task.text) edit(task.id, title)
    else setTitle(task.text)
  }

  /** Adds text after what is already written; false when it doesn't fit. */
  const append = (text: string): boolean => {
    const next = desc.trim() ? `${desc.trimEnd()}\n\n${text}` : text
    if (next.length > MAX_DESC) return false
    setDesc(next)
    setVersion((v) => v + 1)
    return true
  }
  // A picture of the whiteboard comes in the same way.
  const onAppend = useEffectEvent(append)
  useEffect(() => registerPage(task.id, (text) => onAppend(text)), [task.id])

  // A .md file (picked or dropped) is added after what is already written, never over it.
  const importFile = async (file: File) => {
    if (!NOTES_FILE.test(file.name)) return setImportError('type')
    const text = (await file.text()).replace(/\r\n?/g, '\n')
    setImportError(append(text) ? '' : 'size')
  }

  const status = task.done ? t('tasks.focus.statusDone') : task.active ? t('tasks.focus.statusNow') : t('tasks.focus.statusPending')
  const footNote = importError
    ? t(({ type: 'tasks.focus.importType', size: 'tasks.focus.importSize', image: 'tasks.focus.imageFailed' } as const)[importError], { n: MAX_DESC })
    : tooLong
      ? t('tasks.focus.tooLong', { n: MAX_DESC })
    : saving
      ? t('tasks.focus.saving')
      : desc
        ? t('tasks.focus.saved')
        : ''

  return (
    <article
      className={`tf-detail${task.done ? ' dn' : ''}`}
      data-open-task={task.id}
      onDragOver={(e) => e.dataTransfer.types.includes('Files') && e.preventDefault()}
      onDrop={(e) => {
        const file = e.dataTransfer.files[0]
        // A drop the editor already took (an image) is not a notes file to import.
        if (!file || e.defaultPrevented) return
        e.preventDefault()
        importFile(file)
      }}
    >
      <div className="tf-meta">
        <span className="num">{pad2(index + 1)}</span>
        <span className={`lbl${task.active && !task.done ? ' acc' : ''}`}>{status}</span>
        <span className="tf-tools">
          <button className="tf-mode" onClick={() => openBoard(task.id)} title={t('board.openHint')}>
            {t('board.title')}
          </button>
          <button className="tf-mode" onClick={() => openFilePicker(picker.current)}>
            {t('tasks.focus.import')}
          </button>
          <input
            ref={picker}
            type="file"
            accept=".md,.markdown,.txt,text/markdown,text/plain"
            hidden
            onChange={(e) => {
              const file = e.target.files?.[0]
              e.target.value = ''
              if (file) importFile(file)
            }}
          />
        </span>
      </div>
      {prioritize && <PriorityPicker value={task.priority ?? null} onChange={(p) => prioritize(task.id, p)} />}
      <textarea
        className="tf-title"
        rows={1}
        aria-label={t('tasks.focus.titleLabel')}
        maxLength={MAX_TEXT}
        value={title}
        onChange={(e) => setTitle(e.target.value.replace(/\n/g, ' '))}
        onBlur={commitTitle}
        onKeyDown={(e) => {
          if (e.key === 'Enter') {
            e.preventDefault()
            e.currentTarget.blur()
          }
        }}
      />
      <Boundary>
      <Suspense fallback={<div className="tf-desc" />}>
        <RichEditor
          key={version}
          value={desc}
          onChange={setDesc}
          onBlur={flush}
          onImageFailed={() => setImportError('image')}
          label={t('tasks.focus.descLabel')}
          placeholder={t('tasks.focus.descPlaceholder')}
        />
      </Suspense>
      </Boundary>
      <footer className="tf-foot">
        <span className="lbl" role="status">
          {footNote}
        </span>
        <span className="tf-actions">
          <button className="btn" onClick={() => toggle(task.id)}>
            {task.done ? t('tasks.markPending') : t('tasks.markDone')}
          </button>
          {!task.done && (
            <button className={`btn${task.active ? '' : ' primary'}`} onClick={() => setActive(task.active ? null : task.id)}>
              {!task.active && <Icon name="right" />}
              {task.active ? t('tasks.removeNow') : t('tasks.doNow')}
            </button>
          )}
        </span>
      </footer>
    </article>
  )
}
