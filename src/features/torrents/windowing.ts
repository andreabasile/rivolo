import { computed, nextTick, onBeforeUnmount, onMounted, shallowRef, watch, type Ref } from 'vue'

const OVERSCAN = 400

/** Index of the row containing y, given cumulative offsets (offsets[i] = top of row i). */
export function rowAt(offsets: number[], y: number): number {
  let low = 0, high = offsets.length - 1
  while (low < high) {
    const mid = (low + high + 1) >> 1
    if (offsets[mid]! <= y) low = mid
    else high = mid - 1
  }
  return low
}

/**
 * Renders only the rows near the viewport. Heights must be known upfront and `body` must be the element that
 * holds the rows; it can scroll with the page or inside `scroller`.
 */
export function useWindowing(body: Ref<HTMLElement | null>, heights: () => number[], scroller?: Ref<HTMLElement | null>) {
  const offsets = computed(() => {
    const out = [0]
    for (const h of heights()) out.push(out[out.length - 1]! + h)
    return out
  })
  const view = shallowRef({ top: 0, bottom: 900 })
  function measure() {
    if (!body.value) return
    const frame = scroller?.value?.getBoundingClientRect() ?? { top: 0, height: innerHeight }
    const top = frame.top - body.value.getBoundingClientRect().top
    // Coarse steps: re-render every few rows, not on every scrolled pixel.
    const step = (n: number) => Math.round(n / 100) * 100
    const next = { top: step(top), bottom: step(top + frame.height) }
    if (next.top !== view.value.top || next.bottom !== view.value.bottom) view.value = next
  }
  onMounted(() => {
    measure()
    // Captured on document: catches both page and inner scrolling.
    document.addEventListener('scroll', measure, { capture: true, passive: true })
    addEventListener('resize', measure)
  })
  onBeforeUnmount(() => {
    document.removeEventListener('scroll', measure, { capture: true })
    removeEventListener('resize', measure)
  })
  watch(offsets, () => nextTick(measure))

  return computed(() => {
    const o = offsets.value, count = o.length - 1
    const start = Math.min(rowAt(o, view.value.top - OVERSCAN), Math.max(0, count - 1))
    const end = Math.min(count, rowAt(o, view.value.bottom + OVERSCAN) + 1)
    return { start, end, before: o[start]!, after: o[count]! - o[end]!, total: o[count]! }
  })
}
