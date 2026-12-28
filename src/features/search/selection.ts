export type How = 'toggle' | 'range'

/** Next selection after a click, given the visible ids in order. A range runs from the last toggled row. */
export function pick(order: readonly number[], selected: ReadonlySet<number>, id: number, how: How, anchor?: number): Set<number> {
  const from = anchor === undefined ? -1 : order.indexOf(anchor), to = order.indexOf(id)
  if (how === 'range' && from >= 0) return new Set(order.slice(Math.min(from, to), Math.max(from, to) + 1))
  const next = new Set(selected)
  if (!next.delete(id)) next.add(id)
  return next
}
