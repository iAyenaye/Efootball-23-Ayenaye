# eFootball 23 (Java) — Browser Edition

[**▶ Play the game online**](https://efootball23-java.ayenaye.workers.dev/)

*eFootball 23* is a Java ME (J2ME) mobile football game. This project runs it in a modern web browser (compiled to WebAssembly) and adds online multiplayer, so you can play it on a phone or PC without a Java phone.

## Features
- Plays in the browser, no install needed (touch, keyboard and gamepad friendly)
- Online multiplayer: public matchmaking queue, or a private room with a 10-character code (works over the internet)
- Adjustable online input buffer (Off, 1, 2 or 3 ticks) to trade input delay for smoothness
- Controls, Graphics, Cheers and Downloads panels
- Low Memory mode (forces Normal 2D in the match and camera menu)
- Download the Java ME `.jar` to play on a real phone or emulator

## Fixes and updates
- Online frame-pacing fix: late input ticks are retried promptly
- Online matchmaking startup fix: automatic retry if the first connection fails
- Pause menu and instant replay respond immediately online
- Overhead HUD spacing adjusted in Normal 2D; stamina no longer drains from the exertion updater

## How it works
A single Cloudflare Worker serves the game and its multiplayer relay (Workers Static Assets plus a SQLite-backed Durable Object over WebSocket). See [`DEPLOY.md`](DEPLOY.md) for deployment and testing steps, and `BUILD-VALIDATION.txt` for what was tested.

## Disclaimer
This is an unofficial fan project and is not affiliated with or endorsed by Konami or the eFootball / PES rights holders. Game names, content and third-party assets remain the property of their respective owners. No license to redistribute those materials is granted by this repository, and the repository is public for source availability only.
