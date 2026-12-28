# Rivolo

A minimal, mobile-first web interface for [qBittorrent](https://www.qbittorrent.org/). It replaces the built-in WebUI, needs no extra server, and does everything the original does.

*Rivolo* is Italian for a small stream: a quiet torrent.

<p>
  <img src="docs/screenshots/phone-light.png" width="24%" alt="Torrent list on a phone, light theme">
  <img src="docs/screenshots/phone-dark.png" width="24%" alt="Torrent list on a phone, dark theme">
  <img src="docs/screenshots/phone-actions.png" width="24%" alt="Actions for one torrent">
  <img src="docs/screenshots/phone-settings.png" width="24%" alt="Speed settings, dark theme">
</p>

![Torrent table with filters on a desktop](docs/screenshots/desktop.png)

<sub>Screenshots use invented data.</sub>

## What it does

- **Answers at a glance:** what is downloading, how long is left, what is wrong and why.
- **Works with one thumb:** navigation at the bottom, actions in bottom sheets, the back button closes what you opened.
- **Uses the desktop too:** a sortable table with 39 columns, a filter sidebar, keyboard shortcuts.
- **Covers all of qBittorrent:** files, trackers, peers and web seeds, queue, limits, categories and tags, bulk rename, torrent creation, search plugins, RSS with automatic rules, log, statistics, cookies and every preference.
- **Stays out of your way:** light and dark themes, English and Italian, no external requests, no tracking.

## Requirements

qBittorrent **5.3** or newer. It is developed and tested against 5.3.2; older versions are not tested.

## Install

1. Download `rivolo.zip` from the [latest release](https://github.com/andreabasile/rivolo/releases/latest) and unzip it where qBittorrent can read it. You get a `rivolo` folder with a `public` folder inside.
2. In qBittorrent, open **Options > Web UI**, tick **Use alternative WebUI** and set the path to the `rivolo` folder (not to `public`).
3. Reload the page.

With Docker, put the folder inside a volume the container already has. For the linuxserver.io image, `/config/rivolo` works.

**To update,** replace the folder with the new one. **To go back,** untick the same option; if you cannot reach the interface, set `WebUI\AlternativeUIEnabled=false` in `qBittorrent.conf` while qBittorrent is stopped.

On a phone, use "Add to Home Screen" to open it like an app.

## Good to know

- Opening magnet links from the browser works only over HTTPS or on localhost. That is a browser rule.
- Like any WebUI, it has full control of qBittorrent, which can run programs. Do not expose it to the internet without a password and HTTPS.
- It has not been tested with a screen reader yet. Reports are welcome.

## Development

Node.js 22 and Docker.

```sh
npm install
scripts/dev-instance.sh   # disposable qBittorrent with sample torrents, on localhost:18082
npm run dev               # against that instance; set QBT_URL for another one
npm test                  # unit tests
npm run e2e               # full journeys in a browser; see tests/e2e/server.ts for its instance
npm run coverage:api      # every API endpoint and preference is used
```

[Contributing notes](docs/CONTRIBUTING.md) · [Design rules](docs/DESIGN.md) · [Feature list](docs/BACKLOG.md)

The end-to-end tests delete every torrent and its files on the instance they use. Never point them at a real one.

## License

[MIT](LICENSE). Rivolo is an independent project, not affiliated with qBittorrent. Icons by [Lucide](https://lucide.dev) (ISC).
