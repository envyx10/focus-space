import { memo, useEffect, useRef, useState, type RefObject } from 'react'
import { CaptureUpdateAction, Excalidraw, exportToBlob, getSceneVersion, MainMenu } from '@excalidraw/excalidraw'
import '@excalidraw/excalidraw/index.css'
import './board-theme.css'
import type { ExcalidrawImperativeAPI, ExcalidrawInitialDataState, ExcalidrawProps } from '@excalidraw/excalidraw/types'
import { saveImage } from '@/features/tasks/editor/imageStore'
import { useT, type Lang } from '@/i18n'
import { takeIn } from './boardMerge'
import { loadBoard, saveBoard, type Board, type Owner } from './boardStore'
import { BOARD_CHANNEL, pullBoard, pushBoard } from './boardSync'

// The typefaces come from the app, not from Excalidraw's CDN (board-fonts-plugin.ts).
declare global {
  interface Window {
    EXCALIDRAW_ASSET_PATH?: string | string[]
  }
}
window.EXCALIDRAW_ASSET_PATH = '/assets/board/'

const SAVE_MS = 600
/** After the last change, an account's board goes to the server. */
const SEND_MS = 1500
/** With the board open and in sight, how often to look for what another device drew. */
const LOOK_MS = 15_000
/** How long opening waits for the account's copy; after that it opens with this browser's, and joins the other when it comes. */
const OPEN_MS = 4000
const BACKGROUND = '#ffffff' // Excalidraw's dark theme inverts the canvas: white is its near-black

/** 'saved' is in this browser; 'synced', in the account too. 'waiting', 'size' and 'full' are why it isn't there. */
export type BoardStatus = 'loading' | 'failed' | 'saved' | 'saving' | 'unsaved' | 'synced' | 'waiting' | 'size' | 'full'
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

  // Sends an account's board (see below).
  const send = useRef(() => Promise.resolve())
  const sending = useRef<ReturnType<typeof setTimeout>>(undefined)

  useEffect(() => {
    let gone = false
    onStatus('loading')
    // The account's copy first: whoever draws over an old one sees the other device's drawing come in later.
    const fresh = owner === null ? Promise.resolve() : Promise.race([pullBoard(taskId, owner).catch(() => {}), new Promise<void>((r) => setTimeout(r, OPEN_MS))])
    fresh.then(() => loadBoard(taskId)).then(
      (board) => {
        if (gone) return
        setInitial({
          elements: (board?.elements ?? []) as ExcalidrawInitialDataState['elements'],
          files: (board?.files ?? {}) as ExcalidrawInitialDataState['files'],
          appState: { viewBackgroundColor: board?.background ?? BACKGROUND },
          scrollToContent: true,
        })
        if (owner === null) onStatus('saved')
        else void send.current()
      },
      // Never an empty canvas instead: drawing on it would replace the board that couldn't be read.
      () => !gone && onStatus('failed'),
    )
    return () => {
      gone = true
    }
  }, [taskId, owner, onStatus])

  // Sends an account's board and says how it went. The drawing goes on meanwhile: a newer change has its own turn.
  useEffect(() => {
    if (owner === null) return
    let gone = false
    send.current = async () => {
      clearTimeout(sending.current)
      const result = await pushBoard(taskId, owner).catch(() => 'waiting' as const)
      if (!gone && !latest.current) onStatus(result)
    }
    const look = setInterval(() => {
      if (document.visibilityState === 'visible' && !latest.current) void pullBoard(taskId, owner).then(() => send.current(), () => send.current())
    }, LOOK_MS)
    const back = () => void send.current()
    addEventListener('online', back)
    return () => {
      gone = true
      clearInterval(look)
      clearTimeout(sending.current)
      removeEventListener('online', back)
    }
  }, [taskId, owner, onStatus])

  // Saves what is pending, at once: also when the page hides or the board closes, where the timer would never run.
  const flush = useRef(() => Promise.resolve(true))
  // The last save, which may still be on its way when the next one is asked for.
  const saving = useRef(Promise.resolve(true))
  const channel = useRef<BroadcastChannel | null>(null)

  // Another tab, or the account's copy from another device, changed the stored board: show it.
  useEffect(() => {
    const tabs = new BroadcastChannel(BOARD_CHANNEL)
    channel.current = tabs
    const join = async () => {
      // An account's is put together with what is on screen, whatever was still to be saved included.
      const board = await loadBoard(taskId).catch(() => null)
      if (!board || !api.current) return
      const elements = takeIn(api.current.getSceneElementsIncludingDeleted(), board) as ReturnType<ExcalidrawImperativeAPI['getSceneElements']> | null
      const background = board.background ?? BACKGROUND
      if (!elements && (latest.current || api.current.getAppState().viewBackgroundColor === background)) return
      const shown = elements ?? api.current.getSceneElementsIncludingDeleted()
      if (!latest.current) seen.current = versionOf(shown, background)
      api.current.addFiles(Object.values(board.files) as Parameters<ExcalidrawImperativeAPI['addFiles']>[0])
      api.current.updateScene({ elements: shown, ...(!latest.current && { appState: { viewBackgroundColor: background } }), captureUpdate: CaptureUpdateAction.NEVER })
    }
    tabs.onmessage = async (e) => {
      if (e.data !== taskId) return
      if (owner !== null) return join()
      if (latest.current) return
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
  }, [taskId, owner])
  useEffect(() => {
    flush.current = () => {
      clearTimeout(timer.current)
      const board = latest.current
      if (!board) return saving.current
      latest.current = null
      saving.current = saveBoard(taskId, board, owner).then(
        () => {
          channel.current?.postMessage(taskId)
          if (owner === null) {
            if (!latest.current) onStatus('saved')
          } else {
            clearTimeout(sending.current)
            sending.current = setTimeout(() => send.current(), SEND_MS)
          }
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
    // Leaving: what was just drawn is sent at once. If there is no time, it is the first thing the next visit does.
    const now = () => {
      const stored = flush.current()
      if (owner !== null) void stored.then(() => pushBoard(taskId, owner)).catch(() => {})
    }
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
      ...(owner !== null && { gone: Object.fromEntries(elements.filter((el) => el.isDeleted).map((el) => [el.id, el.version])) }),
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
