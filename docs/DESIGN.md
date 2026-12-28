# Design

## Who and where
One person, standing up, phone in one hand, wanting an answer in two seconds: *is it done, how long is left, is something wrong?* Then, rarely, a full management tool at a desk.

## Principles
1. **Glance first.** The list answers the three questions above without a tap. Everything else is one level deeper.
2. **Lines, not boxes.** Hierarchy comes from type, space and hairlines. No cards, shadows, gradients, elevation, floating action buttons, ripples or filled app bars. This must not look like Material Design.
3. **Colour means state.** qBittorrent's own palette: green downloading, blue uploading, purple completed, yellow queued, grey stopped, red error. Brand blue is only for the primary action and current location. Colour is never the only signal: a word or icon goes with it.
4. **Everything reachable, nothing in the way.** Full feature parity through progressive disclosure: common actions first, the rest under a clearly named group.
5. **Undo-proof.** Destructive actions name the thing and what happens to the files. Routine ones just happen and confirm with a toast.

## Structure
- Phone: bottom nav (Torrents, Search, RSS, More); full-screen detail; actions and forms in bottom sheets (`Sheet`).
- Desktop (>= 1024px): slim left rail; filters in a persistent column; sortable table; sheets become centred dialogs.
- Every screen uses `Page`. Every overlay uses `Sheet` or `ask()`. Browser back always works; screens have URLs.

## Rules
- Use tokens from `src/styles/base.css`; no raw colours, no new radii or shadows. Reuse `.btn .icon-btn .input .chip .list .num .muted`.
- Touch targets `var(--tap)` (44px on phones), 8px apart. No hover-only or long-press-only actions.
- Type: 22 title, 17 section, 15 body, 13 secondary, never below 11. Numbers that change use `.num`.
- Contrast 4.5:1 in both themes; visible focus; labels on icon buttons; `aria-live` only for toasts.
- Motion 150-220ms, transform/opacity only, and only to explain a change.
- Width 320px without horizontal page scroll. Long names wrap to two lines or truncate; paths and hashes break anywhere.
- Every view handles loading, empty, error, and very long content. Empty states say what to do next.
- Icons: `lucide-vue-next`, individually imported. No emoji.
- Copy: plain, short, sentence case; Italian and English both native, not literal.

## Conventions across areas
- Form sheets end with one full-width primary button. Closing is the X, the backdrop, Escape or back. Only `ask()` confirmations have Cancel.
- Unsaved edits on a page use the save bar: count, Discard, Save.
- Failed loads show `Empty` with a Retry button; background refresh failures stay silent.
- A menu of actions is always `Ellipsis`; the More screen in the navigation is `Menu`. Filter this list is `Search`; find new torrents is `Globe`; filters are `SlidersHorizontal`.
- Page section titles are `h3`. Units sit inside the field, on the right.
- A torrent state has one name everywhere: the `state` strings of `torrents.ts`.
