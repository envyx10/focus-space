import { memo, useEffect, useRef, useState, type RefObject } from 'react'
import { CaptureUpdateAction, Excalidraw, exportToBlob, getSceneVersion, MainMenu } from '@excalidraw/excalidraw'
import '@excalidraw/excalidraw/index.css'
import './board-theme.css'
import type { ExcalidrawImperativeAPI, ExcalidrawInitialDataState, ExcalidrawProps } from '@excalidraw/excalidraw/types'
import { saveImage } from '@/features/tasks/editor/imageStore'
import { useT, type Lang } from '@/i18n'
import { loadBoard, saveBoard, type Board, type Owner } from './boardStore'

// The typefaces come from the app, not from Excalidraw's CDN (board-fonts-plugin.ts).
declare global {
  interface Window {
    EXCALIDRAW_ASSET_PATH?: string | string[]
  }
}
window.EXCALIDRAW_ASSET_PATH = '/assets/board/'

const SAVE_MS = 600
/** Tells the app's other tabs which board was just stored, so that none draws over an old copy of it. */
const CHANNEL = 'focus-space:boards'
const BACKGROUND = '#ffffff' // Excalidraw's dark theme inverts the canvas: white is its near-black

export type BoardStatus = 'loading' | 'failed' | 'saved' | 'saving' | 'unsaved'
/** What the header around the canvas can ask of it. */
export type BoardHandle = {
  /** Stores a picture of the board and returns its address for a description, or null with nothing drawn. */
  picture: () => Promise<string | null>
  /** Stores what is pending now; false if the browser refused. */
  save: () => Promise<boolean>
}

export type CanvasProps = { taskId: string; owner: Owner; lang: Lang; onStatus: (s: BoardStatus) => void; handleRef: RefObject<BoardHandle | null> }

const UI: ExcalidrawProps['UIOptions'] = { canvasActions: { loadScene: false, saveToActiveFile: false, export: false, toggleTheme: false } }

const versionOf = (elements: Parameters<typeof getSceneVersion>[0], background: string) => `${getSceneVersion(elements)}/${background}`

/** Excalidraw on a task's stored board. Its own chunk: nothing here loads until a board is opened. */
function BoardCanvas({ taskId, owner, lang, onStatus, handleRef }: CanvasProps) {
  const t = useT()
  const [initial, setInitial] = useState<ExcalidrawInitialDataState | null>(null)
  const api = useRef<ExcalidrawImperativeAPI | null>(null)
  // The drawing changes with every pointer move: it lives here, not in state.
  const latest = useRef<Board | null>(null)
  const seen = useRef<string | null>(null)
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined)

  useEffect(() => {
    let gone = false
    onStatus('loading')
    loadBoard(taskId).then(
      (board) => {
        if (gone) return
        setInitial({
          elements: (board?.elements ?? []) as ExcalidrawInitialDataState['elements'],
          files: (board?.files ?? {}) as ExcalidrawInitialDataState['files'],
          appState: { viewBackgroundColor: board?.background ?? BACKGROUND },
          scrollToContent: true,
        })
        onStatus('saved')
      },
      // Never an empty canvas instead: drawing on it would replace the board that couldn't be read.
      () => !gone && onStatus('failed'),
    )
    return () => {
      gone = true
    }
  }, [taskId, onStatus])

  // Saves what is pending, at once: also when the page hides or the board closes, where the timer would never run.
  const flush = useRef(() => Promise.resolve(true))
  // The last save, which may still be on its way when the next one is asked for.
  const saving = useRef(Promise.resolve(true))
  const channel = useRef<BroadcastChannel | null>(null)

  // Another tab stored this board: show its version, unless something here is still to be saved.
  useEffect(() => {
    const tabs = new BroadcastChannel(CHANNEL)
    channel.current = tabs
    tabs.onmessage = async (e) => {
      if (e.data !== taskId || latest.current) return
      const board = await loadBoard(taskId).catch(() => undefined)
      if (board === undefined || latest.current || !api.current) return
      const elements = (board?.elements ?? []) as ReturnType<ExcalidrawImperativeAPI['getSceneElements']>
      const background = board?.background ?? BACKGROUND
      seen.current = versionOf(elements, background)
      api.current.addFiles(Object.values(board?.files ?? {}) as Parameters<ExcalidrawImperativeAPI['addFiles']>[0])
      api.current.updateScene({ elements, appState: { viewBackgroundColor: background }, captureUpdate: CaptureUpdateAction.NEVER })
    }
    return () => {
      channel.current = null
      tabs.close()
    }
  }, [taskId])
  useEffect(() => {
    flush.current = () => {
      clearTimeout(timer.current)
      const board = latest.current
      if (!board) return saving.current
      latest.current = null
      saving.current = saveBoard(taskId, board, owner).then(
        () => {
          channel.current?.postMessage(taskId)
          if (!latest.current) onStatus('saved')
          return true
        },
        () => {
          latest.current ??= board // kept, so the next change or closing tries again
          onStatus('unsaved')
          return false
        },
      )
      return saving.current
    }
    const now = () => void flush.current()
    const onHide = () => document.visibilityState === 'hidden' && now()
    addEventListener('pagehide', now)
    document.addEventListener('visibilitychange', onHide)
    return () => {
      removeEventListener('pagehide', now)
      document.removeEventListener('visibilitychange', onHide)
      now()
    }
  }, [taskId, owner, onStatus])

  const onChange: ExcalidrawProps['onChange'] = (elements, appState, files) => {
    // Called for selections and scrolling too: only a different drawing counts.
    const version = versionOf(elements, appState.viewBackgroundColor)
    if (seen.current === version) return
    const first = seen.current === null
    seen.current = version
    if (first) return
    const kept = elements.filter((el) => !el.isDeleted)
    const used = new Set(kept.map((el) => ('fileId' in el ? el.fileId : null)))
    latest.current = {
      elements: kept,
      files: Object.fromEntries(Object.entries(files).filter(([id]) => used.has(id as never))),
      background: appState.viewBackgroundColor,
    }
    onStatus('saving')
    clearTimeout(timer.current)
    timer.current = setTimeout(() => flush.current(), SAVE_MS)
  }

  useEffect(() => {
    handleRef.current = {
      save: () => flush.current(),
      async picture() {
        const elements = api.current?.getSceneElements() ?? []
        if (!api.current || !elements.length) return null
        const blob = await exportToBlob({
          elements,
          files: api.current.getFiles(),
          appState: { exportBackground: true, exportWithDarkMode: true, viewBackgroundColor: api.current.getAppState().viewBackgroundColor },
          exportPadding: 24,
          mimeType: 'image/png',
        })
        return saveImage(blob)
      },
    }
    return () => {
      handleRef.current = null
    }
  }, [handleRef])

  if (!initial) return null
  return (
    <Excalidraw
      excalidrawAPI={(x) => (api.current = x)}
      initialData={initial}
      onChange={onChange}
      theme="dark"
      langCode={lang === 'es' ? 'es-ES' : 'en'}
      name={t('board.file')}
      UIOptions={UI}
      aiEnabled={false}
      validateEmbeddable={false}
      autoFocus
    >
      <MainMenu>
        <MainMenu.DefaultItems.SaveAsImage />
        <MainMenu.DefaultItems.Help />
        <MainMenu.DefaultItems.ClearCanvas />
        <MainMenu.Separator />
        <MainMenu.DefaultItems.ChangeCanvasBackground />
      </MainMenu>
    </Excalidraw>
  )
}

export default memo(BoardCanvas)
