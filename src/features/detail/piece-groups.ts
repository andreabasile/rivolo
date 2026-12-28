export interface PieceGroup {
  /** 0-1: share of the pieces owned, or availability relative to the best piece */
  level: number
  /** some piece of the group is being downloaded */
  active: boolean
}

/** Spreads the pieces over at most `cells` groups of near-equal size. */
export function groupPieces(data: number[], cells: number, kind: 'state' | 'availability'): PieceGroup[] {
  const count = Math.min(cells, data.length)
  let max = kind === 'state' ? 2 : 1
  if (kind === 'availability') for (const value of data) max = Math.max(max, value)
  return Array.from({ length: count }, (_, i) => {
    const from = Math.floor((i * data.length) / count), to = Math.floor(((i + 1) * data.length) / count)
    let sum = 0, active = false
    for (let p = from; p < to; p++) {
      const value = data[p]!
      if (kind === 'state' && value === 1) active = true
      else sum += value
    }
    return { level: sum / max / (to - from), active }
  })
}
