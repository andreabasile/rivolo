<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { Copy } from 'lucide-vue-next'
import { get } from '@/lib/api'
import { copy } from '@/lib/feedback'
import { t } from '@/lib/i18n'
import Sheet from '@/ui/Sheet.vue'
import LoadState from './LoadState.vue'
import VirtualList from './VirtualList.vue'

const { hash } = defineProps<{ hash: string }>()
const emit = defineEmits<{ close: [] }>()
const rows = ref<{ index: number; hash: string }[] | null>(null)
const failed = ref(false)
async function load() {
  failed.value = false
  try {
    rows.value = (await get<string[]>('torrents/pieceHashes', { hash })).map((value, index) => ({ index, hash: value }))
  } catch {
    failed.value = true
  }
}
onMounted(load)
</script>

<template>
  <Sheet :title="t('detail.pieceHashes')" wide @close="emit('close')">
    <LoadState v-if="!rows" :failed @retry="load" />
    <p v-else-if="!rows.length" class="muted">{{ t('detail.noPieceHashes') }}</p>
    <VirtualList v-else v-slot="{ item }" :items="rows" :row-height="44" :item-key="(row) => row.index">
      <div class="row line"><span class="muted num small index">{{ item.index }}</span><span class="mono break">{{ item.hash }}</span></div>
    </VirtualList>
    <template v-if="rows?.length" #footer>
      <button type="button" class="btn" @click="copy(rows!.map((row) => row.hash).join('\n'))"><Copy aria-hidden="true" />{{ t('detail.copyAll') }}</button>
    </template>
  </Sheet>
</template>

<style scoped>
.line { height: 100%; gap: var(--s3); border-bottom: 1px solid var(--line); }
.index { flex: none; min-width: 4ch; text-align: right; }
.mono { font-size: 12px; line-height: 1.3; }
</style>
