<script setup lang="ts">
import { computed } from 'vue'
import { ArrowDown, ArrowUp, Check, EllipsisVertical } from 'lucide-vue-next'
import { openActions } from '@/features/actions'
import { bytes, percent, ratio, speed } from '@/lib/format'
import { t } from '@/lib/i18n'
import { isErrored, isStopped, tone } from '@/lib/torrent-state'
import type { Torrent } from '@/lib/types'
import Progress from '@/ui/Progress.vue'
import { etaText, stateColor, stateText } from './columns'

/** Every line has a fixed height: TorrentList computes the row height from the same numbers. */
const { torrent } = defineProps<{ torrent: Torrent; lines: number; selecting: boolean; selected: boolean }>()
const emit = defineEmits<{ toggle: [] }>()

const errored = computed(() => isErrored(torrent.state))
const facts = computed(() => {
  // With speeds and ETA on the same line there is only room for the size; the bar already has the percentage.
  if (torrent.dlspeed > 0) return bytes(torrent.size)
  if (torrent.progress < 1) return torrent.size > 0 ? t('torrents.doneOf', { done: bytes(torrent.completed), size: bytes(torrent.size) }) : ''
  return torrent.uploaded > 0 ? `${bytes(torrent.size)} · ${t('torrents.ratioShort', { ratio: ratio(torrent.ratio) })}` : bytes(torrent.size)
})
const trackerProblem = computed(() => {
  if (isStopped(torrent.state) || errored.value) return ''
  return torrent.has_tracker_error ? t('torrents.issue_error') : torrent.has_other_announce_error ? t('torrents.issue_announce') : ''
})
const errorText = computed(() => t(torrent.state === 'missingFiles' ? 'torrents.missingFilesText' : 'torrents.errorText', { path: torrent.content_path || torrent.save_path }))
function open(e: MouseEvent, navigate: (e: MouseEvent) => void, selecting: boolean) {
  if (!selecting) return navigate(e)
  e.preventDefault()
  emit('toggle')
}
</script>

<template>
  <li :class="{ selected }">
    <RouterLink v-slot="{ href, navigate }" :to="`/torrent/${torrent.hash}`" custom>
      <a :href :role="selecting ? 'checkbox' : undefined" :aria-checked="selecting ? selected : undefined" @click="open($event, navigate, selecting)"
        @keydown.space="selecting && ($event.preventDefault(), emit('toggle'))">
        <span v-if="selecting" class="tick" aria-hidden="true"><Check v-if="selected" /></span>
        <span class="text">
          <span class="name" :class="{ gap: !selecting }" :style="{ height: `${lines * 20}px`, WebkitLineClamp: lines }">{{ torrent.name }}</span>
          <span v-if="torrent.progress < 1" class="row bar">
            <Progress class="grow" :value="torrent.progress" :tone="tone(torrent.state)" :label="t('torrents.col_progress')" />
            <span class="num pct">{{ percent(torrent.progress) }}</span>
          </span>
          <span class="row meta num">
            <span class="truncate grow">
              <span class="state" :style="{ color: stateColor(torrent) }">{{ stateText(torrent) }}</span>
              <template v-if="facts"> · {{ facts }}</template>
              <!-- Muted on purpose: the torrent itself is fine. -->
              <template v-if="trackerProblem"> · {{ trackerProblem }}</template>
            </span>
            <span v-if="torrent.dlspeed > 0" class="flow"><ArrowDown aria-hidden="true" />{{ speed(torrent.dlspeed) }}</span>
            <span v-if="torrent.upspeed > 0" class="flow" :class="{ minor: torrent.dlspeed > 0, tight: selecting }"><ArrowUp aria-hidden="true" />{{ speed(torrent.upspeed) }}</span>
            <span v-if="torrent.dlspeed > 0">{{ etaText(torrent) }}</span>
          </span>
          <span v-if="errored" class="error truncate">{{ errorText }}</span>
        </span>
      </a>
    </RouterLink>
    <button v-if="!selecting" type="button" class="icon-btn" :aria-label="t('torrents.actionsFor', { name: torrent.name })" @click="openActions([torrent.hash])"><EllipsisVertical /></button>
  </li>
</template>

<style scoped>
li { position: relative; border-bottom: 1px solid var(--line); }
li.selected { background: var(--brand-soft); }
a { display: flex; align-items: center; height: 100%; padding: var(--row-y) 16px; color: inherit; text-decoration: none; }
a:focus-visible { outline-offset: -3px; }
.text { flex: 1; min-width: 0; align-self: flex-start; }
.name { display: -webkit-box; -webkit-box-orient: vertical; overflow: hidden; overflow-wrap: anywhere; font-size: 15px; line-height: 20px; font-weight: 550; }
.name.gap { margin-right: 36px; }
.bar { height: 20px; padding-top: 4px; gap: var(--s3); }
.pct { min-width: 38px; text-align: right; font-size: 13px; color: var(--muted); }
.meta { height: 22px; padding-top: 4px; gap: 10px; font-size: 13px; line-height: 18px; color: var(--muted); white-space: nowrap; }
.state { font-weight: 550; }
.flow { display: inline-flex; align-items: center; gap: 2px; color: var(--text); }
.flow svg.lucide { width: 13px; height: 13px; }
/* While downloading on a narrow line, the state and the size matter more than the upload speed. */
.minor.tight { display: none; }
@media (max-width: 359px) { .minor { display: none; } }
.error { display: block; height: 18px; font-size: 13px; line-height: 18px; color: var(--danger); }
.icon-btn { position: absolute; top: 0; right: var(--s1); color: var(--muted); }
.tick { flex: none; width: 22px; height: 22px; margin-right: 14px; border: 1.5px solid var(--muted); border-radius: 50%; }
.tick svg.lucide { display: block; width: 15px; height: 15px; margin: 2px; stroke-width: 3; }
.selected .tick { border-color: var(--brand); background: var(--brand); color: var(--on-brand); }
</style>
