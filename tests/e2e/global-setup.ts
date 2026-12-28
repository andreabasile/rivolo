import { execFileSync } from 'node:child_process'
import { cpSync, existsSync, mkdirSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { api, BASE_URL, CONFIG_DIR, harbour, INSTANCE, lighthouse, LOCAL, until } from './server'
import { plugin, feed } from './fixtures'

const root = resolve(import.meta.dirname, '../..')

/** Some container runtimes need a while to see the folders the script has just recreated, so it gets a few tries. */
async function startInstance() {
  for (let left = 4; ; left--) {
    try {
      return execFileSync('sh', ['scripts/dev-instance.sh', INSTANCE, new URL(BASE_URL).port], { cwd: root, stdio: 'inherit' })
    } catch (error) {
      if (!left) throw error
      await new Promise((done) => setTimeout(done, 5000))
    }
  }
}

/** Builds the interface and installs it in the test instance the way a user would. */
export default async function setup() {
  const up = await api.get('app/version').catch(() => '')
  if (!up) await startInstance()
  // The tests delete every torrent with its files, so only accept an instance made by dev-instance.sh.
  if (!(await api.dir('/downloads')).includes('Sample collection 1'))
    throw new Error(`${BASE_URL} is not a disposable instance created by scripts/dev-instance.sh`)

  // The sample torrents go but their files stay: tests create torrents from them.
  await api.post('torrents/delete', { hashes: 'all', deleteFiles: false })

  const build = process.env.E2E_BUILD ?? join(tmpdir(), 'rivolo-e2e-build')
  execFileSync('npx', ['vite', 'build', '--outDir', join(build, 'public'), '--emptyOutDir', '--logLevel', 'warn'], { cwd: root, stdio: 'inherit' })
  const ui = join(CONFIG_DIR, 'webui/rivolo')
  // Old files go one by one: a folder that is deleted and recreated can stay invisible to the container.
  if (existsSync(ui)) for (const x of readdirSync(ui, { recursive: true, withFileTypes: true })) if (x.isFile()) rmSync(join(x.parentPath, x.name))
  cpSync(build, ui, { recursive: true })

  const fixtures = join(ui, 'public/fixtures')
  mkdirSync(fixtures, { recursive: true })
  for (const x of [harbour, lighthouse]) {
    writeFileSync(join(fixtures, x.name), x.content)
    writeFileSync(join(fixtures, `${x.name}.torrent`), x.data)
  }
  writeFileSync(join(fixtures, 'feed.xml'), feed(LOCAL))
  writeFileSync(join(fixtures, 'rivolotest.py'), plugin(LOCAL))

  await api.setPrefs({ alternative_webui_enabled: true, alternative_webui_path: '/config/webui/rivolo' })
  // Some container runtimes notice new files on a shared folder with a delay.
  for (const path of ['', 'fixtures/feed.xml', `fixtures/${lighthouse.name}`])
    await until(async () => (await fetch(`${BASE_URL}/${path}`)).ok, 30_000)
  await until(async () => (await (await fetch(BASE_URL)).text()).includes('id="app"'), 30_000)
}
