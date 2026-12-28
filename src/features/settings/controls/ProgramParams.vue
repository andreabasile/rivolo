<script setup lang="ts">
import { t } from '@/lib/i18n'
defineOptions({ inheritAttrs: false })
const letters = [...'NLGFRDCZTIJKM']
</script>

<template>
  <details>
    <summary>{{ t('settings.paramsTitle') }}</summary>
    <dl class="small">
      <template v-for="letter in letters" :key="letter"><dt class="mono">%{{ letter }}</dt><dd class="muted">{{ t(`settings.param_${letter}`) }}</dd></template>
    </dl>
    <p class="muted small">{{ t('settings.paramsTip') }}</p>
  </details>
</template>

<style scoped>
summary { display: flex; align-items: center; min-height: var(--tap); cursor: pointer; color: var(--brand); }
dl { display: grid; grid-template-columns: auto 1fr; gap: var(--s1) var(--s3); padding: var(--s1) 0 var(--s3); }
</style>
