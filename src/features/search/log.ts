import { get } from '@/lib/api'

export interface LogEntry { id: number; message: string; /** 1 normal, 2 info, 4 warning, 8 critical */ type: number }
let latest = -1

/** Several search endpoints answer "ok" at once and report the outcome only in qBittorrent's log. */
export async function logAfter(id: number): Promise<LogEntry[]> {
  const entries = await get<LogEntry[]>('log/main', { last_known_id: id })
  for (const entry of entries) latest = Math.max(latest, entry.id)
  return entries
}

/** Position in the log to pass to logAfter() later. */
export async function logMark() {
  await logAfter(latest)
  return latest
}

export const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))

/** Runs `check` every second until it returns something, at most `seconds` times. */
export async function poll<T>(seconds: number, check: () => Promise<T | undefined>): Promise<T | undefined> {
  for (let i = 0; i < seconds; i++) {
    const found = await check()
    if (found !== undefined) return found
    await sleep(1000)
  }
}
