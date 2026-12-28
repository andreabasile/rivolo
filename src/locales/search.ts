import { defineMessages } from '@/lib/i18n-define'

export default defineMessages(
  {
    title: 'Search', placeholder: 'What are you looking for?', start: 'Search', stop: 'Stop',
    category: 'Category', plugin: 'Search in', searches: 'Searches',
    enabledPlugins: 'Enabled plugins', allPlugins: 'All plugins', allDisabled: 'All your plugins are turned off.',
    allCategories: 'All categories', anime: 'Anime', books: 'Books', games: 'Games', movies: 'Movies',
    music: 'Music', pictures: 'Pictures', software: 'Software', tv: 'TV shows',

    noSearches: 'Search for torrents', noSearchesText: 'Your plugins look on several sites at once. Results stay here until you close the search.',
    noPlugins: 'No search plugins yet', noPluginsText: 'Each plugin adds a site to search. Install one to get started.',
    noPython: 'Python is missing', noPythonText: 'Search runs on Python, and qBittorrent cannot find it. Install Python 3 on the machine that runs qBittorrent, or set its path in the advanced settings.',
    openSettings: 'Open settings', loadError: 'Could not load the plugins',

    searching: 'Searching…', stopped: 'Stopped', results: '{count} result | {count} results', filtered: '{shown} of {count}',
    waiting: 'Results appear here as they arrive.',
    noResults: 'No results', noResultsText: 'Try fewer words, or another category or plugin.',
    noMatches: 'Nothing matches the filters', resetFilters: 'Reset filters',
    pluginFailed: '{names} did not complete the search.', someFailed: 'A plugin did not complete the search.', details: 'Details',
    close: 'Close this search', options: 'Search options', again: 'Search again', closeAll: 'Close all searches', stopSearch: 'Stop searching',

    filter: 'Sort and filter', filterName: 'Filter by name', filterHint: 'Put - before a word to exclude it.',
    namesOnly: 'Only names with the searched words', sortBy: 'Sort by', order: 'Order', descending: 'High to low', ascending: 'Low to high',
    za: 'Z to A', az: 'A to Z', newest: 'Newest first', oldest: 'Oldest first',
    size: 'Size', seeds: 'Seeds', leechers: 'Leechers', published: 'Published', site: 'Plugin', from: 'From', to: 'To', unit: 'Unit', show: 'Show results',

    unknown: 'Unknown',
    download: 'Download', downloadName: 'Download {name}', downloaded: 'Sent to qBittorrent', downloadOptions: 'Download with options…',
    openPage: 'Open description page', copyName: 'Copy name', copyLink: 'Copy download link', copyPage: 'Copy page address',
    select: 'Select results', selected: '{n} selected', selectAll: 'Select all', selectNone: 'Deselect all', selectOne: 'Select {name}', endSelection: 'Stop selecting', withOptions: 'With options…', copyLinks: 'Copy links',
    sentMany: '{n} torrent sent to qBittorrent | {n} torrents sent to qBittorrent', addedCount: '{n} added', duplicateCount: '{n} already in your list', failedCount: '{n} failed',
    sent: 'Sent to qBittorrent: {name}', duplicate: 'Already in your list: {name}', downloadError: 'Could not download: {name}',

    plugins: 'Search plugins', installed: '{name} {version} installed', uninstalled: '{name} removed',
    uninstall: 'Uninstall', uninstallName: 'Uninstall {name}', uninstallTitle: 'Uninstall {name}?', uninstallText: 'It will no longer be used for searches. You can install it again later.',
    installTitle: 'Install a plugin', source: 'Web address or path on the server', install: 'Install', installing: 'Installing…',
    trust: 'Plugins are programs that run on your server: install only those you trust.',
    find: 'Find plugins', legal: 'Respect the copyright laws of your country when you download.',
    checkUpdates: 'Check for updates', official: 'Install the official plugins', officialHint: 'Checking for updates also installs the official qBittorrent plugins you do not have.', checking: 'Checking…', updated: 'Installed: {names}', noAnswer: 'No answer from the update server',
    notPython: 'A plugin is a file ending in .py', sameVersion: '{name} is already installed with this version or a newer one ({version})',
    unsupported: '{name} is not a working plugin', downloadFailed: 'Could not download the plugin. Check the address.', fileNotFound: 'File not found on the server',
  },
  {
    title: 'Cerca', placeholder: 'Cosa cerchi?', start: 'Cerca', stop: 'Ferma',
    category: 'Categoria', plugin: 'Cerca in', searches: 'Ricerche',
    enabledPlugins: 'Plugin abilitati', allPlugins: 'Tutti i plugin', allDisabled: 'Tutti i plugin sono disattivati.',
    allCategories: 'Tutte le categorie', anime: 'Anime', books: 'Libri', games: 'Giochi', movies: 'Film',
    music: 'Musica', pictures: 'Immagini', software: 'Software', tv: 'Serie TV',

    noSearches: 'Cerca un torrent', noSearchesText: 'I plugin cercano su più siti insieme. I risultati restano qui finché non chiudi la ricerca.',
    noPlugins: 'Nessun plugin di ricerca', noPluginsText: 'Ogni plugin aggiunge un sito in cui cercare. Installane uno per iniziare.',
    noPython: 'Manca Python', noPythonText: 'La ricerca usa Python, ma qBittorrent non lo trova. Installa Python 3 sulla macchina in cui gira qBittorrent, oppure indicane il percorso nelle impostazioni avanzate.',
    openSettings: 'Apri le impostazioni', loadError: 'Impossibile caricare i plugin',

    searching: 'Ricerca in corso…', stopped: 'Interrotta', results: '{count} risultato | {count} risultati', filtered: '{shown} di {count}',
    waiting: 'I risultati compaiono qui man mano che arrivano.',
    noResults: 'Nessun risultato', noResultsText: 'Prova con meno parole, o con un’altra categoria o un altro plugin.',
    noMatches: 'Nessun risultato con questi filtri', resetFilters: 'Azzera i filtri',
    pluginFailed: '{names} non ha completato la ricerca.', someFailed: 'Un plugin non ha completato la ricerca.', details: 'Dettagli',
    close: 'Chiudi questa ricerca', options: 'Opzioni della ricerca', again: 'Ripeti la ricerca', closeAll: 'Chiudi tutte le ricerche', stopSearch: 'Ferma la ricerca',

    filter: 'Ordina e filtra', filterName: 'Filtra per nome', filterHint: 'Metti - davanti a una parola per escluderla.',
    namesOnly: 'Solo nomi con le parole cercate', sortBy: 'Ordina per', order: 'Ordine', descending: 'Decrescente', ascending: 'Crescente',
    za: 'Dalla Z alla A', az: 'Dalla A alla Z', newest: 'Prima i più recenti', oldest: 'Prima i meno recenti',
    size: 'Dimensione', seeds: 'Seed', leechers: 'Leech', published: 'Pubblicato', site: 'Plugin', from: 'Da', to: 'A', unit: 'Unità', show: 'Mostra i risultati',

    unknown: 'Sconosciuto',
    download: 'Scarica', downloadName: 'Scarica {name}', downloaded: 'Inviato a qBittorrent', downloadOptions: 'Scarica con opzioni…',
    openPage: 'Apri la pagina di descrizione', copyName: 'Copia il nome', copyLink: 'Copia il link di download', copyPage: 'Copia l’indirizzo della pagina',
    select: 'Seleziona risultati', selected: '{n} selezionato | {n} selezionati', selectAll: 'Seleziona tutti', selectNone: 'Deseleziona tutti', selectOne: 'Seleziona {name}', endSelection: 'Termina la selezione', withOptions: 'Con opzioni…', copyLinks: 'Copia i link',
    sentMany: '{n} torrent inviato a qBittorrent | {n} torrent inviati a qBittorrent', addedCount: '{n} aggiunto | {n} aggiunti', duplicateCount: '{n} già nella lista', failedCount: '{n} non riuscito | {n} non riusciti',
    sent: 'Inviato a qBittorrent: {name}', duplicate: 'Già nella tua lista: {name}', downloadError: 'Download non riuscito: {name}',

    plugins: 'Plugin di ricerca', installed: '{name} {version} installato', uninstalled: '{name} rimosso',
    uninstall: 'Disinstalla', uninstallName: 'Disinstalla {name}', uninstallTitle: 'Disinstallare {name}?', uninstallText: 'Non verrà più usato nelle ricerche. Potrai reinstallarlo in seguito.',
    installTitle: 'Installa un plugin', source: 'Indirizzo web o percorso sul server', install: 'Installa', installing: 'Installazione…',
    trust: 'I plugin sono programmi eseguiti sul tuo server: installa solo quelli di cui ti fidi.',
    find: 'Trova plugin', legal: 'Quando scarichi, rispetta le leggi sul copyright del tuo Paese.',
    checkUpdates: 'Cerca aggiornamenti', official: 'Installa i plugin ufficiali', officialHint: 'La ricerca di aggiornamenti installa anche i plugin ufficiali di qBittorrent che non hai.', checking: 'Controllo…', updated: 'Installati: {names}', noAnswer: 'Nessuna risposta dal server degli aggiornamenti',
    notPython: 'Un plugin è un file che termina con .py', sameVersion: '{name} è già installato in questa versione o in una più recente ({version})',
    unsupported: '{name} non è un plugin funzionante', downloadFailed: 'Impossibile scaricare il plugin. Controlla l’indirizzo.', fileNotFound: 'File non trovato sul server',
  },
)
