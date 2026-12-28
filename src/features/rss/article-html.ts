export const isHttp = (url = '') => /^https?:\/\//i.test(url.trim())
/** What qBittorrent can be asked to download from an article. */
export const isTorrentLink = (url = '') => isHttp(url) || /^magnet:\?/i.test(url.trim())

export interface ArticleStyle { text: string; muted: string; line: string; surface: string; link: string; scheme: string; font: string; size: string }

/**
 * Builds the srcdoc for an untrusted article description. The sandboxed iframe is the security
 * boundary; links open outside it, so only http, https and magnet survive. The CSP also stops the article's own styles and any network request, so remote
 * images (blocked by the stock WebUI too) become links instead of tracking the reader.
 * Self-contained on purpose: the test runs this very function in a browser.
 */
export function articleDocument(html: string, base: string, style: ArticleStyle, imageLabel: string): string {
  const doc = new DOMParser().parseFromString(html, 'text/html')
  // SVG, MathML and raw-text elements can parse differently the second time, inside the frame.
  for (const el of doc.querySelectorAll('base, meta, link, script, style, iframe, frame, object, embed, svg, math, template, noscript, noembed, noframes, xmp, plaintext, title, textarea, input, button, select, area')) el.remove()
  for (const form of doc.querySelectorAll('form')) form.replaceWith(...form.childNodes)
  for (const img of doc.querySelectorAll('img')) {
    const src = img.getAttribute('src') ?? ''
    if (src.startsWith('data:image/')) continue
    const link = doc.createElement(img.closest('a') ? 'span' : 'a')
    link.textContent = img.alt || imageLabel
    link.setAttribute('href', src)
    img.replaceWith(link)
  }
  for (const link of doc.querySelectorAll('*')) {
    link.removeAttribute('xlink:href')
    if (!link.hasAttribute('href')) continue
    let url: URL | undefined
    try {
      url = new URL(link.getAttribute('href')!, base || undefined)
    } catch { /* relative link without a base */ }
    link.removeAttribute('href')
    if (link.localName !== 'a' || !url || !/^(https?|magnet):$/.test(url.protocol)) continue
    link.setAttribute('href', url.href)
    link.setAttribute('target', '_blank')
    link.setAttribute('rel', 'noopener noreferrer')
  }
  // getRandomValues, unlike randomUUID, also works over plain HTTP.
  const nonce = [...crypto.getRandomValues(new Uint8Array(16))].map((b) => b.toString(16).padStart(2, '0')).join('')
  return `<!DOCTYPE html><html><head><meta charset="utf-8">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src data:; style-src 'nonce-${nonce}'; form-action 'none'; base-uri 'none'">
<meta name="referrer" content="no-referrer"><style nonce="${nonce}">
:root { color-scheme: ${style.scheme}; }
body { margin: 0; padding: 0 0 24px; color: ${style.text}; font: ${style.size}/1.6 ${style.font}; overflow-wrap: anywhere; }
a { color: ${style.link}; } h1, h2, h3, h4 { line-height: 1.25; font-size: 1.15em; margin: 1.2em 0 0.4em; }
body > :first-child { margin-top: 0; } img, video, svg { max-width: 100%; height: auto; }
pre, code { font-family: ui-monospace, Menlo, Consolas, monospace; font-size: 0.9em; }
pre { white-space: pre-wrap; background: ${style.surface}; padding: 12px; border-radius: 10px; }
blockquote { margin: 1em 0; padding-left: 12px; border-left: 2px solid ${style.line}; color: ${style.muted}; }
table { border-collapse: collapse; } td, th { padding: 6px 12px 6px 0; border-bottom: 1px solid ${style.line}; text-align: left; }
hr { border: 0; border-top: 1px solid ${style.line}; }
</style></head><body>${doc.body.innerHTML}</body></html>`
}
