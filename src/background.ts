import { findBestMatch } from "~lib/matching"
import type { CacheEntry, MessageType, TrackMetadata, VideoResult } from "~lib/types"

const YOUTUBE_API_URL = "https://www.googleapis.com/youtube/v3/search"

async function getApiKey(): Promise<string | null> {
  const data = await chrome.storage.sync.get("youtubeApiKey")
  return data?.youtubeApiKey || null
}

async function searchYouTube(query: string, apiKey: string): Promise<any[]> {
  const url = `${YOUTUBE_API_URL}?part=snippet&type=video&maxResults=5&q=${encodeURIComponent(query)}&key=${apiKey}`
  const response = await fetch(url)
  const data = await response.json()
  
  if (!response.ok) {
    throw new Error(data.error?.message || "YouTube API error")
  }
  
  return data.items || []
}

async function handleTrackChanged(payload: TrackMetadata, sendResponse: (res: any) => void) {
  try {
    const { title, artist, spotifyId } = payload
    
    // 1. Check cache
    const cacheData = await chrome.storage.local.get(spotifyId)
    const cachedEntry: CacheEntry | undefined = cacheData[spotifyId]
    
    let bestMatch: VideoResult | null = null

    if (cachedEntry) {
      console.log(`Youtify: Cache HIT for ${spotifyId}`)
      bestMatch = {
        videoId: cachedEntry.videoId,
        title: title, // We use spotify title for cached UI context
        channelName: artist
      }
    } else {
      console.log(`Youtify: Cache MISS for ${spotifyId}`)
      // 2. Need API Key
      const apiKey = await getApiKey()
      if (!apiKey) {
        const errorMsg: MessageType = {
          type: "ERROR",
          payload: { message: "YouTube API key not configured. Open the Extension to set it up." }
        }
        chrome.runtime.sendMessage(errorMsg).catch(() => {})
        return
      }

      // 3. Search and match
      const query = `${artist} ${title}`
      const items = await searchYouTube(query, apiKey)
      
      bestMatch = findBestMatch(title, artist, items)
      
      // 4. Cache result
      if (bestMatch) {
         await chrome.storage.local.set({
           [spotifyId]: {
             videoId: bestMatch.videoId,
             timestamp: Date.now()
           }
         })
      }
    }

    // 5. Send to side panel
    const msg: MessageType = {
      type: "NOW_PLAYING",
      payload: bestMatch
    }
    chrome.runtime.sendMessage(msg).catch(() => {
      // Side panel might be closed, which is fine
    })

  } catch (err) {
    console.error("Youtify error handling track change:", err)
    const msg: MessageType = {
      type: "ERROR",
      payload: { message: err instanceof Error ? err.message : "Unknown error occurred" }
    }
    chrome.runtime.sendMessage(msg).catch(() => {})
  }
}

async function handlePortPlaylist(tracks: TrackMetadata[]) {
  const apiKey = await getApiKey()
  if (!apiKey) {
    chrome.runtime.sendMessage({
      type: "ERROR", 
      payload: { message: "YouTube API key required for playlist porting." }
    } as MessageType).catch(() => {})
    return
  }

  const videoIds: string[] = []
  
  for (let i = 0; i < tracks.length; i++) {
    const track = tracks[i]
    
    // Progress update
    chrome.runtime.sendMessage({
      type: "PLAYLIST_PROGRESS",
      payload: { done: i, total: tracks.length }
    } as MessageType).catch(() => {})
    
    const cacheData = await chrome.storage.local.get(track.spotifyId)
    const cachedEntry = cacheData[track.spotifyId]
    
    if (cachedEntry) {
      videoIds.push(cachedEntry.videoId)
    } else {
      try {
        const items = await searchYouTube(`${track.artist} ${track.title}`, apiKey)
        const match = findBestMatch(track.title, track.artist, items)
        if (match) {
          videoIds.push(match.videoId)
          await chrome.storage.local.set({
            [track.spotifyId]: { videoId: match.videoId, timestamp: Date.now() }
          })
        }
      } catch (err) {
        console.error("Youtify playlist search error:", err)
      }
    }
  }

  // Final progress update
  chrome.runtime.sendMessage({
    type: "PLAYLIST_PROGRESS",
    payload: { done: tracks.length, total: tracks.length }
  } as MessageType).catch(() => {})

  // Split into chunks of 50
  const CHUNK_SIZE = 50
  for (let i = 0; i < videoIds.length; i += CHUNK_SIZE) {
    const chunk = videoIds.slice(i, i + CHUNK_SIZE)
    if (chunk.length > 0) {
      const url = `https://www.youtube.com/watch_videos?video_ids=${chunk.join(",")}`
      chrome.tabs.create({ url })
    }
  }
}

chrome.runtime.onMessage.addListener((message: MessageType, sender, sendResponse) => {
  if (message.type === "TRACK_CHANGED") {
    handleTrackChanged(message.payload, sendResponse)
  } else if (message.type === "PORT_PLAYLIST") {
    // Fire and forget
    handlePortPlaylist(message.payload)
  } else if (message.type === "START_PLAYLIST_PORT") {
    chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
       if (tabs[0] && tabs[0].id && tabs[0].url?.includes("spotify.com")) {
           chrome.tabs.sendMessage(tabs[0].id, { type: "SCRAPE_PLAYLIST" }).catch(() => {});
       } else {
           chrome.runtime.sendMessage({ type: "ERROR", payload: { message: "Please open a Spotify page in your active tab first to scrape songs." } }).catch(()=>{})
       }
    })
  }
  return true
})
