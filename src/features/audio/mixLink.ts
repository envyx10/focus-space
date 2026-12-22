import { MAX_SCENES, SCENE_NAME_MAX, type Scene } from '@/features/prefs/prefs'
import { CHANNEL_IDS, CHANNELS, type ChannelId } from './channels'

export type Mix = Pick<Scene, 'volumes' | 'variants'>
/** A mix read from a link; `name` is '' when the link brings none. */
export type SharedMix = Mix & { name: string }

/** The channels of a mix that make a sound, in the catalogue's order. */
export const playing = (mix: Mix): ChannelId[] => CHANNEL_IDS.filter((id) => mix.volumes[id] > 0)

/** The link that opens a mix: `/?mix=rain.ventana:45,fire.chimenea:20&name=Rainy%20night`. Only what plays is in it. */
export function formatMix(mix: Mix, name = '', origin = location.origin): string {
  const channels = playing(mix).map((id) => `${id}.${mix.variants[id]}:${Math.max(1, Math.round(mix.volumes[id] * 100))}`)
  // URLSearchParams and not encodeURIComponent, which throws on half an emoji (a name cut at its maximum length).
  const query = name ? `&${new URLSearchParams({ name }).toString().replaceAll('+', '%20')}` : ''
  return `${origin}/?mix=${channels.join(',')}${query}`
}

/** The start of `text`, at most `max` long: cut between characters, so never through an emoji. */
function cut(text: string, max: number): string {
  let out = ''
  for (const ch of text) {
    if (out.length + ch.length > max) break
    out += ch
  }
  return out.trim()
}

/** A name from outside: one line, no control or text-direction characters, and no longer than a saved mix's. */
function cleanName(raw: string): string {
  const text = raw.replace(/[\p{Cc}\u2028\u2029]+/gu, ' ').replace(/[\u200e\u200f\u202a-\u202e\u2066-\u2069]/g, '')
  return cut(text.trim(), SCENE_NAME_MAX)
}

/**
 * The mix in an address's query, or null when it brings nothing that can play. It comes from outside: channels and
 * recordings that don't exist are skipped, and volumes are kept within 0–100.
 */
export function parseMix(search: string): SharedMix | null {
  const params = new URLSearchParams(search)
  const volumes = Object.fromEntries(CHANNEL_IDS.map((id) => [id, 0])) as Mix['volumes']
  const variants = Object.fromEntries(CHANNELS.map((c) => [c.id, c.variants[0].id])) as Mix['variants']
  for (const part of (params.get('mix') ?? '').split(',')) {
    const [, id, variant, volume] = /^(\w+)\.(\w+):(-?\d+(?:\.\d+)?)$/.exec(part.trim()) ?? []
    const ch = CHANNELS.find((c) => c.id === id)
    if (!ch || !ch.variants.some((v) => v.id === variant)) continue
    volumes[ch.id] = Math.min(100, Math.max(0, Math.round(Number(volume)))) / 100
    variants[ch.id] = variant
  }
  const mix = { volumes, variants, name: cleanName(params.get('name') ?? '') }
  return playing(mix).length > 0 ? mix : null
}

/** `name`, or "name 2", "name 3"… when a saved mix already has it: saving a shared mix never replaces one of yours. */
export function freeName(name: string, scenes: Scene[]): string {
  const taken = new Set(scenes.map((s) => s.name))
  let out = name
  for (let n = 2; taken.has(out) && n <= MAX_SCENES + 1; n++) out = `${cut(name, SCENE_NAME_MAX - 2)} ${n}`
  return out
}

let received: SharedMix | null | undefined
/** Whether this page was opened through a link with a mix that can play. */
export const cameWithMix = (): boolean => (received === undefined ? parseMix(location.search) : received) !== null

/**
 * The mix this page was opened with. Read once per page load and then taken out of the address, so a reload doesn't
 * offer it again; it stays here until answered, so a remount does.
 */
export function receivedMix(): SharedMix | null {
  if (received !== undefined) return received
  received = parseMix(location.search)
  const params = new URLSearchParams(location.search)
  if (params.has('mix')) {
    params.delete('mix')
    params.delete('name')
    const query = params.toString()
    history.replaceState(history.state, '', `${location.pathname}${query ? `?${query}` : ''}${location.hash}`)
  }
  return received
}
export const dismissMix = (): void => void (received = null)
/** Forgets what was read, as a page load does (tests). */
export const resetReceivedMix = (): void => void (received = undefined)
