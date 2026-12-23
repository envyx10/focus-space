import { memo, useEffect, useRef, useState, type RefObject } from 'react'
import { CaptureUpdateAction, Excalidraw, exportToBlob, getSceneVersion, MainMenu } from '@excalidraw/excalidraw'
import '@excalidraw/excalidraw/index.css'
import './board-theme.css'
import type { ExcalidrawImperativeAPI, ExcalidrawInitialDataState, ExcalidrawProps } from '@excalidraw/excalidraw/types'
import { saveImage } from '@/features/tasks/editor/imageStore'
import { useT, type Lang } from '@/i18n'
import { outlive, takeIn } from './boardMerge'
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

/** 'saved' is in this browser; 'synced', in the account too. The rest after it are why it isn't there. */
export type BoardStatus = 'loading' | 'failed' | 'saved' | 'saving' | 'unsaved' | 'synced' | 'waiting' | 'size' | 'account-full' | 'full'
/** What the header around the canvas can ask of it. */
export type BoardHandle = {
  /** Stores a picture of the board and returns its address for a description, or null with nothing drawn. */
  picture: () => Promise<string | null>
  /** Stores what is pending now; false if the browser refused. */
  save: () => Promise<boolean>
  /** Whether Escape has something of the canvas's to drop first: a tool, a selection, a text being written, a menu. */
  busy: () => boolean
  /** Drops the selection, and says whether there was one. */
  deselect: () => boolean
}

export type CanvasProps = { taskId: string; owner: Owner; lang: Lang; onStatus: (s: BoardStatus) => void; handleRef: RefObject<BoardHandle | null> }

// What Excalidraw's own Escape closes or drops, by its name in the app state.
const ESCAPE_TAKERS = ['editingTextElement', 'newElement', 'multiElement', 'editingLinearElement', 'openDialog', 'openMenu', 'openPopup', 'openSidebar', 'contextMenu', 'showHyperlinkPopup']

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
  // An account's board: the elements on the canvas the last time, and those deleted from it, each at its version. Some
  // go without being marked deleted (a drawing dropped in replaces all of it).
  const scene = useRef(new Map<string, number>())
  const gone = useRef<Record<string, number>>({})
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined)

  // Sends an account's board (see below).
  const send = useRef(() => Promise.resolve())
  const sending = useRef<ReturnType<typeof setTimeout>>(undefined)

  useEffect(() => {
    let left = false
    onStatus('loading')
    // The account's copy first: whoever draws over an old one sees the other device's drawing come in later.
    const fresh = owner === null ? Promise.resolve() : Promise.race([pullBoard(taskId, owner).catch(() => {}), new Promise<void>((r) => setTimeout(r, OPEN_MS))])
    fresh.then(() => loadBoard(taskId)).then(
      (board) => {
        if (left) return
        gone.current = { ...board?.gone }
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
      () => !left && onStatus('failed'),
    )
    return () => {
      left = true
    }
  }, [taskId, owner, onStatus])

  // Sends an account's board and says how it went. The drawing goes on meanwhile: a newer change has its own turn.
  useEffect(() => {
    if (owner === null) return
    let left = false
    send.current = async () => {
      clearTimeout(sending.current)
      const result = await pushBoard(taskId, owner).catch(() => 'waiting' as const)
      if (!left && !latest.current) onStatus(result)
    }
    const look = setInterval(() => {
      if (document.visibilityState === 'visible' && !latest.current) void pullBoard(taskId, owner).then(() => send.current(), () => send.current())
    }, LOOK_MS)
    const back = () => void send.current()
    addEventListener('online', back)
    return () => {
      left = true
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
      const elements = takeIn(api.current.getSceneElementsIncludingDeleted(), board, gone.current) as ReturnType<ExcalidrawImperativeAPI['getSceneElements']> | null
      for (const [id, v] of Object.entries(board.gone ?? {})) gone.current[id] = Math.max(gone.current[id] ?? 0, v)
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

  /** Notes what left the canvas. False if something is back at a version it was deleted in: raised, it comes again. */
  const follow = (elements: Parameters<NonNullable<ExcalidrawProps['onChange']>>[0]): boolean => {
    const now = new Map(elements.map((el) => [el.id as string, el.version]))
    for (const [id, version] of scene.current) if (!now.has(id)) gone.current[id] = Math.max(gone.current[id] ?? 0, version)
    scene.current = now
    const raised = outlive(elements, gone.current) as typeof elements
    if (raised.some((el, i) => el !== elements[i])) {
      // Not from inside Excalidraw's own update.
      queueMicrotask(() => api.current?.updateScene({ elements: raised, captureUpdate: CaptureUpdateAction.NEVER }))
      return false
    }
    for (const el of elements) {
      if (el.isDeleted) gone.current[el.id] = Math.max(gone.current[el.id] ?? 0, el.version)
      else delete gone.current[el.id]
    }
    return true
  }

  const onChange: ExcalidrawProps['onChange'] = (elements, appState, files) => {
    if (owner !== null && !follow(elements)) return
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
      ...(owner !== null && { gone: { ...gone.current } }),
    }
    onStatus('saving')
    clearTimeout(timer.current)
    timer.current = setTimeout(() => flush.current(), SAVE_MS)
  }

  useEffect(() => {
    handleRef.current = {
      save: () => flush.current(),
      busy() {
        const s = api.current?.getAppState() as Record<string, unknown> | undefined
        if (!s) return false
        const tool = (s.activeTool as { type?: string } | undefined)?.type
        return (tool !== undefined && tool !== 'selection') || ESCAPE_TAKERS.some((k) => !!s[k])
      },
      deselect() {
        const s = api.current?.getAppState()
        if (!s || !Object.keys(s.selectedElementIds ?? {}).length) return false
        api.current?.updateScene({ appState: { selectedElementIds: {}, selectedGroupIds: {} } })
        return true
      },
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
