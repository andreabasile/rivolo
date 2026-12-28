import { readFileSync } from 'node:fs'
import { chromium } from '@playwright/test'
import { expect, it } from 'vitest'
import { articleDocument, isHttp, isTorrentLink } from './article-html'

it('accepts only safe links', () => {
  expect(isHttp('https://example.org')).toBe(true)
  expect(isHttp(' JavaScript:alert(1)')).toBe(false)
  expect(isHttp('magnet:?xt=urn:btih:1')).toBe(false)
  expect(isTorrentLink('magnet:?xt=urn:btih:1')).toBe(true)
  expect(isTorrentLink('javascript:alert(1)//magnet:?')).toBe(false)
  expect(isTorrentLink(undefined)).toBe(false)
})

const sandbox = 'allow-popups allow-popups-to-escape-sandbox'
it('tests the sandbox the app uses', () => {
  const tag = readFileSync(new URL('./ArticleView.vue', import.meta.url), 'utf8').match(/<iframe[^>]*>/)![0]
  expect(tag).toContain(`sandbox="${sandbox}"`)
})

const style = { text: '#111', muted: '#555', line: '#ddd', surface: '#eee', link: '#00f', scheme: 'light', font: 'sans-serif', size: '15px' }
const evil = `<p id="x">Harmless</p>
<script>document.body.textContent = 'PWNED'; parent.postMessage('PWNED', '*')</script>
<img src="x" onerror="parent.postMessage('PWNED', '*')"><img src="data:image/png;base64,AA" onerror="parent.postMessage('PWNED', '*')">
<svg onload="parent.postMessage('PWNED', '*')"></svg><details open ontoggle="parent.postMessage('PWNED', '*')">d</details>
<a id="js" href="javascript:parent.postMessage('PWNED', '*')">js</a><a id="rel" href="/post">rel</a><a id="ok" href="https://example.org/ok" target="_top">ok</a>
<div id="bad"><a href="JaVaScRiPt:alert(1)">b</a><a href=" &#1;javascript:alert(1)">b</a><a href="java&#10;script&#9;:alert(1)">b</a><a href="data:text/html,x">b</a>
<a href="blob:http://host.test/x">b</a><a href="file:///etc/passwd">b</a><a href="vbscript:x">b</a><a href="ftp://x/y">b</a><a xlink:href="javascript:alert(1)">b</a></div>
<svg><a href="https://example.org/svg" xlink:href="javascript:alert(1)"><text>s</text></a></svg><map><area href="javascript:alert(1)"></map>
<form action="https://example.org/form"><button id="send" formaction="javascript:alert(1)">send</button><a id="magnet" href="MAGNET:?xt=urn:btih:1">m</a></form>
<style>body { background: red !important }</style><div id="cover" style="position:fixed;inset:0">cover</div>
<meta http-equiv="refresh" content="0;url=https://example.org/"><iframe src="https://example.org/"></iframe></body></html><svg><style><img src=x onerror="parent.postMessage('PWNED', '*')"></style></svg><math><mtext><table><mglyph><style><!--</style><img title="--&gt;&lt;img src=1 onerror=parent.postMessage('PWNED','*')&gt;">
<script>parent.postMessage('PWNED', '*')</script>`

// Playwright's own browser, or an installed Chrome; skipped when there is neither.
const chrome = await chromium.launch().catch(() => chromium.launch({ channel: 'chrome' })).catch(() => null)

it.skipIf(!chrome)('never runs scripts or handlers, with and without the cleaning step', async () => {
  try {
    const page = await chrome!.newPage()
    page.setDefaultTimeout(5000)
    const requests: string[] = []
    await page.context().route('**/*', (route) => {
      requests.push(route.request().url())
      return route.fulfill({ contentType: 'text/html', body: '<p>host</p>' })
    })
    await page.goto('http://host.test/')
    await page.evaluate(() => {
      Object.assign(window, { messages: [] })
      addEventListener('message', (e) => (window as any).messages.push(e.data))
    })
    const build = await page.evaluateHandle(`(${articleDocument.toString()})`)
    const doc = await page.evaluate(([make, html, css]) => (make as typeof articleDocument)(html as string, 'https://blog.example/a/', css as typeof style, 'Image'), [build, evil, style] as const)
    // The second frame gets the raw HTML, to prove that the sandbox and CSP hold on their own.
    const raw = doc.replace(/<body>[^]*<\/body>/, () => `<body>${evil}</body>`)
    await page.evaluate(([sandbox, ...docs]) => {
      for (const srcdoc of docs) {
        const frame = document.createElement('iframe')
        frame.setAttribute('sandbox', sandbox)
        frame.srcdoc = srcdoc
        document.body.append(frame)
      }
    }, [sandbox, doc, raw] as [string, ...string[]])
    await page.waitForTimeout(500)

    expect(await page.evaluate(() => (window as any).messages)).toEqual([])
    const [clean, unclean] = page.frames().filter((f) => f.parentFrame() === page.mainFrame())
    for (const frame of [clean!, unclean!]) expect(await frame.locator('#x').textContent()).toBe('Harmless')
    expect(requests).toEqual(['http://host.test/'])

    const link = (id: string) => clean!.locator(id).evaluate((a) => [a.getAttribute('href'), a.getAttribute('target'), a.getAttribute('rel')])
    expect(await link('#js')).toEqual([null, null, null])
    expect(await link('#rel')).toEqual(['https://blog.example/post', '_blank', 'noopener noreferrer'])
    expect(await link('#ok')).toEqual(['https://example.org/ok', '_blank', 'noopener noreferrer'])
    expect(await link('#magnet')).toEqual(['magnet:?xt=urn:btih:1', '_blank', 'noopener noreferrer'])
    expect(await clean!.locator('#bad a').count()).toBe(9)
    expect(await clean!.locator('#bad [href], #bad [*|href], area, form, button, svg, meta[http-equiv=refresh]').count()).toBe(0)

    // Links leave the sandbox; even an uncleaned javascript: link or form gets nowhere.
    const [popup] = await Promise.all([page.context().waitForEvent('page'), clean!.locator('#ok').click()])
    await popup.waitForLoadState()
    expect(await popup.evaluate(() => [self.origin, window.opener])).toEqual(['https://example.org', null])
    await popup.close()
    await unclean!.locator('#js').evaluate((a) => a.setAttribute('target', '_blank'))
    await unclean!.locator('#js').dispatchEvent('click')
    await unclean!.locator('#send').dispatchEvent('click')
    await page.waitForTimeout(300)
    expect(await page.evaluate(() => (window as any).messages)).toEqual([])
    expect(page.url()).toBe('http://host.test/')
    expect(await clean!.locator('#cover').evaluate((el) => getComputedStyle(el).position)).toBe('static')
  } finally {
    await chrome!.close()
  }
}, 30_000)
