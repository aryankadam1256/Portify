import { useEffect, useState } from "react"
import type { MessageType, VideoResult } from "~lib/types"

import "./style.css"

type ViewState = "LOADING" | "SETUP" | "NOW_PLAYING" | "PLAYLIST" | "ERROR"

export default function SidePanel() {
  const [view, setView] = useState<ViewState>("LOADING")
  const [apiKey, setApiKey] = useState("")
  const [currentVideo, setCurrentVideo] = useState<VideoResult | null>(null)
  const [errorMsg, setErrorMsg] = useState("")
  const [playlistUrl, setPlaylistUrl] = useState("")
  const [playlistProgress, setPlaylistProgress] = useState({ done: 0, total: 0 })

  useEffect(() => {
    // Check if API key exists
    chrome.storage.sync.get("youtubeApiKey").then((data) => {
      if (!data.youtubeApiKey) {
        setView("SETUP")
      } else {
        setView("LOADING")
      }
    })

    const messageListener = (msg: MessageType) => {
      if (msg.type === "NOW_PLAYING") {
        if (msg.payload) {
          setCurrentVideo(msg.payload)
          // Do not interrupt the user if they are on the Playlist screen!
          setView((prev) => (prev === "PLAYLIST" || prev === "SETUP") ? prev : "NOW_PLAYING")
        } else {
          setErrorMsg("No confident match found for this track.")
          setView((prev) => (prev === "PLAYLIST" || prev === "SETUP") ? prev : "ERROR")
        }
      } else if (msg.type === "ERROR") {
        setErrorMsg(msg.payload.message)
        setView("ERROR")
      } else if (msg.type === "PLAYLIST_PROGRESS") {
        setPlaylistProgress(msg.payload)
        setView("PLAYLIST")
      }
    }

    chrome.runtime.onMessage.addListener(messageListener)
    
    // Ping the content script on our active tab to immediately resend the current track!
    chrome.tabs.query({active: true, currentWindow: true}, (tabs) => {
        if (tabs[0]?.id) {
            chrome.tabs.sendMessage(tabs[0].id, { type: "FORCE_TRACK_EMIT" }).catch(() => {});
        }
    });

    return () => chrome.runtime.onMessage.removeListener(messageListener)
  }, [])

  const saveApiKey = () => {
    if (!apiKey.trim()) return
    chrome.storage.sync.set({ youtubeApiKey: apiKey.trim() }).then(() => {
      setView("LOADING")
    })
  }

  const handlePortPlaylist = async () => {
    // We send a command to the background script to initiate scraping from the current tab
    chrome.runtime.sendMessage({
      type: "START_PLAYLIST_PORT",
      payload: { url: "" }
    }).catch(() => {
      setErrorMsg("Could not start playlist port. Make sure a Spotify tab is open.")
      setView("ERROR")
    })
  }

  return (
    <div className="flex flex-col h-screen overflow-hidden p-4 space-y-4">
      {/* HEADER */}
      <div className="flex items-center justify-center space-x-2 py-2 border-b border-zinc-800">
        <span className="text-2xl">🟢</span>
        <h1 className="text-xl font-bold tracking-tight">
          <span className="text-spotify">Yout</span><span className="text-youtube">ify</span>
        </h1>
      </div>

      <div className="flex-1 overflow-y-auto w-full">
        {view === "SETUP" && (
          <div className="flex flex-col space-y-4 pt-10">
            <h2 className="text-lg font-semibold text-center">Welcome to Youtify!</h2>
            <p className="text-sm text-zinc-400 text-center">
              To match songs, we need a YouTube Data API v3 Key.
            </p>
            <input
              type="text"
              placeholder="Paste API Key here..."
              value={apiKey}
              onChange={(e) => setApiKey(e.target.value)}
              className="bg-zinc-800 border border-zinc-700 rounded-md p-2 text-sm outline-none focus:border-spotify transition-colors"
            />
            <button
              onClick={saveApiKey}
              className="bg-white text-black font-bold py-2 rounded-md hover:bg-zinc-200 transition-colors"
            >
              Save Key & Start
            </button>
          </div>
        )}

        {view === "LOADING" && (
          <div className="flex flex-col items-center justify-center h-full space-y-4">
            <div className="w-10 h-10 border-4 border-zinc-800 border-t-spotify rounded-full animate-spin"></div>
            <p className="text-sm text-zinc-400 animate-pulse-slow">Waiting for Spotify track...</p>
          </div>
        )}

        {view === "NOW_PLAYING" && currentVideo && (
          <div className="flex flex-col space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-500">
            <div className="rounded-xl overflow-hidden shadow-xl aspect-video bg-black flex items-center justify-center relative group">
              <iframe
                src={`https://www.youtube.com/embed/${currentVideo.videoId}?autoplay=1`}
                className="w-full h-full border-0 absolute inset-0"
                allow="autoplay; encrypted-media"
                allowFullScreen
              ></iframe>
            </div>
            
            <div className="flex flex-col space-y-1">
              <h2 className="text-lg font-bold leading-tight">{currentVideo.title}</h2>
              <p className="text-sm text-zinc-400">{currentVideo.channelName}</p>
            </div>

            <a
              href={`https://youtube.com/watch?v=${currentVideo.videoId}`}
              target="_blank"
              rel="noreferrer"
              className="text-center bg-youtube text-white font-bold py-3 rounded-xl hover:bg-red-700 transition-colors shadow-lg shadow-red-900/50"
            >
              Open on YouTube ↗
            </a>
          </div>
        )}

        {view === "PLAYLIST" && (
          <div className="flex flex-col space-y-4 h-full pt-4">
            <div className="flex items-center space-x-2 border-b border-zinc-800 pb-2">
               <button onClick={() => setView(currentVideo ? "NOW_PLAYING" : "LOADING")} className="text-sm text-zinc-400 hover:text-white">&larr; Back</button>
            </div>
            {playlistProgress.total === 0 ? (
              <div className="flex flex-col space-y-4 pt-6 items-center">
                <h2 className="text-xl font-bold">Batch Porter</h2>
                <p className="text-sm text-zinc-300 text-center px-4">
                  Navigate to any Playlist, Album, or Queue in your active Spotify tab. Click below to port all visible songs into a continuous YouTube Queue!
                </p>
                <button
                  onClick={handlePortPlaylist}
                  className="bg-white text-black font-bold py-3 px-6 rounded-full hover:bg-zinc-200 transition-all shadow-lg w-full mt-6"
                >
                  Port Visible Songs
                </button>
              </div>
            ) : (
              <>
                <p className="text-sm text-zinc-300 mt-4">
                  Matches are being collected. A new YouTube Queue tab will open shortly! Do not close this panel.
                </p>
                <div className="bg-zinc-800 rounded-full h-4 w-full overflow-hidden mt-6">
                  <div 
                    className="bg-spotify h-full transition-all duration-300"
                    style={{ width: `${playlistProgress.total ? (playlistProgress.done / playlistProgress.total) * 100 : 0}%` }}
                  ></div>
                </div>
                <p className="text-center text-sm font-medium mt-2">
                  {playlistProgress.done} / {playlistProgress.total} matched
                </p>
                
                {playlistProgress.done === playlistProgress.total && playlistProgress.total > 0 && (
                  <button
                    onClick={() => setPlaylistProgress({done: 0, total: 0})}
                    className="bg-zinc-700 text-white text-sm font-bold py-2 mt-6 rounded-full hover:bg-zinc-600 transition-all w-3/4 mx-auto block"
                  >
                    Port Another Playlist
                  </button>
                )}
              </>
            )}
          </div>
        )}

        {view === "ERROR" && (
          <div className="flex flex-col items-center justify-center h-full space-y-4 pt-10">
            <div className="w-16 h-16 bg-red-900/30 text-red-500 rounded-full flex items-center justify-center text-3xl">!</div>
            <p className="text-center text-red-400 text-sm font-medium px-4">{errorMsg}</p>
            <button
              onClick={() => setView("LOADING")}
              className="text-sm text-zinc-300 hover:text-white underline underline-offset-4 mt-4"
            >
              Dismiss
            </button>
          </div>
        )}
      </div>

      {/* FOOTER TAB NAVIGATION */}
      {(view === "NOW_PLAYING" || view === "LOADING" || view === "PLAYLIST") && (
        <div className="flex items-center justify-between border-t border-zinc-800 pt-4 px-2">
          <button 
           onClick={() => setView(currentVideo ? "NOW_PLAYING" : "LOADING")}
           className={`text-sm font-medium transition-colors ${(view === "NOW_PLAYING" || view === "LOADING") ? "text-white" : "text-zinc-500 hover:text-zinc-300"}`}>
            Now Playing
          </button>
          <button 
           onClick={() => setView("PLAYLIST")}
           className={`text-sm font-medium transition-colors ${view === "PLAYLIST" ? "text-white" : "text-zinc-500 hover:text-zinc-300"}`}>
            Playlist Porter
          </button>
        </div>
      )}
    </div>
  )
}
