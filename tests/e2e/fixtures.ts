import { harbour, lighthouse } from './server'

/** Two articles that carry a torrent. The first tries to run a script and to load an outside image. */
export const feed = (base: string) => `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0"><channel><title>Harbour news</title><link>${base}</link><description>Local feed</description>
<item><title>Harbour S01E01</title><guid>h1</guid><pubDate>Mon, 02 Nov 2026 10:00:00 +0000</pubDate>
<link>${base}/h1.html</link><enclosure url="${base}/${harbour.name}.torrent" type="application/x-bittorrent" length="1"/>
<description><![CDATA[<p>Boats <b>at dawn</b></p><script>parent.document.title='hacked'</script><img src="https://images.example.org/x.png" onerror="alert(1)">]]></description></item>
<item><title>Lighthouse S01E02</title><guid>l1</guid><pubDate>Tue, 03 Nov 2026 10:00:00 +0000</pubDate>
<link>${base}/l1.html</link><enclosure url="${base}/${lighthouse.name}.torrent" type="application/x-bittorrent" length="1"/>
<description>A lamp in the fog</description></item>
</channel></rss>`

/** A search plugin that answers from memory; the words "slow" and "nothing" change how it behaves. */
export const plugin = (base: string) => `#VERSION: 1.0
import time
from novaprinter import prettyPrinter

class rivolotest(object):
    url = 'http://localhost:8080'
    name = 'Rivolo test'
    supported_categories = {'all': '0', 'movies': '1'}

    def search(self, what, cat='all'):
        if 'nothing' in what:
            return
        for name, file, size, seeds in (('Harbour film', '${harbour.name}', 16000, 9), ('Lighthouse film', '${lighthouse.name}', 12000, 2)):
            prettyPrinter({'link': '${base}/' + file + '.torrent', 'name': name, 'size': str(size) + ' B', 'seeds': seeds, 'leech': 1,
                           'engine_url': self.url, 'desc_link': '${base}/' + file, 'pub_date': 1700000000})
        if 'slow' in what:
            time.sleep(60)
`
