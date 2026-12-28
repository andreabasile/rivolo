import { ref } from 'vue'
import { sourceFromHash } from './sources'

export interface AddRequest {
  /** one link, magnet or info hash per line */
  urls?: string
  files?: File[]
  /** links with a readable name and, when needed, the search plugin that must fetch them */
  links?: { url: string; downloader?: string; name?: string }[]
}
/** Non-null while the add sheet is open; AddHost.vue renders it. */
export const addRequest = ref<AddRequest | null>(null)
export const openAdd = (request: AddRequest = {}) => (addRequest.value = request)

/** Opens links handed over in the URL (`#download=…` as in the stock WebUI, or `#/?add=…`), then cleans it. */
function takeFromUrl() {
  const urls = sourceFromHash(location.hash)
  if (!urls) return
  history.replaceState(history.state, '', `${location.pathname}${location.search}#/`)
  openAdd({ urls })
}
if (typeof document !== 'undefined') {
  // At import time and in the capture phase: the router would otherwise redirect and lose the link first.
  takeFromUrl()
  addEventListener('popstate', takeFromUrl, true)
}
