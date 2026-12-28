<script setup lang="ts">
import { t } from '@/lib/i18n'
import { ui } from '@/lib/ui-prefs'
import Page from '@/ui/Page.vue'
import Toggle from '@/ui/Toggle.vue'

const themes = ['auto', 'light', 'dark'] as const
const languages = [{ id: 'auto', label: '' }, { id: 'en', label: 'English' }, { id: 'it', label: 'Italiano' }] as const
</script>

<template>
  <Page :title="t('system.appearance')" back="/more">
    <div class="wrap">
      <section>
        <h2>{{ t('system.theme') }}</h2>
        <div class="chips" role="group" :aria-label="t('system.theme')">
          <button v-for="theme in themes" :key="theme" type="button" class="chip" :aria-pressed="ui.theme === theme" @click="ui.theme = theme">{{ t(`system.theme-${theme}`) }}</button>
        </div>
        <p class="muted small">{{ t('system.themeHint') }}</p>
      </section>
      <section>
        <h2>{{ t('system.language') }}</h2>
        <div class="chips" role="group" :aria-label="t('system.language')">
          <button v-for="l in languages" :key="l.id" type="button" class="chip" :aria-pressed="ui.lang === l.id" :lang="l.label ? l.id : undefined" @click="ui.lang = l.id">{{ l.label || t('system.languageAuto') }}</button>
        </div>
        <p class="muted small">{{ t('system.languageHint') }}</p>
      </section>
      <section>
        <h2>{{ t('system.sections') }}</h2>
        <div class="list">
          <Toggle v-model="ui.showSearch" :label="t('common.search')" />
          <Toggle v-model="ui.showRss" label="RSS" />
          <Toggle v-model="ui.showLog" :label="t('system.log')" />
        </div>
      </section>
      <section>
        <h2>{{ t('system.browserTab') }}</h2>
        <Toggle v-model="ui.speedInTitle" :label="t('system.speedInTitle')" :hint="t('system.speedInTitleHint')" />
      </section>
      <p class="muted small">{{ t('system.syncedHint') }}</p>
    </div>
  </Page>
</template>

<style scoped>
.wrap { display: grid; gap: var(--s6); max-width: 560px; }
section { display: grid; gap: var(--s2); }
.chip { min-height: var(--tap); }
</style>
