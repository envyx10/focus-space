import { channel, CHANNEL_IDS, CHANNELS, type ChannelId } from '@/features/audio/channels'
import { DEFAULT_BREATH, parseBreath, type BreathPrefs } from '@/features/break/setup'
import { CHIMES, type Chime } from '@/features/timer/alerts'
import { TYPEFACES } from '@/features/visual/typefaces'
import { parsePodcastUrl } from '@/features/podcast/podcastUrl'
import { isRecord, readJSON, writeJSON } from '@/shared/lib/storage'
import { DEFAULT_ACCENT, isHex, OLD_DEFAULT_ACCENT } from './accent'

export const PREFS_KEY = 'focus-space:prefs'

export const TEXT_SCALES = ['m', 'l', 'xl'] as const
export type TextScale = (typeof TEXT_SCALES)[number]
/** How much each text size scales each shell: desktop zooms the whole grid, phones scale their type (--m-ts). */
export const TEXT_ZOOM: Record<'desktop' | 'mobile', Record<TextScale, number>> = {
  desktop: { m: 1, l: 1.15, xl: 1.3 },
  mobile: { m: 1, l: 1.12, xl: 1.25 },
}

/** A named ambient mix the user can come back to. */
export type Scene = { name: string; volumes: Record<ChannelId, number>; variants: Record<ChannelId, string> }
export const MAX_SCENES = 8
export const SCENE_NAME_MAX = 24

/** The mixer shows a fixed number of squares; the user picks which channel sits in each. */
export const SLOT_COUNT = 5
export const DEFAULT_SLOTS: ChannelId[] = ['rain', 'fire', 'cafe', 'wind', 'keys']

/** Puts `id` in slot `i`; if it already sat in another slot, the two swap so no channel shows twice. */
export function replaceSlot(slots: ChannelId[], i: number, id: ChannelId): ChannelId[] {
  const out = [...slots]
  const j = out.indexOf(id)
  if (j !== -1) out[j] = out[i]
  out[i] = id
  return out
}

/** Moves slot `from` to position `to`, shifting the ones in between. */
export function moveSlot(slots: ChannelId[], from: number, to: number): ChannelId[] {
  if (to < 0 || to >= slots.length || from === to) return slots
  const out = [...slots]
  out.splice(to, 0, ...out.splice(from, 1))
  return out
}

export type Prefs = {
  /** 2 since violet became the default accent: see loadPrefs. */
  v: 2
  volumes: Record<ChannelId, number>
  variants: Record<ChannelId, string>
  lofiVolume: number
  font: string
  /** Volume of the end-of-phase chime; 0 turns it off. */
  chimeVolume: number
  chimeSound: Chime
  /** Browser notification when a phase ends (asks permission only when switched on). */
  notify: boolean
  /** Shows the weather, which needs the location. */
  weather: boolean
  /** The single-key shortcuts; off, a voice dictated or a stray key does nothing. */
  keys: boolean
  /** Offers the breathing game during Pomodoro breaks. */
  breakGame: boolean
  /** The breathing guide: technique, length, tone and vibration. */
  breath: BreathPrefs
  /** Hides the particle sphere and the grain for a quieter screen. */
  calm: boolean
  /** Christmas decorations (snow, tree, hat) in season; the Christmas radio is not affected. */
  xmas: boolean
  /** Mutes every sound without touching the saved mix. */
  muted: boolean
  textScale: TextScale
  /** Highlight colour, #rrggbb. */
  accent: string
  lofiStation: number
  /** The pasted podcast link ('' when none); re-validated on load. */
  podcastUrl: string
  scenes: Scene[]
  /** Channels shown in the mixer, in order. */
  slots: ChannelId[]
}

export const DEFAULT_PREFS: Prefs = {
  v: 2,
  volumes: Object.fromEntries(CHANNEL_IDS.map((id) => [id, 0])) as Record<ChannelId, number>,
  variants: { ...(Object.fromEntries(CHANNELS.map((c) => [c.id, c.variants[0].id])) as Record<ChannelId, string>), keys: 'marron' },
  lofiVolume: 0.6,
  font: 'mono',
  chimeVolume: 0.4,
  chimeSound: 'campana',
  notify: false,
  weather: false,
  keys: true,
  breakGame: true,
  breath: DEFAULT_BREATH,
  calm: false,
  xmas: true,
  muted: false,
  textScale: 'm',
  accent: DEFAULT_ACCENT,
  lofiStation: 0,
  podcastUrl: '',
  scenes: [],
  slots: DEFAULT_SLOTS,
}

const isVolume = (x: unknown): x is number => typeof x === 'number' && x >= 0 && x <= 1

function parseMix(vols: unknown, vars: unknown) {
  const v = isRecord(vols) ? vols : {}
  const w = isRecord(vars) ? vars : {}
  const volumes = { ...DEFAULT_PREFS.volumes }
  const variants = { ...DEFAULT_PREFS.variants }
  for (const id of CHANNEL_IDS) {
    if (isVolume(v[id])) volumes[id] = v[id]
    if (channel(id).variants.some((x) => x.id === w[id])) variants[id] = w[id] as string
  }
  return { volumes, variants }
}

function parseSlots(raw: unknown): ChannelId[] {
  if (!Array.isArray(raw)) return DEFAULT_SLOTS
  const ids = [...new Set(raw.filter((x): x is ChannelId => CHANNEL_IDS.includes(x as ChannelId)))]
  // Top up with defaults so a short or stale list still fills every square.
  for (const d of [...DEFAULT_SLOTS, ...CHANNEL_IDS]) if (ids.length < SLOT_COUNT && !ids.includes(d)) ids.push(d)
  return ids.slice(0, SLOT_COUNT)
}

function parseScenes(raw: unknown): Scene[] {
  if (!Array.isArray(raw)) return []
  const out: Scene[] = []
  for (const s of raw) {
    if (!isRecord(s) || typeof s.name !== 'string' || !s.name.trim()) continue
    out.push({ name: s.name.trim().slice(0, SCENE_NAME_MAX), ...parseMix(s.volumes, s.variants) })
    if (out.length >= MAX_SCENES) break
  }
  return out
}

/**
 * Every save writes the whole object, so anyone who opened the app before 1.0 has the old default (orange) stored
 * as if they had chosen it. Prefs older than v2 holding exactly that colour get the new default instead.
 */
function parseAccent(accent: unknown, v: unknown): string {
  if (!isHex(accent)) return DEFAULT_ACCENT
  const hex = accent.toLowerCase()
  return v !== 2 && hex === OLD_DEFAULT_ACCENT ? DEFAULT_ACCENT : hex
}

export function loadPrefs(): Prefs {
  return parsePrefs(readJSON(PREFS_KEY))
}

/** Stored prefs (this browser's, or an account's) checked field by field: anything missing or wrong gets the default. */
export function parsePrefs(raw: unknown): Prefs {
  const r = isRecord(raw) ? raw : {}
  return {
    v: 2,
    ...parseMix(r.volumes, r.variants),
    lofiVolume: isVolume(r.lofiVolume) ? r.lofiVolume : DEFAULT_PREFS.lofiVolume,
    font: TYPEFACES.some((t) => t.id === r.font) ? (r.font as string) : DEFAULT_PREFS.font,
    chimeVolume: isVolume(r.chimeVolume) ? r.chimeVolume : DEFAULT_PREFS.chimeVolume,
    chimeSound: CHIMES.includes(r.chimeSound as Chime) ? (r.chimeSound as Chime) : DEFAULT_PREFS.chimeSound,
    notify: r.notify === true,
    weather: r.weather === true,
    keys: r.keys !== false,
    breakGame: r.breakGame !== false,
    breath: parseBreath(r.breath),
    calm: r.calm === true,
    xmas: r.xmas !== false,
    muted: r.muted === true,
    textScale: TEXT_SCALES.includes(r.textScale as TextScale) ? (r.textScale as TextScale) : DEFAULT_PREFS.textScale,
    accent: parseAccent(r.accent, r.v),
    lofiStation: Number.isInteger(r.lofiStation) && (r.lofiStation as number) >= 0 ? (r.lofiStation as number) : 0,
    podcastUrl: typeof r.podcastUrl === 'string' && parsePodcastUrl(r.podcastUrl) ? r.podcastUrl : '',
    scenes: parseScenes(r.scenes),
    slots: parseSlots(r.slots),
  }
}

export function savePrefs(p: Prefs): void {
  writeJSON(PREFS_KEY, p)
}

/**
 * What stays with each device: what plays right now, and what needs a permission each browser gives (notifications,
 * location). An
 * account carries the other settings and the saved mixes.
 */
export const DEVICE_ONLY = ['volumes', 'variants', 'muted', 'notify', 'weather'] as const

/** Prefs as an account keeps them: everything but what stays with the device. */
export function accountPrefs(p: Prefs): Omit<Prefs, (typeof DEVICE_ONLY)[number]> {
  const { volumes: _v, variants: _w, muted: _m, notify: _n, weather: _l, ...rest } = p
  return rest
}

/** Whether two sets of prefs only differ, if at all, in the live sound. */
export const samePrefs = (a: Prefs, b: Prefs): boolean => JSON.stringify(accountPrefs(parsePrefs(a))) === JSON.stringify(accountPrefs(parsePrefs(b)))

/**
 * `theirs` with what changed here (`mine`, since `base`) on top: another device changed the account meanwhile, and neither
 * side's settings or mixes may cost the other's.
 */
export function mergePrefs(base: Prefs, mine: Prefs, theirs: Prefs): Prefs {
  const differ = (a: unknown, b: unknown) => JSON.stringify(a) !== JSON.stringify(b)
  const changed = Object.fromEntries(Object.entries(mine).filter(([k, v]) => k !== 'scenes' && differ(v, base[k as keyof Prefs])))
  const before = new Map(base.scenes.map((s) => [s.name, s]))
  const here = new Map(mine.scenes.map((s) => [s.name, s]))
  const kept = theirs.scenes.filter((s) => here.has(s.name) || !before.has(s.name)) // deleted here: gone
  const scenes = kept.map((s) => {
    const own = here.get(s.name)
    return own && differ(own, before.get(s.name)) ? own : s
  })
  const names = new Set(theirs.scenes.map((s) => s.name))
  const added = mine.scenes.filter((s) => !names.has(s.name) && differ(s, before.get(s.name)))
  return { ...theirs, ...changed, scenes: [...scenes, ...added].slice(0, MAX_SCENES) }
}

/** The account's mixes first, then this browser's that it lacks (by name), up to MAX_SCENES: no saved mix is lost. */
export function mergeScenes(account: Scene[], local: Scene[]): Scene[] {
  const names = new Set(account.map((s) => s.name))
  return [...account, ...local.filter((s) => !names.has(s.name))].slice(0, MAX_SCENES)
}
