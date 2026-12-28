import { defineMessages } from '@/lib/i18n-define'

export default defineMessages(
  {
    count: '{n} torrent | {n} torrents',
    start: 'Start', stop: 'Stop', forceStart: 'Force start',
    started: 'Torrent started | {n} torrents started',
    stopped: 'Torrent stopped | {n} torrents stopped',
    forced: 'Force started | {n} torrents force started',
    removeTitle: 'Remove torrent? | Remove {n} torrents?',
    rememberChoice: 'Remember this choice',
    removeFiles: 'Also delete the downloaded files',
    removed: 'Torrent removed, files kept | {n} torrents removed, files kept',
    removedWithFiles: 'Torrent and files deleted | {n} torrents and their files deleted',

    category: 'Category', tags: 'Tags', details: 'Name and comment', comment: 'Comment', location: 'Location',
    speed: 'Speed limits', share: 'Share limits', queue: 'Queue', copy: 'Copy or export', advanced: 'Advanced',
    mixed: 'Mixed', someOf: '{some} of {total}', onFor: 'On for {some} of {total}',
    keepMixed: 'Values differ. Leave empty to keep them.',
    saved: 'Saved',

    noCategory: 'None', findCategory: 'Find or create a category', findTag: 'Find or create a tag', create: 'Create “{name}”',
    categorySet: 'Category: {name}', categoryCleared: 'Category removed',
    removeAllTags: 'Remove all tags', removeAllTagsAsk: 'Remove all tags?',

    auto: 'Automatic management', autoHint: 'The category decides where files are saved',
    autoTitle: 'Turn on automatic management?', autoText: 'Files may be moved to the folder set by the category.', turnOn: 'Turn on',
    savePath: 'Save files in', savePathEmpty: 'Enter a folder.', savePathHint: 'Files already downloaded are moved there.',
    downloadPath: 'Folder while incomplete', downloadPathHint: 'Leave empty to download straight into the final folder.',

    downloadLimit: 'Download, KiB/s', uploadLimit: 'Upload, KiB/s', unlimitedHint: 'Empty means unlimited.',
    keepMixedLimit: 'Values differ. Leave empty to keep them, 0 for unlimited.',

    shareDefault: 'Default', shareDefaultHint: 'Limits of the category, or of qBittorrent',
    shareNone: 'No limits', shareNoneHint: 'Seed until you stop it', shareCustom: 'Custom',
    shareMixed: 'The selected torrents have different limits. Saving replaces them all.',
    ratio: 'Ratio', seedingTime: 'Seeding time, minutes', inactiveTime: 'Inactive seeding time, minutes',
    noLimit: 'No limit', shareEmpty: 'Set at least one limit.',
    when: 'When to act', modeDefault: 'Default (any limit reached)', modeAny: 'Any limit reached', modeAll: 'All limits reached',
    then: 'What to do', actionDefault: 'Default', actionStop: 'Stop', actionRemove: 'Remove, keep files',
    actionRemoveWithContent: 'Remove and delete files', actionSuperSeeding: 'Turn on super seeding',

    position: 'Position {list}', top: 'Move to top', up: 'Move up', down: 'Move down', bottom: 'Move to bottom',

    sequential: 'Sequential download', sequentialHint: 'Pieces in order, to watch while downloading',
    firstLast: 'First and last pieces first', firstLastHint: 'Allows a preview before the download ends',
    superSeeding: 'Super seeding', superSeedingHint: 'Uploads less data when you are the only seed',
    recheck: 'Force recheck', recheckHint: 'Verifies the files on disk',
    recheckTitle: 'Recheck torrent? | Recheck {n} torrents?', recheckText: 'Transfers pause until the files are verified. It can take a while.',
    rechecking: 'Recheck started',
    reannounce: 'Force reannounce', reannounceHint: 'Asks trackers for peers now', reannounced: 'Reannounced to trackers',

    magnet: 'Magnet link', hashV1: 'Info hash v1', hashV2: 'Info hash v2', id: 'Torrent ID', contentPath: 'Content path',
    export: 'Export .torrent', exported: '.torrent file saved | {n} .torrent files saved',

    ssl: 'SSL certificate', sslText: 'Only for private torrents that require SSL peers. Paste the PEM text you received.',
    sslCertificate: 'Certificate', sslKey: 'Private key', sslDh: 'Diffie-Hellman parameters',
    sslInvalid: 'qBittorrent did not accept these. Check that all three are complete PEM blocks.',
  },
  {
    count: '{n} torrent | {n} torrent',
    start: 'Avvia', stop: 'Ferma', forceStart: 'Forza avvio',
    started: 'Torrent avviato | {n} torrent avviati',
    stopped: 'Torrent fermato | {n} torrent fermati',
    forced: 'Avvio forzato | Avvio forzato per {n} torrent',
    removeTitle: 'Rimuovere il torrent? | Rimuovere {n} torrent?',
    rememberChoice: 'Ricorda questa scelta',
    removeFiles: 'Elimina anche i file scaricati',
    removed: 'Torrent rimosso, file conservati | {n} torrent rimossi, file conservati',
    removedWithFiles: 'Torrent e file eliminati | {n} torrent eliminati con i loro file',

    category: 'Categoria', tags: 'Tag', details: 'Nome e commento', comment: 'Commento', location: 'Percorso',
    speed: 'Limiti di velocità', share: 'Limiti di condivisione', queue: 'Coda', copy: 'Copia o esporta', advanced: 'Avanzate',
    mixed: 'Vari', someOf: '{some} di {total}', onFor: 'Attivo per {some} di {total}',
    keepMixed: 'I valori sono diversi. Lascia vuoto per mantenerli.',
    saved: 'Salvato',

    noCategory: 'Nessuna', findCategory: 'Cerca o crea una categoria', findTag: 'Cerca o crea un tag', create: 'Crea “{name}”',
    categorySet: 'Categoria: {name}', categoryCleared: 'Categoria rimossa',
    removeAllTags: 'Rimuovi tutti i tag', removeAllTagsAsk: 'Rimuovere tutti i tag?',

    auto: 'Gestione automatica', autoHint: 'La categoria decide dove salvare i file',
    autoTitle: 'Attivare la gestione automatica?', autoText: 'I file potrebbero essere spostati nella cartella della categoria.', turnOn: 'Attiva',
    savePath: 'Salva i file in', savePathEmpty: 'Indica una cartella.', savePathHint: 'I file già scaricati vengono spostati lì.',
    downloadPath: 'Cartella durante il download', downloadPathHint: 'Lascia vuoto per scaricare direttamente nella cartella finale.',

    downloadLimit: 'Download, KiB/s', uploadLimit: 'Upload, KiB/s', unlimitedHint: 'Vuoto significa illimitato.',
    keepMixedLimit: 'I valori sono diversi. Lascia vuoto per mantenerli, 0 per illimitato.',

    shareDefault: 'Predefiniti', shareDefaultHint: 'Quelli della categoria o di qBittorrent',
    shareNone: 'Nessun limite', shareNoneHint: 'Condivide finché non lo fermi', shareCustom: 'Personalizzati',
    shareMixed: 'I torrent selezionati hanno limiti diversi. Salvando li sostituisci tutti.',
    ratio: 'Rapporto', seedingTime: 'Tempo di condivisione, minuti', inactiveTime: 'Tempo di condivisione inattiva, minuti',
    noLimit: 'Nessun limite', shareEmpty: 'Imposta almeno un limite.',
    when: 'Quando intervenire', modeDefault: 'Predefinito (un limite qualsiasi)', modeAny: 'Un limite qualsiasi raggiunto', modeAll: 'Tutti i limiti raggiunti',
    then: 'Cosa fare', actionDefault: 'Predefinito', actionStop: 'Ferma', actionRemove: 'Rimuovi e conserva i file',
    actionRemoveWithContent: 'Rimuovi ed elimina i file', actionSuperSeeding: 'Attiva il super seeding',

    position: 'Posizione {list}', top: 'Sposta in cima', up: 'Sposta su', down: 'Sposta giù', bottom: 'Sposta in fondo',

    sequential: 'Download sequenziale', sequentialHint: 'Parti in ordine, per guardare mentre scarica',
    firstLast: 'Prima e ultima parte per prime', firstLastHint: 'Permette l’anteprima prima della fine',
    superSeeding: 'Super seeding', superSeedingHint: 'Invia meno dati quando sei l’unico seed',
    recheck: 'Forza ricontrollo', recheckHint: 'Verifica i file sul disco',
    recheckTitle: 'Ricontrollare il torrent? | Ricontrollare {n} torrent?', recheckText: 'I trasferimenti si fermano finché i file non sono verificati. Può volerci un po’.',
    rechecking: 'Ricontrollo avviato',
    reannounce: 'Forza riannuncio', reannounceHint: 'Chiede subito nuovi peer ai tracker', reannounced: 'Riannunciato ai tracker',

    magnet: 'Link magnet', hashV1: 'Info hash v1', hashV2: 'Info hash v2', id: 'ID torrent', contentPath: 'Percorso del contenuto',
    export: 'Esporta .torrent', exported: 'File .torrent salvato | {n} file .torrent salvati',

    ssl: 'Certificato SSL', sslText: 'Solo per torrent privati che richiedono peer SSL. Incolla il testo PEM ricevuto.',
    sslCertificate: 'Certificato', sslKey: 'Chiave privata', sslDh: 'Parametri Diffie-Hellman',
    sslInvalid: 'qBittorrent non li ha accettati. Controlla che siano tre blocchi PEM completi.',
  },
)
