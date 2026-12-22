import { SYNTH_PREFIX } from './synth'

export type ChannelId = 'rain' | 'fire' | 'cafe' | 'wind' | 'keys' | 'water' | 'night' | 'birds' | 'thunder' | 'noise' | 'travel' | 'drone' | 'paper' | 'asmr' | 'migraine' | 'tones' | 'spatial' | 'zen' | 'city' | 'things'
/** Display names live in the i18n dictionaries: `channel.<id>` and `variant.<channel>.<id>`. */
export type Variant = { id: string; src: string }
export type Channel = { id: ChannelId; variants: Variant[] }

const channelOf = (id: ChannelId, variantIds: string[]): Channel => ({
  id,
  variants: variantIds.map((v) => ({ id: v, src: `/sounds/${id}-${v}.mp3` })),
})

/** A channel whose loops are generated in the browser (see synth.ts) instead of downloaded. */
const synthOf = (id: ChannelId, variantIds: string[]): Channel => ({
  id,
  variants: variantIds.map((v) => ({ id: v, src: `${SYNTH_PREFIX}${id}-${v}` })),
})

export const CHANNELS: Channel[] = [
  channelOf('rain', ['suave', 'ventana', 'tormenta', 'tienda', 'chapa']),
  channelOf('fire', ['hoguera', 'chimenea']),
  channelOf('cafe', ['cafeteria', 'biblioteca', 'oficina', 'cowork', 'terraza']),
  channelOf('wind', ['suave', 'bosque']),
  channelOf('keys', ['azul', 'azul2', 'marron', 'marron2', 'rojo']),
  channelOf('water', ['olas', 'arroyo', 'rio', 'fuente', 'cascada']),
  channelOf('night', ['grillos', 'selva', 'buhos', 'ranas']),
  channelOf('birds', ['amanecer', 'primavera']),
  channelOf('thunder', ['lejano']),
  channelOf('noise', ['blanco', 'rosa', 'marron']),
  channelOf('travel', ['tren', 'avion', 'coche', 'barco', 'metro']),
  channelOf('drone', ['cuenco', 'espacio']),
  channelOf('paper', ['lapiz', 'paginas']),
  channelOf('asmr', ['tapping', 'cepillo', 'plastico', 'ronroneo']),
  synthOf('migraine', ['oscuro', 'oleaje', 'zumbido']),
  synthOf('tones', ['alfa', 'theta', 'delta', 'beta', '432', '528']),
  synthOf('spatial', ['orbita', 'campanas', 'vaiven']),
  // The bowl is the drone channel's recording, offered here too: that channel keeps it, so saved mixes don't change.
  { id: 'zen', variants: [{ id: 'cuenco', src: '/sounds/drone-cuenco.mp3' }, ...synthOf('zen', ['gong', 'tingsha', 'campanitas']).variants] },
  channelOf('city', ['noche', 'trafico']),
  channelOf('things', ['reloj', 'ventilador', 'lavadora', 'maquina']),
]

export const CHANNEL_IDS = CHANNELS.map((c) => c.id)

export function channel(id: ChannelId): Channel {
  return CHANNELS.find((c) => c.id === id)!
}

export function nextVariant(id: ChannelId, current: string): string {
  const vs = channel(id).variants
  const i = vs.findIndex((x) => x.id === current)
  return vs[(i + 1) % vs.length].id
}
