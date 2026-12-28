import { ref } from 'vue'

/** Hashes the action sheet is open for; ActionsHost.vue renders it. */
export const actionTargets = ref<string[]>([])
export const openActions = (hashes: string[]) => (actionTargets.value = [...hashes])
