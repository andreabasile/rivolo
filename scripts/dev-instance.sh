#!/bin/sh
# Starts a disposable, seeded qBittorrent for development: scripts/dev-instance.sh [name] [port]
# Login is bypassed and the port is bound to localhost only.
set -eu
name="qbit-minimal-${1:-dev}"; port="${2:-18082}"
root="$(cd "$(dirname "$0")/.." && pwd)/.dev/${1:-dev}"
docker rm -f "$name" >/dev/null 2>&1 || true
rm -rf "$root"; mkdir -p "$root/config/qBittorrent" "$root/downloads"
cat > "$root/config/qBittorrent/qBittorrent.conf" <<'C'
[LegalNotice]
Accepted=true

[Preferences]
WebUI\Port=8080
WebUI\AuthSubnetWhitelistEnabled=true
WebUI\AuthSubnetWhitelist=0.0.0.0/0
WebUI\LocalHostAuth=false
WebUI\HostHeaderValidation=false
C
for i in 1 2 3 4 5 6; do
  d="$root/downloads/Sample collection $i"; mkdir -p "$d/extras/deep"
  dd if=/dev/urandom of="$d/video $i.bin" bs=1048576 count=$((i * 3)) 2>/dev/null
  echo "sample $i" > "$d/readme.txt"; echo notes > "$d/extras/deep/notes $i.txt"
done
# The runtime may not see the freshly created folder yet, so try again once.
run() { docker run -d --name "$name" -e PUID="$(id -u)" -e PGID="$(id -g)" -e WEBUI_PORT=8080 -p "127.0.0.1:$port:8080" \
  -v "$root/config:/config" -v "$root/downloads:/downloads" lscr.io/linuxserver/qbittorrent:5.3.2 >/dev/null; }
run || { docker rm -f "$name" >/dev/null 2>&1; sleep 2; run; }
api="http://localhost:$port/api/v2"
until curl -fs "$api/app/version" >/dev/null 2>&1; do sleep 1; done
post() { path="$1"; shift; curl -fsS -o /dev/null "$api/$path" "$@"; }
post torrents/createCategory -d category=films -d savePath=/downloads/films
post torrents/createCategory -d category=films/classics
post torrents/createTags -d tags=favourite,later
for i in 1 2 3 4 5 6; do
  post torrentcreator/addTask --data-urlencode "sourcePath=/downloads/Sample collection $i" \
    -d startSeeding=true --data-urlencode "torrentFilePath=/downloads/$i.torrent" --data-urlencode "trackers=udp://tracker$i.example.org:1337/announce" -d "comment=Sample $i"
done
sleep 4
# A real, legal torrent, stopped: start it when live transfer data is needed.
post torrents/add -d stopped=true -d category=films -d tags=later \
  --data-urlencode "urls=magnet:?xt=urn:btih:dd8255ecdc7ca55fb0bbf81323d87062db1f6d1c&dn=Big+Buck+Bunny&tr=udp%3A%2F%2Ftracker.opentrackr.org%3A1337&ws=https%3A%2F%2Fwebtorrent.io%2Ftorrents%2F"
echo "$name ready on http://localhost:$port ($(curl -fs "$api/torrents/count") torrents)"
