import { computed, reactive, ref } from 'vue'

/** Multi-selection mode shared by the detail lists. */
export function useSelection<K extends string | number>() {
  const selecting = ref(false)
  const selected = reactive(new Set()) as Set<K>
  const count = computed(() => selected.size)
  function toggle(keys: K[]) {
    const all = keys.every((key) => selected.has(key))
    for (const key of keys) all ? selected.delete(key) : selected.add(key)
  }
  function stop() {
    selecting.value = false
    selected.clear()
  }
  return { selecting, selected, count, toggle, stop }
}
