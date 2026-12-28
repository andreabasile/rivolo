import type { Router } from 'vue-router'

/** Close requests of the open sheets, topmost last. */
export const openSheets: (() => void)[] = []

/** Makes the browser's back button close the topmost sheet instead of leaving the page under it. */
export function closeSheetsOnBack(router: Router) {
  let popped = false
  router.options.history.listen((_to, _from, info) => (popped = info.type === 'pop'))
  router.beforeEach(() => {
    const back = popped
    popped = false
    if (!back || !openSheets.length) return
    openSheets.at(-1)!()
    return false
  })
}
