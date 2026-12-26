# Sealesii

A dark, phone-first web app that makes smarter mixes for YouTube Music.

- Blends your playlists into a mix of the length you choose
- Learns which songs you skip and plays them less often
- Tells you which songs have vanished from your playlists, and helps you find another version
- Snoozes songs for 30 days
- Saves mixes as private playlists that open in YouTube Music

It is a plain web page with no server and no build step. Your library, habits and Google client ID stay in your own browser.

## Files

| File | What it does |
|---|---|
| `index.html`, `style.css` | The page and its look |
| `app.js` | Screens, buttons and saved settings |
| `mix.js` | Chooses the songs for a mix |
| `habits.js` | Remembers skips and full listens, and reads a YouTube history export |
| `transfer.js` | Copies habits between devices with a code |
| `viz.js` | The moving music lines |
| `player.js` | Plays songs on the page |
| `Sealesii.exe`, `windows/` | A small Windows program that opens the app in its own window, and its source |
| `youtube.js` | Talks to YouTube, and holds the demo songs |

Sealesii uses YouTube API Services and is not made by YouTube or Google.
