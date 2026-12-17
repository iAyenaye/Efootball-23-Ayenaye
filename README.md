# eFootball 23 (Java) — Browser Edition

[**▶ Play the game online**](https://efootball23-java.ayenaye.workers.dev/)

eFootball 23 (Java) is a Java ME (J2ME) mobile football game. This project ports it to run in a web browser (WebAssembly) with online multiplayer, plus new features and fixes. It's a mod of the original PES 2011 JAR, as far as I know. The `.jar` version is also available: open the site and click the PES ball.

## What's new
- **Hold # to Sprint:** helpful if you struggle with double-tapping or prefer a controller
- **Camera views:** added Tele, DW and Blimp
- **Player indicators:** choose indicators, P1/P2 labels, player names above heads, or hide them
- **Text size** options (some sizes may look slightly off depending on the font)
- **Font styles:** several fonts to customize the look
- **Pass target indicator:** the player you're passing to also gets an indicator above their head
- **Lag fixes** and **text placement fixes**
- **Low Memory option** (eFootball 23 only): helps with memory issues on older phones; tested on a Nokia 5130
- Modern controls and a custom UI (floating balls for Controls, Graphics, Cheers and Downloads)

## Multiplayer
- **Online (browser):** public matchmaking or private rooms with a 10-character code. Still a work in progress; there can be frame drops when both players are in an online match.
- **LAN (JAR version):** Radmin VPN (PC only), ZeroTier (phones and PC), or local network. LAN is currently the most reliable option.
- The server address and port are editable in the JAR versions, so you can host your own server and share the address and port with other players.

## Download the .jar
- [eFootball 23 Java by Ayenaye (.jar)](https://www.mediafire.com/file/pi9i3d7lmmji3px/efootball23-java-by-ayenaye.jar/file)

You can also download it from the website by clicking the PES ball.

## Play on emulators
- PC: [KEmulator 2.22.1](https://github.com/shinovon/KEmulator/releases/tag/v2.22.1)
- Android: [J2ME Loader (GitHub)](https://github.com/nikita36078/J2ME-Loader/releases/tag/1.8.2) or [J2ME Loader (Google Play)](https://play.google.com/store/apps/details?id=ru.playsoftware.j2meloader&hl=en)

## How it works
A Cloudflare Worker serves the game and the multiplayer relay (Workers Static Assets plus a SQLite-backed Durable Object over WebSocket). See [`DEPLOY.md`](DEPLOY.md) for deployment steps.

## Feedback and community
Suggestions, feature requests and bug reports are welcome. If you have another PES Java version or you're a modder and want these features added to it, let me know. Player transfers aren't planned.
- Discord: https://discord.gg/tMEt9cnbJ
- X: https://x.com/iAyenaye/

## Disclaimer
This is an unofficial fan project and is not affiliated with or endorsed by Konami or the eFootball / PES rights holders. Game names, content and third-party assets remain the property of their respective owners. No license to redistribute those materials is granted by this repository, and the repository is public for source availability only.
