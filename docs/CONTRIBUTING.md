# Working on qbit-minimal

- Vue 3 `<script setup>`, TypeScript strict, scoped CSS with the shared tokens. No new dependencies.
- Read `docs/DESIGN.md` first. Shared code: `src/lib` (api, sync store, i18n, format, feedback) and `src/ui`.
- `store` is a live, read-only mirror of `sync/maindata`; after a mutation call `refresh()`.
- API calls are written inline: `get('torrents/files', { hash })`, `post('torrents/stop', { hashes })`. The literal path string is what the coverage check looks for.
- Mutations go through `attempt()`; confirmations and prompts through `ask()`.
- Strings: `src/locales/<area>.ts`, `defineMessages(en, it)` from `@/lib/i18n-define`, used as `t('area.key')`.
- Logic with branches (parsers, tree building, filters) gets a small vitest file next to it.
- `npm run dev` proxies `/api` to `QBT_URL` (default `http://localhost:18082`).
- Areas: A torrents, B actions, C detail, D add and creator, E search, F rss, G settings, H system. Change another area through its owner.
- Vite allows one dev server per checkout. For a second one, give it its own `cacheDir` and pass `--bypass-lock`.
