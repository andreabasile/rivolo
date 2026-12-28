import { ref } from 'vue'

export interface AddRequest { urls?: string; files?: File[] }
/** Non-null while the add sheet is open; AddHost.vue renders it. */
export const addRequest = ref<AddRequest | null>(null)
export const openAdd = (request: AddRequest = {}) => (addRequest.value = request)
