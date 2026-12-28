import type { Component } from 'vue'
import { Cable, Download, Gauge, Globe, Rss, Share2, SlidersHorizontal, Wrench } from 'lucide-vue-next'
import ApiKey from './controls/ApiKey.vue'
import NetworkSelect from './controls/NetworkSelect.vue'
import ProgramParams from './controls/ProgramParams.vue'
import TestEmail from './controls/TestEmail.vue'
import WatchedFolders from './controls/WatchedFolders.vue'
import { languages } from './languages'

/**
 * Every writable preference of qBittorrent 5.3, as data. Types, units and ranges follow
 * appcontroller.cpp, preferences.html and the desktop options dialog.
 * An entry's label is the message `settings.<key>`; `hint: true` adds `settings.<key>_hint`.
 */
export interface Build { libtorrent: string; platform: string }
export type Read = (key: string) => any

export interface Option {
  value: string | number | boolean
  /** message key, or literal text with `raw` */
  label: string
  raw?: boolean
  only?: (build: Build) => boolean
}

export interface Entry {
  key: string
  type: 'toggle' | 'select' | 'number' | 'text' | 'path' | 'secret' | 'lines' | 'time' | 'link' | 'custom'
  hint?: true
  restart?: true
  /** Preference that must exist on the server, when it is not `key` itself. */
  from?: string
  only?: (build: Build) => boolean
  /** Shown only while `key` is on (or `test` passes) and that entry is itself shown. */
  needs?: { key: string; test?: (read: Read) => boolean }
  options?: Option[]
  /** select: the text is too long to sit beside the label on a phone */
  wide?: true
  unit?: string
  min?: number
  max?: number
  /** server value = shown value * scale */
  scale?: number
  decimal?: true
  /** number: value meaning "no limit" or similar, shown as an empty field with the `empty` message */
  special?: number
  /** message key of the placeholder */
  empty?: string
  /** literal placeholder */
  example?: string
  required?: true
  files?: true
  readonly?: true
  /** time: key holding the minutes; `key` holds the hours */
  minutes?: string
  /** number: offer a random port */
  random?: true
  component?: Component
  /** the control or the group title already names it */
  untitled?: true
  /** libtorrent settings reference anchor, or a full URL */
  doc?: string
  link?: { label: string; href: string | ((read: Read) => string) }
}
export interface Group { title: string; entries: Entry[]; link?: Entry['link'] }
export interface Section { id: string; icon: Component; groups: Group[] }

const INT = 2147483647
const PORT = { min: 1, max: 65535 }

type Extra = Omit<Entry, 'key' | 'type'>
const toggle = (key: string, extra: Extra = {}): Entry => ({ key, type: 'toggle', ...extra })
const text = (key: string, extra: Extra = {}): Entry => ({ key, type: 'text', ...extra })
const path = (key: string, extra: Extra = {}): Entry => ({ key, type: 'path', ...extra })
const lines = (key: string, extra: Extra = {}): Entry => ({ key, type: 'lines', ...extra })
const secret = (key: string, extra: Extra = {}): Entry => ({ key, type: 'secret', ...extra })
const number = (key: string, min: number, extra: Extra = {}): Entry => ({ key, type: 'number', min, max: INT, ...extra })
const custom = (key: string, component: Component, extra: Extra = {}): Entry => ({ key, type: 'custom', component, ...extra })
/** Options as [value, message key] pairs. */
const select = (key: string, options: [Option['value'], string, Option['only']?][], extra: Extra = {}): Entry =>
  ({ key, type: 'select', options: options.map(([value, label, only]) => ({ value, label, only })), ...extra })

export function atLeast(version: string, wanted: string) {
  const a = version.split('.').map(Number), b = wanted.split('.').map(Number)
  for (let i = 0; i < b.length; i++) if ((a[i] ?? 0) !== b[i]) return (a[i] ?? 0) > b[i]!
  return true
}
const lt = (wanted: string) => (build: Build) => atLeast(build.libtorrent, wanted)
const lt1 = (build: Build) => !atLeast(build.libtorrent, '2')

const relocate: [boolean, string][] = [[true, 'relocateAffected'], [false, 'switchToManual']]
const on = (key: string) => ({ needs: { key } })
const proxied = (read: Read) => read('proxy_type') !== 'None'
const proxyFull = { needs: { key: 'proxy_type', test: (read: Read) => proxied(read) && read('proxy_type') !== 'SOCKS4' } }
const anyShareLimit = { needs: { key: 'max_ratio', test: (read: Read) => ['max_ratio', 'max_seeding_time', 'max_inactive_seeding_time'].some((key) => read(key) >= 0) } }

export const sections: Section[] = [
  {
    id: 'behavior', icon: SlidersHorizontal, groups: [
      { title: 'g_server', entries: [
        { key: 'locale', type: 'select', hint: true, wide: true, options: languages.map(([value, label]) => ({ value, label, raw: true })) },
        text('app_instance_name', { hint: true }),
        number('refresh_interval', 30, { max: 99999, unit: 'ms', hint: true }),
        toggle('status_bar_external_ip', { hint: true }),
      ] },
      { title: 'g_confirm', entries: [
        toggle('confirm_torrent_deletion'),
        toggle('delete_torrent_content_files', { hint: true }),
        toggle('confirm_torrent_recheck'),
        toggle('confirm_remove_all_tags'),
        toggle('confirm_remove_tracker_from_all_torrents'),
      ] },
      { title: 'g_search', entries: [
        toggle('store_search_jobs'),
        toggle('store_search_job_results', on('store_search_jobs')),
      ] },
      { title: 'g_log', entries: [
        toggle('file_log_enabled'),
        path('file_log_path', on('file_log_enabled')),
        toggle('file_log_backup_enabled', on('file_log_enabled')),
        number('file_log_max_size', 1, { max: 1024000, unit: 'KiB', ...on('file_log_backup_enabled') }),
        toggle('file_log_delete_old', on('file_log_enabled')),
        number('file_log_age', 1, { max: 365, ...on('file_log_delete_old') }),
        select('file_log_age_type', [[0, 'days'], [1, 'months'], [2, 'years']], on('file_log_delete_old')),
        toggle('performance_warning'),
      ] },
    ],
  },
  {
    id: 'downloads', icon: Download, groups: [
      { title: 'g_folders', entries: [
        path('save_path', { required: true }),
        toggle('temp_path_enabled'),
        path('temp_path', { required: true, ...on('temp_path_enabled') }),
        toggle('preallocate_all'),
        toggle('incomplete_files_ext'),
        toggle('use_unwanted_folder'),
        select('torrent_content_remove_option', [['Delete', 'removeDelete'], ['MoveToTrash', 'removeTrash']], { wide: true }),
      ] },
      { title: 'g_adding', entries: [
        select('torrent_content_layout', [['Original', 'layoutOriginal'], ['Subfolder', 'layoutSubfolder'], ['NoSubfolder', 'layoutNoSubfolder']], { wide: true }),
        toggle('add_stopped_enabled'),
        select('torrent_stop_condition', [['None', 'stopNone'], ['MetadataReceived', 'stopMetadata'], ['FilesChecked', 'stopChecked']], { wide: true }),
        toggle('add_to_top_of_queue'),
        toggle('merge_trackers', { hint: true }),
        select('auto_delete_mode', [[0, 'keepTorrentFile'], [1, 'deleteAdded'], [2, 'deleteAlways']], { wide: true }),
      ] },
      { title: 'g_management', entries: [
        select('auto_tmm_enabled', [[false, 'manual'], [true, 'automaticMode']], { hint: true }),
        select('torrent_changed_tmm_enabled', [[true, 'relocate'], [false, 'switchToManual']], { wide: true }),
        select('save_path_changed_tmm_enabled', relocate, { wide: true }),
        select('category_changed_tmm_enabled', relocate, { wide: true }),
        toggle('use_category_paths_in_manual_mode', { hint: true }),
      ] },
      { title: 'g_watched', entries: [custom('scan_dirs', WatchedFolders, { untitled: true, hint: true })] },
      { title: 'g_excluded', entries: [
        toggle('excluded_file_names_enabled'),
        lines('excluded_file_names', { hint: true, example: '*.exe\nsample.*', ...on('excluded_file_names_enabled') }),
      ] },
      { title: 'g_backup', entries: [
        toggle('torrent_files_backup_enabled'),
        path('torrent_files_backup_dir', { required: true, ...on('torrent_files_backup_enabled') }),
        toggle('torrent_files_finished_backup_dir_enabled'),
        path('torrent_files_finished_backup_dir', { required: true, ...on('torrent_files_finished_backup_dir_enabled') }),
        toggle('remove_torrent_file_backup'),
      ] },
      { title: 'g_email', entries: [
        toggle('mail_notification_enabled'),
        text('mail_notification_sender', { example: 'qbittorrent@example.com', ...on('mail_notification_enabled') }),
        text('mail_notification_email', { hint: true, example: 'me@example.com', ...on('mail_notification_enabled') }),
        text('mail_notification_smtp', { hint: true, example: 'smtp.example.com:465', ...on('mail_notification_enabled') }),
        select('mail_notification_encryption_type', [['SMTPS', 'smtps'], ['STARTTLS', 'starttls'], ['None', 'smtpNone']], on('mail_notification_enabled')),
        toggle('mail_notification_auth_enabled', on('mail_notification_enabled')),
        text('mail_notification_username', on('mail_notification_auth_enabled')),
        secret('mail_notification_password', on('mail_notification_auth_enabled')),
        custom('mail_test', TestEmail, { untitled: true, from: 'mail_notification_enabled', ...on('mail_notification_enabled') }),
      ] },
      { title: 'g_program', entries: [
        toggle('autorun_on_torrent_added_enabled'),
        text('autorun_on_torrent_added_program', { example: '/path/to/script "%N" "%F"', ...on('autorun_on_torrent_added_enabled') }),
        toggle('autorun_enabled'),
        text('autorun_program', { example: '/path/to/script "%N" "%F"', ...on('autorun_enabled') }),
        custom('program_params', ProgramParams, { untitled: true, from: 'autorun_program', needs: { key: 'autorun_enabled', test: (read) => read('autorun_enabled') || read('autorun_on_torrent_added_enabled') } }),
      ] },
    ],
  },
  {
    id: 'connection', icon: Cable, groups: [
      { title: 'g_listening', entries: [
        number('listen_port', 1, { ...PORT, special: 0, empty: 'randomPort', random: true, hint: true }),
        toggle('upnp'),
        select('bittorrent_protocol', [[0, 'tcpUtp'], [1, 'tcp'], [2, 'utp']]),
        toggle('ssl_enabled', { hint: true }),
        number('ssl_listen_port', 1, { ...PORT, ...on('ssl_enabled') }),
      ] },
      { title: 'g_interface', entries: [
        custom('current_network_interface', NetworkSelect, { hint: true }),
        custom('current_interface_address', NetworkSelect),
      ] },
      { title: 'g_connlimits', entries: [
        number('max_connec', 1, { special: -1, empty: 'unlimited' }),
        number('max_connec_per_torrent', 1, { special: -1, empty: 'unlimited' }),
        number('max_uploads', 1, { special: -1, empty: 'unlimited' }),
        number('max_uploads_per_torrent', 1, { special: -1, empty: 'unlimited' }),
      ] },
      { title: 'g_proxy', entries: [
        select('proxy_type', [['None', 'proxyNone'], ['SOCKS4', 'socks4'], ['SOCKS5', 'socks5'], ['HTTP', 'http']]),
        text('proxy_ip', { required: true, example: 'proxy.example.com', needs: { key: 'proxy_type', test: proxied } }),
        number('proxy_port', 1, { ...PORT, needs: { key: 'proxy_type', test: proxied } }),
        toggle('proxy_hostname_lookup', { hint: true, ...proxyFull }),
        toggle('proxy_auth_enabled', proxyFull),
        text('proxy_username', on('proxy_auth_enabled')),
        secret('proxy_password', { hint: true, ...on('proxy_auth_enabled') }),
        toggle('proxy_bittorrent', { needs: { key: 'proxy_type', test: proxied } }),
        toggle('proxy_peer_connections', on('proxy_bittorrent')),
        toggle('proxy_rss', proxyFull),
        toggle('proxy_misc', proxyFull),
      ] },
      { title: 'g_ipfilter', entries: [
        toggle('ip_filter_enabled'),
        path('ip_filter_path', { files: true, hint: true, ...on('ip_filter_enabled') }),
        toggle('ip_filter_trackers'),
        lines('banned_IPs', { hint: true, example: '203.0.113.7\n198.51.100.0-198.51.100.255' }),
      ] },
      { title: 'g_i2p', entries: [
        toggle('i2p_enabled', { only: lt('2') }),
        text('i2p_address', { only: lt('2'), required: true, ...on('i2p_enabled') }),
        number('i2p_port', 1, { ...PORT, only: lt('2'), ...on('i2p_enabled') }),
        toggle('i2p_mixed_mode', { hint: true, only: lt('2'), ...on('i2p_enabled') }),
        toggle('i2p_pex_enabled', { restart: true, only: lt('2.1'), ...on('i2p_enabled') }),
      ] },
    ],
  },
  {
    id: 'speed', icon: Gauge, groups: [
      { title: 'g_limits', entries: [
        number('dl_limit', 1, { max: 2000000, scale: 1024, unit: 'KiB/s', special: 0, empty: 'unlimited' }),
        number('up_limit', 1, { max: 2000000, scale: 1024, unit: 'KiB/s', special: 0, empty: 'unlimited' }),
      ] },
      { title: 'g_altlimits', entries: [
        number('alt_dl_limit', 1, { max: 2000000, scale: 1024, unit: 'KiB/s', special: 0, empty: 'unlimited' }),
        number('alt_up_limit', 1, { max: 2000000, scale: 1024, unit: 'KiB/s', special: 0, empty: 'unlimited' }),
      ] },
      { title: 'g_schedule', entries: [
        toggle('scheduler_enabled'),
        { key: 'schedule_from_hour', type: 'time', minutes: 'schedule_from_min', ...on('scheduler_enabled') },
        { key: 'schedule_to_hour', type: 'time', minutes: 'schedule_to_min', ...on('scheduler_enabled') },
        select('scheduler_days', [
          [0, 'everyDay'], [1, 'weekdays'], [2, 'weekends'], [3, 'monday'], [4, 'tuesday'], [5, 'wednesday'],
          [6, 'thursday'], [7, 'friday'], [8, 'saturday'], [9, 'sunday'],
        ], on('scheduler_enabled')),
      ] },
      { title: 'g_limitscope', entries: [toggle('limit_utp_rate'), toggle('limit_tcp_overhead'), toggle('limit_lan_peers')] },
    ],
  },
  {
    id: 'bittorrent', icon: Share2, groups: [
      { title: 'g_privacy', entries: [
        toggle('dht'),
        toggle('pex'),
        toggle('lsd'),
        select('encryption', [[0, 'encAllow'], [1, 'encRequire'], [2, 'encDisable']]),
        toggle('anonymous_mode', { link: { label: 'moreInfo', href: 'https://github.com/qbittorrent/qBittorrent/wiki/Anonymous-Mode' } }),
      ] },
      { title: 'g_queue', entries: [
        toggle('queueing_enabled'),
        number('max_active_downloads', 0, { special: -1, empty: 'unlimited', ...on('queueing_enabled') }),
        number('max_active_uploads', 0, { special: -1, empty: 'unlimited', ...on('queueing_enabled') }),
        number('max_active_torrents', 0, { special: -1, empty: 'unlimited', ...on('queueing_enabled') }),
        toggle('dont_count_slow_torrents', on('queueing_enabled')),
        number('slow_torrent_dl_rate_threshold', 1, { max: 2000000, unit: 'KiB/s', ...on('dont_count_slow_torrents') }),
        number('slow_torrent_ul_rate_threshold', 1, { max: 2000000, unit: 'KiB/s', ...on('dont_count_slow_torrents') }),
        number('slow_torrent_inactive_timer', 1, { max: 999999, unit: 's', ...on('dont_count_slow_torrents') }),
        number('max_active_checking_torrents', 0, { special: -1, empty: 'unlimited' }),
      ] },
      { title: 'g_seeding', entries: [
        number('max_ratio', 0, { max: 9998, decimal: true, special: -1, empty: 'noLimit' }),
        number('max_seeding_time', 0, { max: 9999999, unit: 'min', special: -1, empty: 'noLimit' }),
        number('max_inactive_seeding_time', 0, { max: 9999999, unit: 'min', special: -1, empty: 'noLimit' }),
        select('share_limits_mode', [['MatchAny', 'matchAny'], ['MatchAll', 'matchAll']], { wide: true, ...anyShareLimit }),
        select('max_ratio_act', [[0, 'actStop'], [1, 'actRemove'], [3, 'actRemoveFiles'], [2, 'actSuperSeed']], { wide: true, ...anyShareLimit }),
      ] },
      { title: 'g_trackers', entries: [
        toggle('add_trackers_enabled'),
        lines('add_trackers', { hint: true, example: 'udp://tracker.example.org:1337/announce', ...on('add_trackers_enabled') }),
        toggle('add_trackers_from_url_enabled'),
        text('add_trackers_url', { example: 'https://example.org/trackers.txt', ...on('add_trackers_from_url_enabled') }),
        lines('add_trackers_url_list', { readonly: true, empty: 'nothingFetched', ...on('add_trackers_from_url_enabled') }),
      ] },
    ],
  },
  {
    id: 'rss', icon: Rss, groups: [
      { title: 'g_reader', entries: [
        toggle('rss_processing_enabled'),
        number('rss_refresh_interval', 1, { max: 999999, unit: 'min' }),
        number('rss_fetch_delay', 0, { unit: 's', hint: true }),
        number('rss_max_articles_per_feed', 0),
      ] },
      { title: 'g_autodl', entries: [
        toggle('rss_auto_downloading_enabled'),
        { key: 'rss_rules', type: 'link', from: 'rss_auto_downloading_enabled', link: { label: 'rss_rules', href: '#/rss/rules' } },
        toggle('rss_download_repack_proper_episodes'),
        lines('rss_smart_episode_filters', { hint: true }),
      ] },
    ],
  },
  {
    id: 'web', icon: Globe, groups: [
      { title: 'g_address', entries: [
        text('web_ui_address', { hint: true, example: '*' }),
        number('web_ui_port', 1, PORT),
        toggle('web_ui_upnp'),
        toggle('use_https', { link: { label: 'aboutCerts', href: 'https://httpd.apache.org/docs/current/ssl/ssl_faq.html#aboutcerts' } }),
        path('web_ui_https_cert_path', { files: true, required: true, ...on('use_https') }),
        path('web_ui_https_key_path', { files: true, required: true, ...on('use_https') }),
      ] },
      { title: 'g_login', entries: [
        text('web_ui_username'),
        secret('web_ui_password', { from: 'web_ui_username', empty: 'unchanged' }),
        toggle('bypass_local_auth'),
        toggle('bypass_auth_subnet_whitelist_enabled'),
        lines('bypass_auth_subnet_whitelist', { hint: true, example: '192.0.2.0/24\n2001:db8::/32', ...on('bypass_auth_subnet_whitelist_enabled') }),
        number('web_ui_max_auth_fail_count', 1, { special: 0, empty: 'never' }),
        number('web_ui_ban_duration', 1, { unit: 's', needs: { key: 'web_ui_max_auth_fail_count', test: (read) => read('web_ui_max_auth_fail_count') !== 0 } }),
        number('web_ui_session_timeout', 1, { unit: 's', special: 0, empty: 'never' }),
        number('web_ui_sessions_count_limit', 1, { special: 0, empty: 'unlimited' }),
      ] },
      { title: 'g_apikey', entries: [custom('web_ui_api_key', ApiKey, { untitled: true, hint: true })] },
      { title: 'g_altui', entries: [
        toggle('alternative_webui_enabled', { link: { label: 'altList', href: 'https://github.com/qbittorrent/qBittorrent/wiki/List-of-known-alternate-WebUIs' } }),
        path('alternative_webui_path', { required: true, ...on('alternative_webui_enabled') }),
      ] },
      { title: 'g_security', entries: [
        toggle('web_ui_clickjacking_protection_enabled'),
        toggle('web_ui_csrf_protection_enabled'),
        toggle('web_ui_secure_cookie_enabled', { hint: true }),
        toggle('web_ui_host_header_validation_enabled'),
        text('web_ui_domain_list', { hint: true, example: '*.example.com; nas.example.org', ...on('web_ui_host_header_validation_enabled') }),
        toggle('web_ui_use_custom_http_headers_enabled'),
        lines('web_ui_custom_http_headers', { hint: true, example: 'X-Example: value', ...on('web_ui_use_custom_http_headers_enabled') }),
        toggle('web_ui_reverse_proxy_enabled', { link: { label: 'proxyExamples', href: 'https://github.com/qbittorrent/qBittorrent/wiki#reverse-proxy-setup-for-webui-access' } }),
        text('web_ui_reverse_proxies_list', { hint: true, example: '192.0.2.1; 198.51.100.0/24', ...on('web_ui_reverse_proxy_enabled') }),
      ] },
      { title: 'g_dyndns', entries: [
        toggle('dyndns_enabled'),
        select('dyndns_service', [[0, 'dyndns'], [1, 'noip']], {
          ...on('dyndns_enabled'),
          link: { label: 'register', href: (read) => (read('dyndns_service') === 1 ? 'https://www.no-ip.com/services/managed_dns/free_dynamic_dns.html' : 'https://www.dyndns.com/account/services/hosts/add.html') },
        }),
        text('dyndns_domain', on('dyndns_enabled')),
        text('dyndns_username', on('dyndns_enabled')),
        secret('dyndns_password', on('dyndns_enabled')),
      ] },
    ],
  },
  {
    id: 'advanced', icon: Wrench, groups: [
      { title: 'g_app', link: { label: 'openDocs', href: 'https://github.com/qbittorrent/qBittorrent/wiki/Explanation-of-Options-in-qBittorrent#Advanced' }, entries: [
        select('resume_data_storage_type', [['Legacy', 'fastresume'], ['SQLite', 'sqlite']], { restart: true, wide: true }),
        number('save_resume_data_interval', 1, { unit: 'min', special: 0, empty: 'disabled' }),
        number('save_statistics_interval', 1, { unit: 'min', special: 0, empty: 'disabled' }),
        number('memory_working_set_limit', 1, { unit: 'MiB', only: (build) => lt('2')(build) && !['linux', 'macos'].includes(build.platform), doc: 'https://wikipedia.org/wiki/Working_set' }),
        number('torrent_file_size_limit', 1, { max: 2047, scale: 1048576, unit: 'MiB' }),
        toggle('recheck_completed_torrents'),
        toggle('resolve_peer_host_names'),
        toggle('resolve_peer_countries'),
        toggle('reannounce_when_address_changed'),
        toggle('enable_embedded_tracker'),
        number('embedded_tracker_port', 1, { ...PORT, ...on('enable_embedded_tracker') }),
        toggle('embedded_tracker_port_forwarding', on('enable_embedded_tracker')),
        toggle('mark_of_the_web', { only: (build) => ['macos', 'windows'].includes(build.platform) }),
        toggle('ignore_ssl_errors', { hint: true }),
        path('python_executable_path', { files: true, empty: 'autodetect', hint: true }),
        toggle('start_paused'),
        number('shutdown_timeout', 0, { unit: 's', special: -1, empty: 'unlimited', hint: true }),
      ] },
      { title: 'g_disk', link: { label: 'openDocs', href: 'https://www.libtorrent.org/reference-Settings.html' }, entries: [
        number('async_io_threads', 1, { max: 1024, doc: 'aio_threads' }),
        number('hashing_threads', 1, { max: 1024, only: lt('2'), doc: 'hashing_threads' }),
        number('file_pool_size', 1, { doc: 'file_pool_size' }),
        number('checking_memory_use', 1, { max: 1024, unit: 'MiB', doc: 'checking_mem_usage' }),
        number('disk_cache', 0, { max: 33554431, unit: 'MiB', special: -1, empty: 'automatic', only: lt1, doc: 'cache_size' }),
        number('disk_cache_ttl', 1, { unit: 's', only: lt1, doc: 'cache_expiry' }),
        number('disk_queue_size', 1, { max: 2097151, scale: 1024, unit: 'KiB', doc: 'max_queued_disk_bytes' }),
        select('disk_io_type', [[0, 'default'], [1, 'mmap'], [2, 'posix'], [3, 'simplePread'], [4, 'pread', lt('2.1')]], { restart: true, only: lt('2'), wide: true, doc: 'https://www.libtorrent.org/single-page-ref.html#default-disk-io-constructor' }),
        select('disk_io_read_mode', [[0, 'cacheOff'], [1, 'cacheOn']], { wide: true, doc: 'disk_io_read_mode' }),
        select('disk_io_write_mode', [[0, 'cacheOff'], [1, 'cacheOn'], [2, 'writeThrough', lt('2.0.6')]], { wide: true, doc: 'disk_io_write_mode' }),
        toggle('enable_coalesce_read_write', { only: lt1, doc: 'coalesce_reads' }),
        toggle('enable_piece_extent_affinity', { doc: 'piece_extent_affinity' }),
        toggle('enable_upload_suggestions', { doc: 'suggest_mode' }),
      ] },
      { title: 'g_sockets', entries: [
        number('send_buffer_watermark', 1, { unit: 'KiB', doc: 'send_buffer_watermark' }),
        number('send_buffer_low_watermark', 1, { unit: 'KiB', doc: 'send_buffer_low_watermark' }),
        number('send_buffer_watermark_factor', 1, { unit: '%', doc: 'send_buffer_watermark_factor' }),
        number('connection_speed', 0, { doc: 'connection_speed' }),
        toggle('seeding_outgoing_connections', { doc: 'seeding_outgoing_connections' }),
        number('socket_send_buffer_size', 1, { max: 2097151, scale: 1024, unit: 'KiB', special: 0, empty: 'default', doc: 'send_socket_buffer_size' }),
        number('socket_receive_buffer_size', 1, { max: 2097151, scale: 1024, unit: 'KiB', special: 0, empty: 'default', doc: 'recv_socket_buffer_size' }),
        number('socket_backlog_size', 1, { doc: 'listen_queue_size' }),
        number('outgoing_ports_min', 1, { ...PORT, special: 0, empty: 'any', doc: 'outgoing_port' }),
        number('outgoing_ports_max', 1, { ...PORT, special: 0, empty: 'any', doc: 'outgoing_port' }),
        number('upnp_lease_duration', 1, { unit: 's', special: 0, empty: 'permanent', doc: 'upnp_lease_duration' }),
        number('peer_tos', 0, { max: 255, doc: 'peer_dscp' }),
        select('utp_tcp_mixed_mode', [[0, 'preferTcp'], [1, 'peerProportional']], { wide: true, doc: 'mixed_mode_algorithm' }),
        number('hostname_cache_ttl', 0, { unit: 's', doc: 'resolver_cache_timeout' }),
        toggle('idn_support_enabled', { doc: 'allow_idna' }),
      ] },
      { title: 'g_peers', entries: [
        toggle('enable_multi_connections_from_same_ip', { doc: 'allow_multiple_connections_per_ip' }),
        toggle('enable_multi_connections_from_same_peer_id', { only: lt('2.0.13'), doc: 'allow_multiple_connections_per_pid' }),
        toggle('block_peers_on_privileged_ports', { doc: 'no_connect_privileged_ports' }),
        select('upload_slots_behavior', [[0, 'fixedSlots'], [1, 'rateBased']], { wide: true, doc: 'choking_algorithm' }),
        select('upload_choking_algorithm', [[0, 'roundRobin'], [1, 'fastestUpload'], [2, 'antiLeech']], { wide: true, doc: 'seed_choking_algorithm' }),
        number('peer_turnover', 0, { max: 100, unit: '%', doc: 'peer_turnover' }),
        number('peer_turnover_cutoff', 0, { max: 100, unit: '%', doc: 'peer_turnover' }),
        number('peer_turnover_interval', 30, { max: 3600, unit: 's', doc: 'peer_turnover' }),
        number('request_queue_size', 1, { doc: 'max_out_request_queue' }),
        number('max_outstanding_block_requests', 1, { doc: 'max_allowed_in_request_queue' }),
      ] },
      { title: 'g_announce', entries: [
        toggle('announce_to_all_trackers', { doc: 'announce_to_all_trackers' }),
        toggle('announce_to_all_tiers', { doc: 'announce_to_all_tiers' }),
        text('announce_ip', { restart: true, empty: 'automatic', doc: 'announce_ip' }),
        number('announce_port', 1, { ...PORT, restart: true, special: 0, empty: 'listeningPort', doc: 'announce_port' }),
        number('max_concurrent_http_announces', 1, { doc: 'max_concurrent_http_announces' }),
        number('stop_tracker_timeout', 1, { unit: 's', special: 0, empty: 'disabled', doc: 'stop_tracker_timeout' }),
        toggle('validate_https_tracker_certificate', { doc: 'validate_https_trackers' }),
        toggle('ssrf_mitigation', { doc: 'ssrf_mitigation' }),
        text('dht_bootstrap_nodes', { empty: 'resetsIfEmpty', doc: 'dht_bootstrap_nodes' }),
        text('webtorrent_stun_server', { only: lt('2.1'), example: 'stun.example.com:19302', doc: 'webtorrent_stun_server' }),
        number('bdecode_depth_limit', 0, { doc: 'https://www.libtorrent.org/reference-Bdecoding.html#bdecode()' }),
        number('bdecode_token_limit', 0, { doc: 'https://www.libtorrent.org/reference-Bdecoding.html#bdecode()' }),
      ] },
      { title: 'g_i2ptunnels', entries: [
        ...(['quantity', 'length', 'length_variance'] as const).flatMap((what) => ['inbound', 'outbound'].map((way) =>
          number(`i2p_${way}_${what}`, { quantity: 1, length: 0, length_variance: -7 }[what], {
            max: what === 'quantity' ? 16 : 7,
            only: lt(what === 'length_variance' ? '2.0.12' : '2'),
            doc: `i2p_${way}_${what}`,
            needs: { key: 'i2p_enabled' },
          }))),
      ] },
    ],
  },
]

export const entries = sections.flatMap((section) => section.groups.flatMap((group) => group.entries))
export const byKey: Record<string, Entry> = Object.fromEntries(entries.map((entry) => [entry.key, entry]))
