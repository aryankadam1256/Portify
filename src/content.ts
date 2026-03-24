import { debounce } from "~lib/debounce"
import type { MessageType, TrackMetadata } from "~lib/types"

let lastTrackId = ""

function extractTrackInfo(): TrackMetadata | null {
  try {
    let title = ""
    let artist = ""
    let spotifyId = ""

    // Strategy 1: Look at the document title, which dynamically updates to "Song Name - ... by Artist Name | Spotify"
    const docTitle = document.title
    if (docTitle === "Spotify - Web Player: Music for everyone" || docTitle === "Spotify") {
       return null; // Ignore default idle titles
    }
    
    if (docTitle && docTitle.includes(" - ") && docTitle.includes("Spotify")) {
      const parts = docTitle.split(" | ")[0].split(" - ")
      if (parts.length >= 2) {
        let artistPart = parts.pop() || ""
        let titlePart = parts.join(" - ")
        // Remove common Spotify suffixes
        artistPart = artistPart.replace(/^(song and lyrics by|song by|album by|EP by|single by)\s+/i, "")
        
        title = titlePart.trim()
        artist = artistPart.trim()
      }
    }

    // Strategy 2: Look for specific DOM clues in the UI
    const footer = document.querySelector("footer, [data-testid='now-playing-widget']")
    if (footer) {
      if (!title || !artist) {
        // Find elements with dir="auto", which Spotify uses for track/artist names
        const autoTexts = footer.querySelectorAll('[dir="auto"]')
        if (autoTexts.length >= 2) {
          if (!title) title = autoTexts[0].textContent?.trim() || ""
          if (!artist) artist = autoTexts[1].textContent?.trim() || ""
        }
      }

      // Try finding the explicit track id so we can cache it uniquely
      const linkEl = footer.querySelector('a[href*="/track/"], a[href*="/album/"]')
      if (linkEl) {
        const href = linkEl.getAttribute("href") || ""
        const match = href.match(/\/(?:track|album)\/([a-zA-Z0-9]+)/)
        if (match) {
          spotifyId = match[1]
        }
      }
    }

    if (!title) return null
    if (!artist) artist = "Unknown Artist"

    // Fallback pseud-ID if track link was missing
    if (!spotifyId) {
      spotifyId = `${title}-${artist}`.toLowerCase().replace(/[^a-z0-9]/g, '') || "unknown"
    }

    return { title, artist, spotifyId }
  } catch (err) {
    console.warn("Youtify content script error capturing track info:", err)
    return null
  }
}

function handleTrackChange() {
  const trackInfo = extractTrackInfo()
  if (!trackInfo) return

  // Prevent duplicate sends for the same track
  if (trackInfo.spotifyId === lastTrackId) return
  lastTrackId = trackInfo.spotifyId

  console.log("Youtify sending track info:", trackInfo)
  
  const message: MessageType = {
    type: "TRACK_CHANGED",
    payload: trackInfo
  }
  
  // Safe send, might fail if extension reloaded
  try {
    chrome.runtime.sendMessage(message).catch(() => {})
  } catch (e) {
    // runtime invalid error
  }
}

// 500ms debounce
const debouncedTrackChange = debounce(handleTrackChange, 500)

let observerSetup = false

function initObserver() {
  if (observerSetup) return
  
  const observer = new MutationObserver(() => {
    debouncedTrackChange()
  })

  // Observe the whole body to catch player changes
  observer.observe(document.body, { childList: true, subtree: true, characterData: true })
  
  // Also observe document title directly if possible
  const titleTag = document.querySelector('title')
  if (titleTag) {
    observer.observe(titleTag, { childList: true, characterData: true, subtree: true })
  }
  
  observerSetup = true
  
  // Initial check
  debouncedTrackChange()
}

// Try to init immediately
initObserver()

// Fail-safe: Polling every 2.5 seconds just in case MutationObserver misses deep React updates
setInterval(debouncedTrackChange, 2500)

chrome.runtime.onMessage.addListener((msg: MessageType) => {
  if (msg.type === "SCRAPE_PLAYLIST") {
    const rows = document.querySelectorAll('[data-testid="tracklist-row"]');
    const tracks: TrackMetadata[] = [];
    
    rows.forEach(row => {
      // Skip recommended extra tracks at the bottom of playlists!
      if (row.closest('[data-testid="recommended-tracks"]') || row.closest('[aria-label="Recommended"]')) {
         return;
      }
      
      // Find title normally it's dir="auto" or standard typography classes
      const titleEl = row.querySelector('div[dir="auto"]') || row.querySelector('a[dir="auto"]') || row.querySelector('.Type__TypeElement-sc-goli3j-0');
      const artistEls = row.querySelectorAll('a[href*="/artist/"]');
      const trackLink = row.querySelector('a[href*="/track/"]');
      
      let title = titleEl?.textContent?.trim() || "";
      let artistNames = new Set(Array.from(artistEls).map(el => el.textContent?.trim() || ""));
      artistNames.delete("");
      let artist = Array.from(artistNames).join(", ");
      
      let spotifyId = "";
      if (trackLink) {
         const match = trackLink.getAttribute("href")?.match(/\/track\/([a-zA-Z0-9]+)/);
         if (match) spotifyId = match[1];
      }
      
      if (title && artist && spotifyId) {
           tracks.push({ title, artist, spotifyId });
      }
    });

    if (tracks.length > 0) {
      chrome.runtime.sendMessage({ type: "PORT_PLAYLIST", payload: tracks }).catch(()=>{});
    } else {
      chrome.runtime.sendMessage({ type: "ERROR", payload: { message: "Could not find any tracks. Make sure you are on a playlist page and tracks are visible." }}).catch(()=>{});
    }
  } else if (msg.type === "FORCE_TRACK_EMIT") {
    lastTrackId = ""; // Clear state so it instantly re-emits to the side panel
    debouncedTrackChange();
  }
});
