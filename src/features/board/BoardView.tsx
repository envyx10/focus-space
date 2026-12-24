import { useCallback, useEffect, useEffectEvent, useRef, useState, type ComponentType, type CSSProperties } from 'react'
import { createPortal } from 'react-dom'
import { MAX_DESC } from '@/features/tasks/constants'
import type { Task } from '@/features/tasks/types'
import { useI18n } from '@/i18n'
import { useBackLayer } from '@/shared/hooks/useBackLayer'
import { isTypingTarget } from '@/shared/hooks/useShortcuts'
import Icon from '@/shared/ui/Icon'
import { openPage } from './board'
import type { BoardHandle, BoardStatus, CanvasProps } from './BoardCanvas'
import type { Owner } from './boardStore'
import './board.css'

type Props = {
  task: Task
  /** Whose task it is (see boardStore). */
  owner: Owner
  describe: (id: string, description: string) => Promise<void>
  onClose: () => void
  /** The session goes on while drawing: its clock and its sound stay at hand. */
  clock: string
  running: boolean
  muted: boolean
  onMute: () => void
  radio: boolean
  onRadio: () => void
  /** Accent and typeface of the app: the board lives in document.body, outside its zoomed root (a zoom would move the pen away from the pointer). */
  style?: CSSProperties & { '--accent'?: string }
}

/**
 * A task's whiteboard, full screen over either shell. Escape is Excalidraw's first (it drops the tool, the selection, a
 * menu); with nothing of its own to drop, it closes the board, like its button and the browser's Back.
 */
export default function BoardView({ task, owner, describe, onClose, clock, running, muted, onMute, radio, onRadio, style }: Props) {
  const { t, lang } = useI18n()
  const [status, setStatus] = useState<BoardStatus>('loading')
  const [note, setNote] = useState('')
  const [adding, setAdding] = useState(false)
  const root = useRef<HTMLDivElement>(null)
  const handleRef = useRef<BoardHandle | null>(null)
  const warned = useRef(false)
  const onStatus = useCallback((s: BoardStatus) => {
    if (s !== 'unsaved' && s !== 'saving') warned.current = false
    setStatus(s)
  }, [])
  const accent = style?.['--accent']

  // Excalidraw is the heaviest thing in the app: it loads when a board is opened, never before. By hand and not with
  // React.lazy, whose failure (offline, or a tab older than the last deploy) would take the whole app down.
  const [Canvas, setCanvas] = useState<ComponentType<CanvasProps> | null>(null)
  useEffect(() => {
    let gone = false
    // On its own: written as `import().then()`, the build wraps the `.then` too, and when the stylesheet fails first
    // (offline) neither of the two below is ever called: the board waited forever.
    const canvas = import('./BoardCanvas')
    canvas.then(
      (m) => gone || setCanvas(() => m.default),
      () => gone || setStatus('failed'),
    )
    return () => {
      gone = true
    }
  }, [])

  useEffect(() => {
    const prev = document.activeElement as HTMLElement | null
    const behind = [...document.body.children].filter((el): el is HTMLElement => el !== root.current && el instanceof HTMLElement && !el.inert && !el.hasAttribute('data-timer-status'))
    behind.forEach((el) => (el.inert = true))
    root.current?.focus()
    return () => {
      behind.forEach((el) => (el.inert = false))
      if (prev?.isConnected) prev.focus()
    }
  }, [])

  // Excalidraw draws its dialogs in document.body, next to the board: they take the accent from the page.
  useEffect(() => {
    if (!accent) return
    const page = document.documentElement.style
    page.setProperty('--accent', accent)
    return () => void page.removeProperty('--accent')
  }, [accent])

  useEffect(() => {
    if (!note) return
    const id = setTimeout(() => setNote(''), 4000)
    return () => clearTimeout(id)
  }, [note])

  // A board the browser refused to store is only on screen: closing says so first, and the second time it closes.
  const close = async () => {
    const stored = (await handleRef.current?.save()) ?? true
    if (stored || warned.current) return onClose()
    warned.current = true
    setNote(t('board.closeUnsaved'))
  }

  const attach = async () => {
    setAdding(true)
    try {
      const src = await handleRef.current?.picture()
      if (!src) return setNote(t('board.empty'))
      const text = `![${t('board.title')}](${src})`
      const page = openPage(task.id)
      if (page) return setNote(t(page(text) ? 'board.added' : 'board.noRoom'))
      const now = task.description?.trimEnd()
      const next = now ? `${now}\n\n${text}` : text
      if (next.length > MAX_DESC) return setNote(t('board.noRoom'))
      await describe(task.id, next)
      setNote(t('board.added'))
    } catch {
      setNote(t('board.addFailed'))
    } finally {
      setAdding(false)
    }
  }

  useBackLayer(true, () => void close())

  // Before Excalidraw's own listeners, which is the only moment its state still says what this Escape is for.
  const onEscape = useEffectEvent((e: KeyboardEvent) => {
    if (e.key !== 'Escape' || e.repeat || e.defaultPrevented) return
    // In one of Excalidraw's dialogs (drawn in document.body), or typing: not ours.
    if (!root.current?.contains(e.target as Node) || isTypingTarget(e.target)) return
    if (handleRef.current?.busy()) return
    e.stopPropagation()
    // A shape drawn stays selected: this Escape lets go of it, the next one closes.
    if (handleRef.current?.deselect()) return
    void close()
  })
  useEffect(() => {
    addEventListener('keydown', onEscape, true)
    return () => removeEventListener('keydown', onEscape, true)
  }, [])

  const state = {
    loading: t('board.loading'),
    failed: '',
    saved: t('board.saved'),
    synced: t('board.synced'),
    waiting: t('board.waiting'),
    size: t('board.tooBig'),
    'account-full': t('board.accountFull'),
    full: t('board.full'),
    saving: t('tasks.focus.saving'),
    unsaved: t('board.unsaved'),
  }[status]

  return createPortal(
    <div ref={root} className="wb" role="dialog" aria-modal="true" aria-label={t('board.label', { text: task.text })} tabIndex={-1} data-block-shortcuts style={style}>
      <header className="wb-head">
        <span className="wb-name">
          <span className="wb-kind">{t('board.title')}</span>
          <span className="wb-task">{task.text}</span>
        </span>
        <span className={`wb-status${['unsaved', 'size', 'account-full', 'full'].includes(status) ? ' is-bad' : ''}`} role="status">
          {note || state}
        </span>
        <span className="wb-tools">
          <span className={`wb-clock${running ? ' is-on' : ''}`} role="timer">
            {clock}
          </span>
          <button onClick={onMute} aria-label={muted ? t('mute.on') : t('mute.off')} title={t(muted ? 'mute.on' : 'mute.off')} aria-pressed={muted}>
            <Icon name={muted ? 'muted' : 'sound'} />
          </button>
          <button onClick={onRadio} aria-label={t(radio ? 'board.radioPause' : 'board.radioPlay')} title={t(radio ? 'board.radioPause' : 'board.radioPlay')}>
            <Icon name={radio ? 'pause' : 'play'} />
          </button>
          <button className="wb-word wb-attach" title={t('board.attachHint')} onClick={attach} disabled={adding || status === 'loading' || status === 'failed'}>
            {t('board.attach')}
          </button>
          <button className="wb-word wb-close" onClick={close}>
            {t('board.close')}
            <Icon name="close" />
          </button>
        </span>
      </header>
      <div className="wb-canvas">
        {status === 'failed' ? (
          <p className="wb-failed" role="alert">
            {t('board.failed')}
          </p>
        ) : (
          Canvas && <Canvas taskId={task.id} owner={owner} lang={lang} onStatus={onStatus} handleRef={handleRef} />
        )}
      </div>
    </div>,
    document.body,
  )
}
