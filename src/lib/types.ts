export interface TrackMetadata {
  title: string;
  artist: string;
  album?: string;
  spotifyId: string;
}

export interface VideoResult {
  videoId: string;
  title: string;
  channelName: string;
}

export type MessageType =
  | { type: "TRACK_CHANGED"; payload: TrackMetadata }
  | { type: "NOW_PLAYING"; payload: VideoResult | null } // null if no match or error
  | { type: "PORT_PLAYLIST"; payload: TrackMetadata[] }
  | { type: "PLAYLIST_PROGRESS"; payload: { done: number; total: number } }
  | { type: "SCRAPE_PLAYLIST" }
  | { type: "START_PLAYLIST_PORT"; payload: { url: string } }
  | { type: "FORCE_TRACK_EMIT" }
  | { type: "ERROR"; payload: { message: string } };

export interface CacheEntry {
  videoId: string;
  timestamp: number;
}
