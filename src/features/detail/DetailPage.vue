<script setup lang="ts">
import Page from "@/ui/Page.vue"
defineProps<{ hash: string }>()
</script>

<template>
  <Page title="Detail" back="/" />
</template>
