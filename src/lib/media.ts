import { ref } from 'vue'

const query = matchMedia('(min-width: 1024px)')
/** Same breakpoint as the desktop rules in the stylesheets. */
export const isDesktop = ref(query.matches)
query.addEventListener('change', () => (isDesktop.value = query.matches))
