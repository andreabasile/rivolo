import { toast } from '@/lib/feedback'
import { t } from '@/lib/i18n'

/** Why this browser cannot open magnet links here, as a message key; null when it can. */
export const magnetProblem = () =>
  !isSecureContext ? 'system.magnetInsecure' : 'registerProtocolHandler' in navigator ? null : 'system.magnetUnsupported'

export function registerMagnet() {
  try {
    navigator.registerProtocolHandler('magnet', `${location.origin}${location.pathname}#/?add=%s`)
    toast(t('system.magnetAsked'))
  } catch {
    toast(t('system.magnetUnsupported'), { error: true })
  }
}
