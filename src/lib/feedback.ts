import { reactive, ref } from 'vue'
import { ApiError } from './api'
import { t } from './i18n'

interface Toast { id: number; text: string; error: boolean; action?: { label: string; run: () => void } }
export const toasts = ref<Toast[]>([])
let nextId = 0

export function toast(text: string, options: { error?: boolean; action?: Toast['action'] } = {}) {
  const id = nextId++
  toasts.value.push({ id, text, error: !!options.error, action: options.action })
  setTimeout(() => dismiss(id), options.error || options.action ? 7000 : 3000)
}
export const dismiss = (id: number) => (toasts.value = toasts.value.filter((x) => x.id !== id))

/** Runs a mutation, reporting failures as a toast. Returns whether it succeeded. */
export async function attempt(run: () => Promise<unknown>, success?: string): Promise<boolean> {
  try {
    await run()
    if (success) toast(success)
    return true
  } catch (e) {
    toast(e instanceof ApiError ? e.message : t('common.networkError'), { error: true })
    return false
  }
}

interface Ask {
  title: string; text?: string; confirm: string; danger?: boolean
  /** makes it a text prompt */
  input?: { label: string; value?: string; placeholder?: string; multiline?: boolean; type?: string }
  /** optional checkbox; `remember` adds a second one, shown while the choice differs from the `saved` one */
  check?: { label: string; value?: boolean; remember?: { label: string; saved: boolean } }
}
export interface Answer { value: string; checked: boolean; remember: boolean }
export const pending = reactive<{ ask: Ask | null; resolve: (a: Answer | null) => void }>({ ask: null, resolve: () => {} })

/** Confirm or prompt dialog. Resolves to null when cancelled. */
export function ask(options: Ask): Promise<Answer | null> {
  pending.resolve(null)
  return new Promise((resolve) => {
    pending.ask = options
    pending.resolve = (answer) => {
      pending.ask = null
      pending.resolve = () => {}
      resolve(answer)
    }
  })
}

export async function copy(text: string) {
  let copied = true
  try {
    await navigator.clipboard.writeText(text)
  } catch {
    // The clipboard API needs HTTPS; most installs are plain HTTP on a LAN.
    const area = Object.assign(document.createElement('textarea'), { value: text })
    // Only the topmost modal dialog can take focus.
    const host = [...document.querySelectorAll('dialog[open]')].at(-1) ?? document.body
    host.append(area)
    area.select()
    copied = document.execCommand('copy')
    area.remove()
  }
  toast(t(copied ? 'common.copied' : 'common.copyFailed'), { error: !copied })
}
