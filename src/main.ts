import './styles/base.css'
import { createApp } from 'vue'
import App from './App.vue'
import { router } from './router'

createApp(App).use(router).mount('#app')

// A field that fails validation inside a closed section would block submit with nothing to see.
document.addEventListener('invalid', (event) => {
  let section = (event.target as Element).closest('details')
  while (section) {
    section.open = true
    section = section.parentElement?.closest('details') ?? null
  }
}, true)
