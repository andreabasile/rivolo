export interface LogMessage { id: number; timestamp: number; type: number; message: string }
export interface LogPeer { id: number; timestamp: number; ip: string; blocked: boolean; reason: string }

export const levels = [
  { type: 1, name: 'normal' },
  { type: 2, name: 'info' },
  { type: 4, name: 'warning' },
  { type: 8, name: 'critical' },
] as const
export const levelName = (type: number) => levels.find((l) => l.type === type)?.name ?? 'normal'

const has = (text: string, words: string[]) => words.every((word) => text.includes(word))
const split = (query: string) => query.toLowerCase().split(/\s+/).filter(Boolean)

/** Newest first; every word of the query must appear. */
export const filterMessages = (list: LogMessage[], types: number[], query: string) =>
  list.filter((m) => types.includes(m.type) && has(m.message.toLowerCase(), split(query))).reverse()

export const filterPeers = (list: LogPeer[], query: string) =>
  list.filter((p) => has(`${p.ip} ${p.reason}`.toLowerCase(), split(query))).reverse()
