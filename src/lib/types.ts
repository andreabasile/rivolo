export type TorrentState =
  | 'error' | 'missingFiles' | 'uploading' | 'stoppedUP' | 'queuedUP' | 'stalledUP' | 'checkingUP' | 'forcedUP'
  | 'downloading' | 'metaDL' | 'forcedMetaDL' | 'stoppedDL' | 'queuedDL' | 'stalledDL' | 'checkingDL' | 'forcedDL'
  | 'checkingResumeData' | 'moving' | 'unknown'

/** Fields of sync/maindata torrents (qBittorrent 5.3, serialize_torrent.h). */
export interface Torrent {
  hash: string; infohash_v1: string; infohash_v2: string; name: string; magnet_uri: string
  size: number; total_size: number; progress: number; dlspeed: number; upspeed: number
  priority: number; num_seeds: number; num_complete: number; num_leechs: number; num_incomplete: number
  ratio: number; popularity: number; eta: number; state: TorrentState
  seq_dl: boolean; f_l_piece_prio: boolean; super_seeding: boolean; force_start: boolean; auto_tmm: boolean
  category: string; tags: string; comment: string; private: boolean | null; has_metadata: boolean
  save_path: string; download_path: string; content_path: string; root_path: string
  added_on: number; completion_on: number; creation_date: number; seen_complete: number; last_activity: number
  tracker: string; trackers_count: number; reannounce: number
  dl_limit: number; up_limit: number; downloaded: number; uploaded: number
  downloaded_session: number; uploaded_session: number; amount_left: number; completed: number
  max_ratio: number; max_seeding_time: number; max_inactive_seeding_time: number
  ratio_limit: number; seeding_time_limit: number; inactive_seeding_time_limit: number
  share_limits_mode: string; share_limit_action: string
  time_active: number; seeding_time: number; availability: number
  has_tracker_error: boolean; has_tracker_warning: boolean; has_other_announce_error: boolean
}

export interface Category {
  name: string; savePath: string; download_path: string | boolean | null
  ratio_limit: number; seeding_time_limit: number; inactive_seeding_time_limit: number
  share_limits_mode: string; share_limit_action: string
}

export interface ServerState {
  alltime_dl: number; alltime_ul: number; average_time_queue: number
  connection_status: 'connected' | 'firewalled' | 'disconnected'
  dht_nodes: number; dl_info_data: number; dl_info_speed: number; dl_rate_limit: number
  up_info_data: number; up_info_speed: number; up_rate_limit: number
  free_space_on_disk: number; global_ratio: string
  last_external_address_v4: string; last_external_address_v6: string
  queued_io_jobs: number; queued_tracker_announces: number; queueing: boolean
  read_cache_hits: string; read_cache_overload: string; write_cache_overload: string
  refresh_interval: number; request_latency: number
  /** true while the whole session is paused */
  session_state: boolean
  total_buffers_size: number; total_peer_connections: number; total_queued_size: number
  total_wasted_session: number; use_alt_speed_limits: boolean
}

export interface MainData {
  rid: number; full_update?: boolean
  torrents?: Record<string, Partial<Torrent>>; torrents_removed?: string[]
  categories?: Record<string, Partial<Category>>; categories_removed?: string[]
  tags?: string[]; tags_removed?: string[]
  trackers?: Record<string, string[]>; trackers_removed?: string[]
  server_state?: Partial<ServerState>
}
