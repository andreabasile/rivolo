import { reactive, watch, watchEffect } from 'vue'

const KEY = 'qbit-minimal'
const defaults = {
  theme: 'auto' as 'auto' | 'light' | 'dark',
  lang: 'auto' as 'auto' | 'en' | 'it',
  sort: 'added_on',
  sortDesc: true,
  /** visible desktop table columns; empty = defaults of the table */
  columns: [] as string[],
  columnWidths: {} as Record<string, number>,
  speedInTitle: true,
  showSearch: true,
  showRss: true,
  showLog: true,
}
export type UiPrefs = typeof defaults

function load(): Partial<UiPrefs> {
  try {
    return JSON.parse(localStorage.getItem(KEY) ?? '{}')
  } catch {
    return {}
  }
}

/** Per-device interface preferences. */
export const ui = reactive<UiPrefs>({ ...defaults, ...(typeof localStorage === 'undefined' ? {} : load()) })

if (typeof document !== 'undefined') {
  watch(ui, () => localStorage.setItem(KEY, JSON.stringify(ui)), { deep: true })
  const system = matchMedia('(prefers-color-scheme: dark)')
  const apply = () => {
    document.documentElement.dataset.theme = ui.theme === 'auto' ? (system.matches ? 'dark' : 'light') : ui.theme
  }
  watchEffect(apply)
  system.addEventListener('change', apply)
}
