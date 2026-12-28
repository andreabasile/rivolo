import { reactive, watch } from 'vue'
import type { SortKey } from './results'

const KEY = 'qbit-minimal-search'
const defaults = { sort: 'nbSeeders' as SortKey, desc: true, namesOnly: false }

function load(): Partial<typeof defaults> {
  try {
    return JSON.parse(localStorage.getItem(KEY) ?? '{}')
  } catch {
    return {}
  }
}

/** Remembered on this device. */
export const searchPrefs = reactive({ ...defaults, ...load() })
watch(searchPrefs, () => localStorage.setItem(KEY, JSON.stringify(searchPrefs)))
