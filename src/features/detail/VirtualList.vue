<script setup lang="ts" generic="T">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, useTemplateRef, watch } from 'vue'

/** Fixed-height rows; only those near the viewport are rendered, whatever element scrolls. */
const { items, rowHeight, itemKey } = defineProps<{ items: T[]; rowHeight: number; itemKey: (item: T) => string | number }>()
defineSlots<{ default(props: { item: T; index: number }): unknown }>()
const el = useTemplateRef('el')
const first = ref(0)
const count = ref(30)
const OVERSCAN = 6

const visible = computed(() => {
  const from = Math.min(first.value, Math.max(0, items.length - 1))
  return items.slice(from, from + count.value).map((item, i) => ({ item, index: from + i }))
})
function update() {
  if (!el.value) return
  first.value = Math.max(0, Math.floor(-el.value.getBoundingClientRect().top / rowHeight) - OVERSCAN)
  count.value = Math.ceil(innerHeight / rowHeight) + OVERSCAN * 2
}
onMounted(() => {
  update()
  // Capture also sees the scrolling of a surrounding dialog.
  document.addEventListener('scroll', update, { capture: true, passive: true })
  addEventListener('resize', update)
})
onBeforeUnmount(() => {
  document.removeEventListener('scroll', update, { capture: true })
  removeEventListener('resize', update)
})
watch(() => [items.length, rowHeight], () => nextTick(update))
</script>

<template>
  <div ref="el" class="virtual" role="list" :style="{ height: `${items.length * rowHeight}px` }">
    <div
      v-for="row in visible" :key="itemKey(row.item)" class="slot" role="listitem" :aria-setsize="items.length" :aria-posinset="row.index + 1"
      :style="{ height: `${rowHeight}px`, transform: `translateY(${row.index * rowHeight}px)` }"
    >
      <slot :item="row.item" :index="row.index" />
    </div>
  </div>
</template>

<style scoped>
.virtual { position: relative; }
.slot { position: absolute; inset: 0 0 auto; }
</style>
