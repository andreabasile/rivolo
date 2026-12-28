<script setup lang="ts">
import { computed, onUnmounted, ref } from 'vue'
import { Download, ExternalLink } from 'lucide-vue-next'
import { openAdd } from '@/features/add'
import { date } from '@/lib/format'
import { t } from '@/lib/i18n'
import { articleDocument, isHttp, isTorrentLink } from './article-html'
import type { Entry } from './feeds'

const { entry } = defineProps<{ entry: Entry }>()
const article = computed(() => entry.article)
const link = computed(() => article.value.link?.trim() ?? '')
const description = computed(() => article.value.description ?? '')
const torrent = computed(() => article.value.torrentURL?.trim() ?? '')

// The frame cannot see our stylesheet, so it is rebuilt when the theme changes.
const theme = ref(document.documentElement.dataset.theme)
const observer = new MutationObserver(() => { theme.value = document.documentElement.dataset.theme })
observer.observe(document.documentElement, { attributeFilter: ['data-theme'] })
onUnmounted(() => observer.disconnect())

// Depends on strings only: every reload brings new article objects, and a new srcdoc reloads the frame.
const srcdoc = computed(() => {
  const css = getComputedStyle(document.documentElement)
  const token = (name: string) => css.getPropertyValue(name)
  return description.value && articleDocument(description.value, isHttp(link.value) ? link.value : '', {
    text: token('--text'), muted: token('--muted'), line: token('--line'), surface: token('--surface'), link: token('--brand'),
    scheme: theme.value === 'dark' ? 'dark' : 'light', font: token('--font'), size: '15px',
  }, t('rss.image'))
})
</script>

<template>
  <article>
    <header>
      <h2 class="break">{{ article.title || t('rss.untitled') }}</h2>
      <p class="muted small">
        {{ [entry.node.name, article.author, entry.time ? date(entry.time / 1000) : ''].filter(Boolean).join(' · ') }}
      </p>
      <div class="row buttons">
        <button v-if="isTorrentLink(torrent)" type="button" class="btn primary" @click="openAdd({ urls: torrent })"><Download aria-hidden="true" />{{ t('rss.download') }}</button>
        <a v-if="isHttp(link)" class="btn" :href="link" target="_blank" rel="noopener noreferrer"><ExternalLink aria-hidden="true" />{{ t('rss.openLink') }}</a>
      </div>
      <p v-if="link && !isHttp(link)" class="muted small">{{ t('rss.blockedLink') }}</p>
    </header>
    <!-- Keyed by content: navigating an existing frame would add a browser history entry. -->
    <!-- Untrusted HTML: never add allow-scripts, allow-same-origin, allow-forms or allow-top-navigation. -->
    <iframe v-if="srcdoc" :key="srcdoc" sandbox="allow-popups allow-popups-to-escape-sandbox" referrerpolicy="no-referrer" :srcdoc :title="t('rss.articleBody')" />
    <p v-else class="muted">{{ t('rss.noDescription') }}</p>
  </article>
</template>

<style scoped>
article { display: flex; flex-direction: column; gap: var(--s4); min-height: calc(100dvh - 56px - var(--nav-h) - env(safe-area-inset-top) - env(safe-area-inset-bottom)); padding: var(--s1) var(--s4) 0; }
header { display: grid; gap: var(--s2); }
h2 { font-size: 19px; line-height: 1.3; }
.buttons { flex-wrap: wrap; margin-top: var(--s2); }
.buttons .btn { padding-inline: var(--s3); }
a.btn { color: inherit; text-decoration: none; }
iframe { flex: 1; width: 100%; min-height: 50vh; border: 0; border-top: 1px solid var(--line); padding-top: var(--s4); color-scheme: inherit; }
@media (min-width: 1024px) {
  article { min-height: 100%; height: 100%; max-width: 760px; padding: var(--s5) var(--s6) 0; }
  iframe { min-height: 200px; }
}
</style>
