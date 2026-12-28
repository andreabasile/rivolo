import { ref } from 'vue'

export const shortcutsOpen = ref(false)

/** App-wide shortcuts. The torrent list handles select all and delete itself, because only it knows the selection. */
export function onShortcut(e: KeyboardEvent) {
  const target = e.target as HTMLElement
  if (e.defaultPrevented || document.querySelector('dialog[open]') || target.closest('input, textarea, select, [contenteditable]')) return
  const command = e.ctrlKey || e.metaKey
  if ((command && e.key.toLowerCase() === 'f') || (!command && e.key === '/')) {
    const field = [...document.querySelectorAll<HTMLInputElement>('main input[type=search]')].find((input) => input.checkVisibility())
    // Without a field on this screen the browser's own search opens.
    if (!field) return
    e.preventDefault()
    field.focus()
    field.select()
  } else if (!command && e.key === '?') {
    e.preventDefault()
    shortcutsOpen.value = true
  }
}
