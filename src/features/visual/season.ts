/** Christmas season: 1 December to 6 January. */
export function isChristmasSeason(d: Date = new Date()): boolean {
  const m = d.getMonth()
  return m === 11 || (m === 0 && d.getDate() <= 6)
}
