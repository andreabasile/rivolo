<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref } from 'vue'
import { ExternalLink } from 'lucide-vue-next'
import { get } from '@/lib/api'
import { date, duration } from '@/lib/format'
import { t } from '@/lib/i18n'
import Empty from '@/ui/Empty.vue'
import Page from '@/ui/Page.vue'
import { version as uiVersion } from '../../../package.json'
import Facts from './Facts.vue'

interface Build { bitness: number; boost: string; libtorrent: string; openssl: string; platform: string; qt: string; zlib: string }
const info = ref<{ version: string; api: string; build: Build; launch: number } | null>(null)
const failed = ref(false)
async function load() {
  failed.value = false
  try {
    const [version, api, build, process] = await Promise.all([
      get<string>('app/version'), get<string>('app/webapiVersion'), get<Build>('app/buildInfo'), get<{ launch_time: number }>('app/processInfo'),
    ])
    info.value = { version, api, build, launch: process.launch_time }
  } catch {
    failed.value = true
  }
}
onMounted(load)

const now = ref(Date.now())
const timer = setInterval(() => (now.value = Date.now()), 10_000)
onUnmounted(() => clearInterval(timer))

const platforms: Record<string, string> = { linux: 'Linux', macos: 'macOS', windows: 'Windows' }
const links = computed(() => [
  { label: t('system.documentation'), href: 'https://wiki.qbittorrent.org/' },
  { label: t('system.website'), href: 'https://www.qbittorrent.org' },
  { label: t('system.forum'), href: 'https://forum.qbittorrent.org' },
  { label: t('system.bugTracker'), href: 'https://bugs.qbittorrent.org' },
  { label: t('system.donate'), href: 'https://www.qbittorrent.org/donate' },
])
</script>

<template>
  <Page :title="t('system.about')" back="/more">
    <Empty v-if="failed" :title="t('common.networkError')"><button type="button" class="btn" @click="load">{{ t('common.retry') }}</button></Empty>
    <p v-else-if="!info" class="muted">{{ t('common.loading') }}</p>
    <div v-else class="wrap">
      <header>
        <strong>qBittorrent {{ info.version }}</strong>
        <p class="muted">{{ t('system.aboutText') }}</p>
      </header>
      <div class="cols">
        <div class="col">
          <Facts :title="t('system.process')" :items="[
            { label: t('system.running'), value: duration(now / 1000 - info.launch) },
            { label: t('system.startedAt'), value: date(info.launch) },
            { label: t('system.platform'), value: `${platforms[info.build.platform] ?? info.build.platform}, ${info.build.bitness}-bit` },
          ]" />
          <Facts :title="t('system.libraries')" :items="[
            { label: 'libtorrent', value: info.build.libtorrent },
            { label: 'Qt', value: info.build.qt },
            { label: 'Boost', value: info.build.boost },
            { label: 'OpenSSL', value: info.build.openssl },
            { label: 'zlib', value: info.build.zlib },
          ]" />
          <Facts :title="t('system.interface')" :items="[
            { label: 'qbit-minimal', value: uiVersion },
            { label: 'WebAPI', value: info.api },
          ]" />
        </div>
        <div class="col">
          <section>
            <h2>{{ t('system.links') }}</h2>
            <ul class="list">
              <li v-for="link in links" :key="link.href"><a :href="link.href" target="_blank" rel="noopener noreferrer" class="row"><span class="grow">{{ link.label }}</span><ExternalLink class="muted" aria-hidden="true" /></a></li>
            </ul>
          </section>
          <section class="prose">
            <h2>{{ t('system.credits') }}</h2>
            <p>{{ t('system.maintainer') }}: Sledgehammer999 (<a href="mailto:sledgehammer999@qbittorrent.org">email</a>)<br>{{ t('system.originalAuthor') }}: Christophe Dumez (<a href="mailto:chris@qbittorrent.org">email</a>)</p>
            <p>{{ t('system.thanks') }} <a href="https://github.com/qbittorrent/qBittorrent/graphs/contributors" target="_blank" rel="noopener noreferrer">{{ t('system.contributors') }}</a> · <a href="https://explore.transifex.com/sledgehammer999/qbittorrent/" target="_blank" rel="noopener noreferrer">{{ t('system.translators') }}</a></p>
          </section>
          <section class="prose">
            <h2>{{ t('system.licence') }}</h2>
            <p>{{ t('system.licenceText') }} <a href="https://www.gnu.org/licenses/old-licenses/gpl-2.0.html" target="_blank" rel="noopener noreferrer">GNU GPL v2</a></p>
            <p>{{ t('system.uiLicence') }}</p>
            <p>{{ t('system.dbip') }} <a href="https://db-ip.com/" target="_blank" rel="noopener noreferrer">db-ip.com</a></p>
          </section>
        </div>
      </div>
    </div>
  </Page>
</template>

<style scoped>
.wrap { display: grid; gap: var(--s5); max-width: 920px; }
header strong { font-size: 17px; font-weight: 600; }
header p { max-width: 60ch; }
.cols { display: grid; gap: var(--s6); }
.col { gap: var(--s6); }
.list a { min-height: 48px; color: inherit; text-decoration: none; }
.list svg { width: 16px; height: 16px; }
.prose { display: grid; gap: var(--s2); font-size: 14px; }
@media (min-width: 1024px) { .cols { grid-template-columns: 1fr 1fr; gap: 56px; } .list a { min-height: 42px; } }
@media (hover: hover) { .list a:hover span { text-decoration: underline; } }
</style>
