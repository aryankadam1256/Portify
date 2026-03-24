# Youtify — Spotify to YouTube Chrome Extension

Youtify is a smart, lightweight Chrome Extension that detects the song you are playing on Spotify (`open.spotify.com`) and instantly finds the corresponding video on YouTube, playing it in a synced Side Panel.

## 🔑 Required API Keys

You **ONLY** need a **YouTube Data API v3 Key**.

- **Spotify API Key?** ❌ **NOT NEEDED.** Youtify reads the public Spotify web player directly from your browser screen (DOM scraping). You don't need any Spotify developer accounts or auth tokens.
- **YouTube API Key?** ✅ **REQUIRED.** Needed to search YouTube for the currently playing track.

### How to get your YouTube API Key:
1. Go to the [Google Cloud Console](https://console.cloud.google.com/).
2. Create a new Project (or select an existing one).
3. In the left menu, go to **APIs & Services** > **Library**.
4. Search for **YouTube Data API v3** and click **Enable**.
5. Go to **APIs & Services** > **Credentials**.
6. Click **Create Credentials** > **API Key**.
7. Copy your new API key. (Keep it handy for the extension setup).

---

## 🛠️ Setup & Installation Guide

Since this is a custom extension, you will load it directly into Chrome using "Developer Mode".

### 1. Build the Extension (if not already built)
If you haven't built the project yet, run the following in your terminal inside the `Youtify` folder:
```powershell
npm install
npm run build
```
*This generates a `build/chrome-mv3-prod` folder.*

### 2. Load it into Chrome
1. Open Google Chrome.
2. Type `chrome://extensions/` in the URL bar and press Enter.
3. Turn ON **Developer mode** (the toggle switch in the top right corner).
4. Click the **Load unpacked** button in the top left.
5. In the file browser, select the following folder:
   `C:\Users\mailp\Youtify\build\chrome-mv3-prod`
6. You should now see **Youtify** in your list of extensions.

### 3. Pin the Extension
Click the puzzle piece icon 🧩 in the top right of your Chrome toolbar and click the **Pin** icon next to Youtify so it's always visible.

---

## 🎧 How to Use Youtify

### Step 1: Initial Setup
1. Click the **Youtify Icon** in your Chrome toolbar.
2. The Chrome **Side Panel** will open on the right side of your screen.
3. It will ask for your **YouTube Data API Key**. Paste the key you generated earlier and click **Save Key & Start**. *(Note: This key is saved locally and synced across your Chrome profile securely).*

### Step 2: Real-time Matching
1. In your main Chrome window, navigate to [open.spotify.com](https://open.spotify.com/).
2. **Play any song.**
3. Look at your Youtify Side Panel. Within a second, it will automatically search YouTube, apply its matching heuristic engine, and embed the official YouTube video right inside the panel!
4. **Skip a track.** The Side Panel will instantly update to the new track.

### Step 3: Fast Caching ⚡
When you play a song, Youtify caches the result. If you play that exact same song again tomorrow, Youtify will instantly load the video from memory **without using your YouTube API quota**.

### Playlist Batching Warning ⚠️
Currently, the "Playlist Porter" tab allows you to batch-open Spotify tracks. *Please note:* If you open a massive playlist, YouTube caps the URLs, so Youtify will dynamically split them and open multiple YouTube "Queue" tabs for you.

---

## Troubleshooting
- **Side Panel gets stuck loading:** Ensure you are actively playing a song on `open.spotify.com`. Youtify does not work if the Spotify tab is closed or paused on startup.
- **YouTube limits:** The YouTube Data API gives you 10,000 quota points a day. A standard search costs 100 points. Thanks to Youtify's caching engine, you should never hit this limit with normal daily listening.