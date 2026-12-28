# Backlog

Derived from the qBittorrent 5.3.2 source: 132 WebUI API actions, 233 writable preferences and every menu, table and dialog of the stock WebUI.
`npm run coverage:api` checks endpoints and preferences mechanically. Tick an item only when it works against a real qBittorrent.

## A. Torrent list (`features/torrents`, `locales/torrents.ts`)
- [x] A1 Mobile rows: name, state word and colour, progress, size, speeds, ETA; error rows say what is wrong
- [x] A2 Desktop table: all 39 stock columns (order, state, name, size, total size, progress, status, seeds, peers, speeds, ETA, ratio, popularity, category, tags, dates, tracker, limits, transferred, session, remaining, time active, paths, completed, ratio limit, seen complete, last activity, availability, info hashes, reannounce, private); show/hide, resize, sort
- [x] A3 Sort control on mobile, remembered
- [x] A4 Search by name, save path, info hash v1/v2; optional regular expression with invalid-pattern feedback
- [x] A5 Status filters with counts (14 stock filters)
- [x] A6 Category filter with counts, uncategorised, nested subcategories
- [x] A7 Tag filter with counts, untagged
- [x] A8 Tracker filter by host with counts, trackerless, error, warning, announce error
- [x] A9 Category management: add, add subcategory, edit (save path, download path, share limits), remove, remove unused
- [x] A10 Tag management: add, remove, remove unused
- [x] A11 Per-filter bulk actions: start, force start, stop, remove torrents; remove a tracker from all its torrents
- [x] A12 Multi-selection: tap mode on mobile, click/shift/cmd on desktop, select all, invert; bulk bar
- [x] A13 Header summary: global speeds, alternative-limit toggle, session paused banner; start all / stop all
- [x] A14 Smooth with 2000 torrents
- [x] A15 Empty states: no torrents, no match
- [x] A16 Honour the stock browser-side options: density, hide zero-count filters, full tracker URL, double-click actions
- [x] A17 Plain wording: tracker problems name the tracker; stalled torrents read differently from active ones; list filter not confused with torrent search
- [x] A18 Shift+Delete preselects file removal

## B. Torrent actions (`features/actions`, `locales/actions.ts`)
- [x] B1 Action sheet for one or many torrents, only valid actions shown
- [x] B2 Start, stop, force start, remove (with/without files; default from `delete_torrent_content_files`; respects `confirm_torrent_deletion`)
- [x] B3 Rename; comment; set location, save path, download path; automatic management
- [x] B4 Category pick/create; tags toggle/create
- [x] B5 Download and upload limits
- [x] B6 Share limits: ratio, seeding time, inactive seeding time, mode and action; default / unlimited / custom
- [x] B7 Queue: top, up, down, bottom (only when queueing is on)
- [x] B8 Sequential download, first/last piece first, super seeding
- [x] B9 Force recheck (respects `confirm_torrent_recheck`), force reannounce
- [x] B10 Copy name, hashes, magnet, torrent ID, comment, content path
- [x] B11 Export .torrent (one or many)
- [x] B12 Per-torrent SSL parameters

## C. Torrent detail (`features/detail`, `locales/detail.ts`)
- [x] C1 Header: state, progress, primary start/stop, actions
- [x] C2 General: every field of torrents/properties
- [x] C3 Pieces: state map and availability; piece hashes
- [x] C4 Files: tree, progress, priority per file/folder/selection, availability, filter
- [x] C5 Files: rename file and folder, bulk rename (search/replace, regex, case, enumerate, scope, preview)
- [x] C6 Files: download, copy path, copy download URL
- [x] C7 Trackers: list with status/message/counts, add, edit URL and tier, remove, copy, reannounce selected and all
- [x] C8 Peers: live list with country, flags, client, progress, speeds; add, copy, ban
- [x] C9 Web seeds: list, add, edit, remove, copy
- [x] C10 Live speed chart for this torrent
- [x] C11 Torrent removed while open

## D. Add torrents and create torrents (`features/add`, `features/creator`, `locales/add.ts`, `locales/creator.ts`)
- [x] D1 Add from links, magnets, hashes (many at once) and .torrent files; drag and drop, paste
- [x] D2 Metadata preview: name, size, date, hashes, comment, file tree with selection and priorities, save .torrent
- [x] D3 Options: save path, incomplete path, category (with its path), tags, rename, automatic management, start, stop condition, top of queue, skip hash check, layout, sequential, first/last, force start, limits, share limits, cookie/downloader
- [x] D4 Defaults from preferences; free space at the chosen path; path suggestions
- [x] D5 Per-torrent result, duplicates and failures reported
- [x] D6 Creator: source path, format, piece size, private, seeding, ignore dotfiles, trackers, web seeds, comment, source, destination, alignment
- [x] D7 Creator tasks: status, progress, errors, download result, delete
- [x] D8 magnet: links handled when opened with `#/?add=` / `#download=`

## E. Search (`features/search`, `locales/search.ts`)
- [x] E1 Search with category and plugin choice; stop
- [x] E2 Results: live loading, sort, filter by name, size and seeds; open description page; copy name/link/page
- [x] E3 Download result, optionally through the add sheet
- [x] E4 Several searches kept at once; restored from the server; close
- [x] E5 Plugins: list, enable/disable, install from URL/path, uninstall, check for updates
- [x] E6 Clear explanation when Python or plugins are missing

## F. RSS (`features/rss`, `locales/rss.ts`)
- [x] F1 Feeds and folders tree with unread counts, all unread
- [x] F2 Articles list and reading view (HTML sanitised), download torrent, open link, mark read
- [x] F3 Add feed/folder, rename, move, edit URL, refresh interval, copy URL, refresh, remove
- [x] F4 Rules: add, rename, clone, remove, enable, import, export
- [x] F5 Rule editor: must/must not contain, wildcard/regex, episode filter, smart filter, ignore days, last match, feeds, category, tags, paths, limits, and all add options
- [x] F6 Matching articles preview
- [x] F7 Notice when RSS processing or auto-downloading is off, with a switch to turn it on

## G. Settings (`features/settings`, `locales/settings.ts`)
- [x] G1 Sections: behaviour, downloads, connection, speed, BitTorrent, RSS, web interface, advanced
- [x] G2 All 233 writable preferences, right control, unit, range and dependency for each
- [x] G3 Search across settings
- [x] G4 Save only what changed; unsaved-changes guard; validation; server-side rejections visible
- [x] G5 Monitored folders, network interface and address pickers, schedule
- [x] G6 Test email; API key show/copy/rotate/delete; password change
- [x] G7 Warnings before changes that can lock you out (port, address, HTTPS, alternative UI)

## H. System (`features/system`, `locales/system.ts`)
- [x] H1 Login (errors, ban, password managers) and logout
- [x] H2 More screen; appearance (theme, language, speed in title, visible sections)
- [x] H3 Transfer overview: speeds, live chart, session and all-time totals, ratio, connection status, DHT, external IP, free space
- [x] H4 Global and alternative speed limits, switch between them
- [x] H5 Pause / resume the whole session
- [x] H6 Statistics: every field of the stock dialog
- [x] H7 Log: levels, search, blocked IPs, copy
- [x] H8 Cookies: list, add, edit, delete
- [x] H9 About: version, libraries, process info, licence, documentation and donate links
- [x] H10 Shut down qBittorrent
- [x] H11 Register as magnet handler
- [x] H12 Interface preferences synced through clientdata
- [x] H13 Document title with speeds; keyboard shortcuts
- [x] H14 Stock browser-side options: density, date format, hide zero-count filters, full tracker URL, double-click actions

Left out on purpose (stock layout details with no equivalent here): top toolbar and status bar toggles, alternate row colours, virtual list toggle, one window per added torrent, panel sizes.

## Z. Release
- [x] Z1 End-to-end tests on phone and desktop, light and dark
- [x] Z2 Accessibility and visual review of every screen
- [x] Z3 README, screenshots, licence, CI, release zip
