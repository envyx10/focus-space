import { newId } from '@/shared/lib/id'
import { mediaUrl, refusal, refusedLately, sendMedia, type Refused } from './mediaApi'

/**
 * Images pasted or dropped into a task description. They live in this browser's IndexedDB, not in the description:
 * the description (Markdown, kept in localStorage and capped at MAX_DESC) only holds `fs-img:<id>`, so a few
 * screenshots never fill the storage the tasks share. Each image is scaled down and re-encoded first.
 * An account's also go to the server, and come from there to the browsers that don't have them.
 */

export const IMAGE_SCHEME = 'fs-img:'
const DB = 'focus-space-images'
const STORE = 'images'
/** Whose each image is: an account's id, or null when pasted signed out. None: from before this was kept. */
const OWNERS = 'owners'
/** Longest side kept: enough for a screenshot to stay legible in the description column. */
const MAX_SIDE = 1600

function open(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB, 2)
    req.onupgradeneeded = (e) => {
      if (e.oldVersion < 1) req.result.createObjectStore(STORE)
      req.result.createObjectStore(OWNERS)
    }
    req.onsuccess = () => resolve(req.result)
    req.onerror = () => reject(req.error)
  })
}

async function run<T>(mode: IDBTransactionMode, fn: (images: IDBObjectStore, owners: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const db = await open()
  try {
    return await new Promise<T>((resolve, reject) => {
      const tx = db.transaction([STORE, OWNERS], mode)
      const req = fn(tx.objectStore(STORE), tx.objectStore(OWNERS))
      // "complete", not the request's success: a full disk fails the transaction after the request went well.
      tx.oncomplete = () => resolve(req.result)
      tx.onabort = () => reject(tx.error)
      tx.onerror = () => reject(tx.error)
    })
  } finally {
    db.close()
  }
}

/** The image, scaled so its longest side is at most MAX_SIDE, as WebP (PNG where the browser can't encode WebP). */
async function shrink(file: Blob): Promise<Blob> {
  const bitmap = await createImageBitmap(file)
  const scale = Math.min(1, MAX_SIDE / Math.max(bitmap.width, bitmap.height))
  const canvas = document.createElement('canvas')
  canvas.width = Math.round(bitmap.width * scale)
  canvas.height = Math.round(bitmap.height * scale)
  canvas.getContext('2d')?.drawImage(bitmap, 0, 0, canvas.width, canvas.height)
  bitmap.close()
  const out = await new Promise<Blob | null>((r) => canvas.toBlob(r, 'image/webp', 0.85))
  return out ?? file
}

let owner: string | null = null
/** Whose tasks are on screen: the images pasted from now on are theirs. */
export const setImageOwner = (id: string | null): void => void (owner = id)

/** Stores an image and returns the `fs-img:` address to put in the description. */
export async function saveImage(file: Blob): Promise<string> {
  const id = newId()
  const blob = await shrink(file).catch(() => file)
  const whose = owner
  await run('readwrite', (images, owners) => (images.put(blob, id), owners.put(whose, id)))
  // Not waited for. If it doesn't get there now, useMediaSync sends it later.
  if (whose !== null) void sendImage(whose, id).catch(() => {})
  return `${IMAGE_SCHEME}${id}`
}

/** The ids of the images kept here. */
export const storedImages = async (): Promise<string[]> => (await run<IDBValidKey[]>('readonly', (s) => s.getAllKeys())).map(String)

/** Sends an image to its owner's account. Says why if the server won't keep it; throws when it can't be reached. */
export async function sendImage(who: string, id: string): Promise<'synced' | Refused> {
  const before = refusedLately(`${who} ${id}`)
  if (before) return before
  const blob = await run<Blob | undefined>('readonly', (s) => s.get(id))
  if (!blob) return 'synced'
  const res = await sendMedia(who, mediaUrl('image', id), blob)
  const why = await refusal(res, `${who} ${id}`)
  if (why) return why
  if (!res.ok) throw new Error(`HTTP ${res.status}`)
  return 'synced'
}

/** A page of notes may show dozens of images: a few are asked for at a time. */
const AT_ONCE = 4
let asking = 0
const queue: (() => void)[] = []
async function inTurn<T>(work: () => Promise<T>): Promise<T> {
  if (asking >= AT_ONCE) await new Promise<void>((go) => queue.push(go))
  else asking++
  try {
    return await work()
  } finally {
    const next = queue.shift()
    if (next) next()
    else asking--
  }
}

const TYPES: [string, string][] = [['\x89PNG', 'image/png'], ['\xff\xd8\xff', 'image/jpeg'], ['RIFF', 'image/webp']]

/** An image of the account's this browser doesn't have, from the server; kept here for the next time. */
async function fetchImage(id: string): Promise<Blob | undefined> {
  const who = owner
  if (who === null) return undefined
  let res = await inTurn(() => sendMedia(who, mediaUrl('image', id)))
  // Too many at once is not "there is none".
  for (let i = 1; res.status === 429 && i <= 4; i++) {
    await new Promise((r) => setTimeout(r, i * 5000))
    res = await inTurn(() => sendMedia(who, mediaUrl('image', id)))
  }
  if (!res.ok) return undefined
  const bytes = await res.arrayBuffer()
  const start = String.fromCharCode(...new Uint8Array(bytes.slice(0, 4)))
  const type = TYPES.find(([magic]) => start.startsWith(magic))?.[1]
  if (!type) return undefined
  const blob = new Blob([bytes], { type })
  // A full disk only means it is asked for again.
  await run('readwrite', (images, owners) => (images.put(blob, id), owners.put(who, id))).catch(() => {})
  return blob
}

const cache = new Map<string, Promise<string | null>>()

/**
 * What an `<img>` can show for a description image: a data: URL (the CSP allows data: images, not blob:), or null
 * when neither this browser nor the account has it, or the server can't be reached. Other addresses
 * (https images in Markdown) are returned as they are.
 */
export function resolveImage(src: string): Promise<string | null> {
  if (!src.startsWith(IMAGE_SCHEME)) return Promise.resolve(src)
  let hit = cache.get(src)
  if (!hit) {
    const id = src.slice(IMAGE_SCHEME.length)
    hit = run<Blob | undefined>('readonly', (s) => s.get(id))
      .then((blob) => blob ?? fetchImage(id))
      .then(
        (blob) =>
          blob
            ? new Promise<string>((resolve, reject) => {
                const reader = new FileReader()
                reader.onload = () => resolve(reader.result as string)
                reader.onerror = () => reject(reader.error)
                reader.readAsDataURL(blob)
              })
            : null,
      )
      .catch(() => null)
    cache.set(src, hit)
    // Only a found image stays cached: a miss (or a read that failed for a moment) is asked again next time.
    void hit.then((url) => url === null && cache.delete(src))
  }
  return hit
}

/** Every `fs-img:` id a text mentions. */
const IDS = /fs-img:([0-9a-f-]{36})/g
export const imageIds = (text: string): string[] => [...text.matchAll(IDS)].map((m) => m[1]!)

/**
 * Deletes from this browser the images no description mentions any more (taken out of one, or their task deleted); the
 * server clears its own copies, later.
 * Run once the task list of `who` has loaded, with every description in it; ids still in use are never touched, nor
 * another account's images, which may not have been sent yet. One of unknown owner is only deleted signed out.
 */
export async function pruneImages(descriptions: string[], who: string | null = null): Promise<void> {
  const used = new Set(descriptions.flatMap(imageIds))
  const keys = await run<IDBValidKey[]>('readonly', (s) => s.getAllKeys())
  for (const key of keys) {
    if (typeof key !== 'string') continue
    const whose = await run<string | null | undefined>('readonly', (_, owners) => owners.get(key))
    if (used.has(key)) {
      if (whose !== who) await run('readwrite', (_, owners) => owners.put(who, key))
    } else if (whose === who || whose === null || (whose === undefined && who === null)) {
      await run('readwrite', (images, owners) => (owners.delete(key), images.delete(key)))
    }
  }
}

/** Deletes the images of an account that no longer exists, and only those. */
export async function dropImagesOf(who: string): Promise<void> {
  for (const key of await run<IDBValidKey[]>('readonly', (s) => s.getAllKeys())) {
    const whose = await run<string | null | undefined>('readonly', (_, owners) => owners.get(key))
    if (whose === who) await run('readwrite', (images, owners) => (owners.delete(key), images.delete(key)))
  }
}

/**
 * A stored image in Markdown, `![name](fs-img:<id>)` (only that id when given). The name may hold escaped brackets
 * (`captura \[1\].png`), so it is read as "an escaped character or anything but ] and \".
 */
const imageMarkdown = (id = '[0-9a-f-]{36}') => new RegExp(`!\\[((?:\\\\.|[^\\]\\\\])*)\\]\\(${IMAGE_SCHEME}${id}\\)`, 'g')

/** "[word: name]" for an image that can't be shown, with the name's Markdown escapes taken out. */
const asNote = (word: string) => (_m: string, alt: string) => {
  const name = alt.replace(/\\(.)/g, '$1')
  return `[${word}${name ? `: ${name}` : ''}]`
}

/**
 * For a web page export: each stored image becomes the image itself (a data: URL). One this browser doesn't have
 * becomes "[word: name]" instead of a broken image.
 */
export async function inlineImages(markdown: string, word: string): Promise<string> {
  let out = markdown
  for (const id of new Set(imageIds(markdown))) {
    const url = await resolveImage(`${IMAGE_SCHEME}${id}`)
    out = url ? out.replaceAll(`${IMAGE_SCHEME}${id}`, url) : out.replace(imageMarkdown(id), asNote(word))
  }
  return out
}

/** For a Word export (plain paragraphs): an image becomes "[Imagen: name]" instead of an address nobody can open. */
export const imagesAsText = (markdown: string, word: string): string => markdown.replace(imageMarkdown(), asNote(word))
