<script setup lang="ts">
import { date, dateFormats } from '@/lib/format'
import { t } from '@/lib/i18n'
import { ui } from '@/lib/ui-prefs'
import Field from '@/ui/Field.vue'
import Page from '@/ui/Page.vue'
import Toggle from '@/ui/Toggle.vue'

const themes = ['auto', 'light', 'dark'] as const
const languages = [{ id: 'auto', label: '' }, { id: 'en', label: 'English' }, { id: 'it', label: 'Italiano' }] as const
const densities = ['comfortable', 'compact'] as const
const torrentActions = ['details', 'toggle', 'none'] as const
const filterActions = ['reset', 'none'] as const
const now = Date.now() / 1000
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
        <h2>{{ t('system.density') }}</h2>
        <div class="chips" role="group" :aria-label="t('system.density')">
          <button v-for="density in densities" :key="density" type="button" class="chip" :aria-pressed="ui.density === density" @click="ui.density = density">{{ t(`system.${density}`) }}</button>
        </div>
      </section>
      <section>
        <h2>{{ t('system.language') }}</h2>
        <div class="chips" role="group" :aria-label="t('system.language')">
          <button v-for="l in languages" :key="l.id" type="button" class="chip" :aria-pressed="ui.lang === l.id" :lang="l.label ? l.id : undefined" @click="ui.lang = l.id">{{ l.label || t('system.languageAuto') }}</button>
        </div>
        <p class="muted small">{{ t('system.languageHint') }}</p>
      </section>
      <section>
        <h2>{{ t('system.dates') }}</h2>
        <Field :label="t('system.dateFormat')" :hint="t('system.example', { date: date(now) })">
          <select v-model="ui.dateFormat" class="select">
            <option value="auto">{{ t('system.dateAuto') }}</option>
            <option v-for="(_, format) in dateFormats" :key="format" :value="format">{{ format }}</option>
          </select>
        </Field>
      </section>
      <section>
        <h2>{{ t('system.torrentList') }}</h2>
        <Toggle v-model="ui.hideEmptyFilters" :label="t('system.hideEmptyFilters')" />
      </section>
      <section class="table">
        <h2>{{ t('system.table') }}</h2>
        <Toggle v-model="ui.fullTrackerUrl" :label="t('system.fullTrackerUrl')" :hint="t('system.fullTrackerUrlHint')" />
        <Field :label="t('system.dblclickDownloading')">
          <select v-model="ui.dblclickDownloading" class="select"><option v-for="a in torrentActions" :key="a" :value="a">{{ t(`system.dblclick-${a}`) }}</option></select>
        </Field>
        <Field :label="t('system.dblclickCompleted')">
          <select v-model="ui.dblclickCompleted" class="select"><option v-for="a in torrentActions" :key="a" :value="a">{{ t(`system.dblclick-${a}`) }}</option></select>
        </Field>
        <Field :label="t('system.dblclickFilter')">
          <select v-model="ui.dblclickFilter" class="select"><option v-for="a in filterActions" :key="a" :value="a">{{ t(`system.dblclick-${a}`) }}</option></select>
        </Field>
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
section.table { gap: var(--s4); }
.chip { min-height: var(--tap); }
</style>
