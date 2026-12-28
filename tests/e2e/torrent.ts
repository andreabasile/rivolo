import { createHash } from 'node:crypto'

type Bencode = Buffer | string | number | Bencode[] | { [key: string]: Bencode | undefined }

function encode(value: Bencode): Buffer {
  if (typeof value === 'number') return Buffer.from(`i${value}e`)
  if (typeof value === 'string') value = Buffer.from(value)
  if (Buffer.isBuffer(value)) return Buffer.concat([Buffer.from(`${value.length}:`), value])
  if (Array.isArray(value)) return Buffer.concat([Buffer.from('l'), ...value.map(encode), Buffer.from('e')])
  const entries = Object.entries(value).filter(([, v]) => v !== undefined).sort(([a], [b]) => (a < b ? -1 : 1))
  return Buffer.concat([Buffer.from('d'), ...entries.flatMap(([k, v]) => [encode(k), encode(v!)]), Buffer.from('e')])
}

export interface TorrentFixture { name: string; hash: string; data: Buffer; content: Buffer; magnet: string }
const PIECE = 16384

/** Builds a v1 torrent with predictable content: one file, or a folder when `files` maps paths to sizes. */
export function makeTorrent(name: string, options: { size?: number; files?: Record<string, number>; trackers?: string[]; webSeed?: string; comment?: string } = {}): TorrentFixture {
  const { size = 5000, files, trackers = [], webSeed, comment } = options
  const sizes = files ?? { '': size }
  const content = Buffer.concat(Object.entries(sizes).map(([path, length]) => Buffer.alloc(length, `${name}/${path} `)))
  const pieces: Buffer[] = []
  for (let at = 0; at < content.length; at += PIECE) pieces.push(createHash('sha1').update(content.subarray(at, at + PIECE)).digest())
  const info = {
    name, 'piece length': PIECE, pieces: Buffer.concat(pieces),
    ...(files ? { files: Object.entries(files).map(([path, length]) => ({ length, path: path.split('/') })) } : { length: size }),
  }
  const hash = createHash('sha1').update(encode(info)).digest('hex')
  const data = encode({
    info, comment, announce: trackers[0], 'announce-list': trackers.length ? trackers.map((url) => [url]) : undefined,
    'url-list': webSeed, 'creation date': 1700000000,
  })
  return { name, hash, data, content, magnet: `magnet:?xt=urn:btih:${hash}&dn=${encodeURIComponent(name)}` }
}
