# KPlayer

**A tiny music and video player with real style.** Simple, fast, featherweight, and with no trackers.

**Website: [k-player.com](https://k-player.com)** · [Version française](LISEZMOI.md)

![KPlayer, Lueur design](docs/images/kplayer-lueur.jpg)

**Download:** [Windows 10 and 11, v2.2](https://github.com/KalixyMusic/KPlayer/releases/download/v2.2.0/KPlayer_2.2.0_x64-setup.exe) · [Mac, Apple chip (M1 or newer), v2.1](https://github.com/KalixyMusic/KPlayer/releases/download/v2.1.0/KPlayer_2.1.0_aarch64.dmg)

> Free and open source. Built with Tauri. How to open it the first time: see the [release notes](https://github.com/KalixyMusic/KPlayer/releases/latest).

## The story

**KPlayer is made for people who miss Winamp.**

Twenty years ago, Winamp sat in a corner of the screen: you dropped your tracks on it, picked a skin, and the music played. No account, no ads, no loading screen.

Today, it is hard to find a player that is **free, open, tracker-free, simple and good-looking** all at once. Players want to do everything: huge libraries, recommendations, stats, subscriptions. To play a single MP3, you wait for a heavy machine to start.

KPlayer comes from that gap, with one stubborn idea: **keep only what you need, and make it beautiful.** A small retro object sitting on your desktop. Open it, drop your files on it, and it plays. Right away.

Then we wanted to watch our music videos too. Instead of adding a second app, the player learned to play video: a drawer slides out above the player, and one click goes fullscreen. Double-click a video on your computer and it opens fullscreen right away.

Then came Spotify, for Premium accounts: your library opens in the same drawer, and the sound comes out of the K-Player.

And because everyone has their own taste, the look is completely open. KPlayer ships with 5 designs, and more are coming. Each design is a small folder of modern files (SVG, CSS, JSON): you can edit it, share it and import it without recompiling anything. It is the spirit of the old skins, cleaner and lighter.

> KPlayer is not Winamp and does not claim to be. It is a tribute: the same wish for a player you enjoy looking at.

## Why KPlayer

- **Free and open.** Open source, MIT license. No hidden paid version.
- **No trackers.** No account, no ads, no analytics. Everything stays on your computer.
- **Light and fast.** About 9 MB to install, and it opens almost instantly.
- **Simple.** Play, pause, previous, next, shuffle, repeat. You get it at a glance.
- **Customizable.** 5 designs included, more to come. Make your own and import it in one click.
- **Any size you like.** Drag a corner to make it bigger or smaller (55 % to 150 %). Double-click to go back to the original size.
- **Mini mode.** The minimize button turns it into a small thumbnail in a corner of the screen.
- **Anywhere on your screen.** Move it wherever you want. The pin keeps it on top, and around the player, clicks go through to the desktop.
- **It remembers.** Playlist, track, exact second, volume: everything resumes where you stopped.
- **Audio and video.** Your MP3, FLAC, MP4, MKV… in the same player, with subtitles and fullscreen.
- **Spotify, optional.** With a Premium account, your Spotify library inside the player.
- **7 languages.**

## Screenshots

![The 5 built-in designs: Lueur, Crème, Phosphore, Glace, Néon](docs/images/kplayer-designs.jpg)

Fully open: display on top, cover on the left, playlist on the right.

![Fully open, Lueur design](docs/images/kplayer-ouvert-lueur.jpg)

![The other designs, fully open](docs/images/kplayer-ouvert-designs.jpg)

### Video

A music video plays in the top drawer…

![A music video in the top drawer](docs/images/kplayer-video.jpg)

…or fullscreen, with a discreet control bar.

![The same video fullscreen](docs/images/kplayer-plein-ecran.jpg)

### Spotify

With a Premium account, your Spotify library opens in the top drawer: search, playlists, liked songs, new releases.

![The Spotify library in KPlayer](docs/images/kplayer-spotify.jpg)

## Features

- Audio and video: MP3, M4A, FLAC, WAV, OGG, Opus, MP4, MKV, MOV, WebM, M3U playlists.
- Drag and drop files, folders (sub-folders included) and playlists.
- Playlist drawer on the right: reorder, remove, export as `.m3u`.
- Cover drawer on the left: the card flips to show the ID3 tags.
- Video: top drawer, fullscreen, detached window, subtitles (`.srt`, `.vtt`) and audio tracks.
- Resumes where you stopped: playlist, track, exact second, volume and modes.
- Borderless, transparent window; the pin keeps it on top. Outside the player, clicks pass through to the desktop.
- Minimize button: the player becomes a small thumbnail in a corner of the screen.
- 5 built-in designs (more coming, to import as a `.zip`), and 7 languages (French, English, German, Spanish, Italian, Dutch, Portuguese).
- A demo track on first launch: "Silver Medal" by Kalixy, already in the playlist. It appears only once.
- Optional Spotify connection (see below).

## Spotify (optional)

KPlayer can play your Spotify library in the K-Player: search, playlists, liked songs, recent tracks, new releases, artist pages, and a heart to like a track or save an album.

**You need a Spotify Premium account.** Spotify only lets third-party players stream for Premium accounts. Without Premium, KPlayer still plays all your own files.

### Quick setup (about 2 minutes, one time only)

Spotify asks every player to use its own free "developer app". It sounds technical, but it is only a short form, and you do it once.

1. Log in at [developer.spotify.com/dashboard](https://developer.spotify.com/dashboard) with your Spotify account and click **Create app**.
2. Fill in the form:
   - **App name**: anything, for example `KPlayer`.
   - **App description**: anything, for example `My music player`.
   - **Redirect URI**: type exactly `http://127.0.0.1:8791/` (with the final `/`) and click **Add**.
   - **Which API/SDKs are you planning to use?** Tick **Web API** and **Web Playback SDK**. Without the second one, no sound can come out of KPlayer.
3. Accept the terms and click **Save**.
4. Open the app, then **Settings**, and copy the **Client ID** (32 letters and digits). You do **not** need the Client secret.
5. In KPlayer, open the bottom drawer (the Spotify logo next to the **A** square, or the small tab under the play button), paste the Client ID, and click **Connect to Spotify**.
6. Your browser opens on Spotify. Click **Agree**. KPlayer comes back, connected, and the library opens.

That is all. The Client ID is saved, so next time it is one click.

### Good to know

- **Your own Client ID, so no shared limit.** Spotify caps each developer app at a handful of users. As everybody uses their own, nobody competes for places.
- **Safe sign-in.** KPlayer uses PKCE, so no secret is stored. Tokens stay in the app's local storage and are sent only to Spotify.
- **New features can ask for one more permission.** If a button says "reconnect once", disconnect and connect again.
- **Only Spotify's own player.** KPlayer controls Spotify's player and **never records or copies** audio.
- **Spotify's brand.** Spotify and its logo belong to Spotify AB. KPlayer is not affiliated with or endorsed by Spotify. The logo only appears once Spotify is connected.

### If something goes wrong

- *"Premium required"*: the account you signed in with is not on a Premium plan.
- *Sign-in refused*: in your app's dashboard, open **User Management** and add the email of your Spotify account. Apps in development mode only accept listed accounts.
- *"Authentication failed" in a browser*: use `127.0.0.1`, never `localhost`, and turn off privacy or ad blockers for that page. The Windows app does not have this problem.
- *No sound*: check that **Web Playback SDK** was ticked in step 2, then reconnect.

## Video formats

KPlayer uses the video engine of your system: it stays light and ships no decoders of its own. The list below is for Windows; on Mac, the formats that play may differ.

- **MP4 / MKV / MOV in H.264, WebM (VP8, VP9, AV1)**: play out of the box.
- **HEVC / H.265** (iPhone videos, many recent apps): needs Microsoft's paid extension (about $1, one time): [HEVC Video Extensions](https://apps.microsoft.com/detail/9nmzlz57r3t7). Without it you hear the sound but the picture stays black.
- **ProRes** (editing exports): not supported by Windows. Convert the video to H.264, or to WebM to keep transparency.

## Build

Requirements: Node 18+, Rust (rustup), and on Windows the WebView2 runtime (already in Windows 11).

```powershell
npm install
npm run build      # installer in src-tauri/target/release/bundle/nsis/
npm run dev        # test mode
npm run maquette   # web mock-up on http://localhost:8790, Node only
```

## Make your own design

A design is a small folder: `skin.css` (colours and styles), and optionally `skin.json` (dimensions, position of the controls), `skin.svg` (the drawing), `skin.js` and its fonts. No compiling: zip the folder, then in the K-Player: MENU, Import, "A design". Full guide: [GUIDE-CREATORS.md](moteur-de-skins/GUIDE-CREATORS.md).

## Credits

KPlayer is inspired by the public work of several authors, thanks to them: see [CREDITS.md](CREDITS.md). Fonts: Permanent Marker (Apache 2.0). Animation: [GSAP](https://gsap.com).

## About

Made by **Kalixy**, a music project, as a free tool to share. Skins by artists and designers are welcome.

## Support KPlayer

KPlayer is free and will stay free: no ads, no trackers, no subscription. If you enjoy it, you can buy me a coffee. It helps me keep making music and new designs.

[![Support me on Ko-fi](https://img.shields.io/badge/Ko--fi-Buy%20me%20a%20coffee-ff5e5b?logo=ko-fi&logoColor=white)](https://ko-fi.com/kalixy)

## License

MIT (see `LICENSE`). It covers the code only: the demo track "Silver Medal" is © Kalixy, all rights reserved.
