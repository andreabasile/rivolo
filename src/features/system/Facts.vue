<script setup lang="ts">
/** Titled label/value list. */
defineProps<{ title: string; items: { label: string; value: string | number; hint?: string }[] }>()
</script>

<template>
  <section>
    <h2>{{ title }}</h2>
    <dl class="list">
      <div v-for="item in items" :key="item.label" class="fact">
        <dt class="grow">
          <span class="muted">{{ item.label }}</span>
          <span v-if="item.hint" class="muted small hint">{{ item.hint }}</span>
        </dt>
        <dd class="num break">{{ item.value }}</dd>
      </div>
    </dl>
  </section>
</template>

<style scoped>
.fact { display: flex; align-items: baseline; gap: var(--s4); padding: var(--s3) 0; }
.hint { display: block; max-width: 46ch; margin-top: 2px; }
dd { max-width: 60%; text-align: right; font-weight: 550; }
</style>
