import type { RenameRequest } from './bulk-rename'

export interface RenameFailure extends RenameRequest {
  /** the server's answer; empty when it was not tried or never applied */
  reason: string
}
export interface RenameServer {
  /** Resolves to an error message, or '' when accepted. */
  send: (request: RenameRequest) => Promise<string>
  /** Current paths of these files. */
  paths: (files: number[]) => Promise<string[]>
  sleep: (ms: number) => Promise<unknown>
}

/** About ten seconds. */
const CHECKS = 200

const isApplied = ({ folder, oldPath }: RenameRequest, paths: string[]) =>
  !paths.some((path) => (folder ? path.startsWith(`${oldPath}/`) : path === oldPath))

/**
 * Runs the steps in order. qBittorrent answers before a rename is applied, so each step is checked
 * against the real file list before the next one starts. Nothing runs after a step with a failure.
 */
export async function runRenames(steps: RenameRequest[][], server: RenameServer, onProgress: (done: number) => void = () => {}) {
  const renamed: RenameRequest[] = []
  const failed: RenameFailure[] = []
  let sent = 0
  for (const step of steps) {
    const go = !failed.length
    let pending: RenameRequest[] = []
    for (const request of step) {
      // After three refusals the rest would mostly repeat them.
      const reason = go && failed.length < 3 ? await server.send(request) : undefined
      if (reason === '') pending.push(request)
      else failed.push({ ...request, reason: reason ?? '' })
      onProgress(++sent)
    }
    for (let check = 0; pending.length && check < CHECKS; check++) {
      if (check) await server.sleep(50)
      const files = pending.flatMap((r) => r.files)
      const paths = await server.paths(files).catch(() => null)
      if (!paths) continue
      const current = new Map(files.map((file, i) => [file, paths[i]!]))
      const applied = new Set(pending.filter((r) => isApplied(r, r.files.map((file) => current.get(file)!))))
      renamed.push(...applied)
      pending = pending.filter((r) => !applied.has(r))
    }
    failed.push(...pending.map((r) => ({ ...r, reason: '' })))
  }
  return { renamed, failed }
}
