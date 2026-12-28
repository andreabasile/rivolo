<script setup lang="ts">
import { ArrowDown, ArrowUp, Turtle } from 'lucide-vue-next'
import { speed } from '@/lib/format'
import { t } from '@/lib/i18n'
import { store } from '@/lib/sync'
import { setAlternativeLimits } from '@/lib/session'
</script>

<template>
  <div class="row speeds">
    <RouterLink to="/transfer" class="row num" :aria-label="t('torrents.speeds', { down: speed(store.server.dl_info_speed ?? 0), up: speed(store.server.up_info_speed ?? 0) })">
      <span class="one" :class="{ idle: !store.server.dl_info_speed }" style="--tone: var(--down)"><ArrowDown aria-hidden="true" />{{ speed(store.server.dl_info_speed ?? 0) }}</span>
      <span class="one" :class="{ idle: !store.server.up_info_speed }" style="--tone: var(--up)"><ArrowUp aria-hidden="true" />{{ speed(store.server.up_info_speed ?? 0) }}</span>
    </RouterLink>
    <button type="button" class="icon-btn" :aria-pressed="!!store.server.use_alt_speed_limits" :aria-label="t('torrents.altSpeed')" :title="t('torrents.altSpeed')" @click="setAlternativeLimits(!store.server.use_alt_speed_limits)"><Turtle /></button>
  </div>
</template>

<style scoped>
.speeds { justify-content: space-between; }
a { min-height: var(--tap); gap: var(--s4); color: inherit; text-decoration: none; }
.one { display: inline-flex; align-items: center; gap: var(--s1); min-width: 88px; font-weight: 550; }
.one svg { width: 16px; height: 16px; color: var(--tone); }
.idle, .idle svg { color: var(--muted); font-weight: 400; }
</style>
