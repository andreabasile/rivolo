<script setup lang="ts">
import { ChevronLeft } from 'lucide-vue-next'
import { useRouter } from 'vue-router'
import { t } from '@/lib/i18n'
/** Standard screen: sticky header (title, optional back, #actions), optional #sub bar, content. */
const { back } = defineProps<{ title: string; /** fallback route for the back button */ back?: string; flush?: boolean }>()
const router = useRouter()
const goBack = () => (history.state?.back ? router.back() : router.replace(back!))
</script>

<template>
  <div class="page">
    <div class="top">
      <header class="row">
        <button v-if="back" type="button" class="icon-btn back" :aria-label="t('common.back')" @click="goBack"><ChevronLeft /></button>
        <h1 class="grow truncate">{{ title }}</h1>
        <slot name="actions" />
      </header>
      <slot name="sub" />
    </div>
    <div :class="{ content: !flush }"><slot /></div>
  </div>
</template>

<style scoped>
.top { position: sticky; top: 0; z-index: 5; background: var(--bg); padding-top: env(safe-area-inset-top); }
header { min-height: 56px; padding: var(--s1) var(--s2) var(--s1) var(--s4); gap: 0; }
.back { margin-left: -12px; }
.content { padding: var(--s2) var(--s4) var(--s6); }
@media (min-width: 1024px) { header { padding-inline: var(--s5) var(--s4); } .content { padding-inline: var(--s5); } }
</style>
