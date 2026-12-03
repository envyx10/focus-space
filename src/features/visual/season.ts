import { STATIONS } from '@/features/lofi/useYouTubeLofi'

/** Whether the radio has the Christmas special (its stations carry `xmas`): the greeting and hints only mention it then. */
export const HAS_XMAS_RADIO = STATIONS.some((s) => 'xmas' in s)

/** Christmas season: 1 December to 6 January. */
export function isChristmasSeason(d: Date = new Date()): boolean {
  const m = d.getMonth()
  return m === 11 || (m === 0 && d.getDate() <= 6)
}
