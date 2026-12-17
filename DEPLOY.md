# efootball23-java

## Online input-buffer and frame-pacing fixes

Online gameplay now retries a simulation frame promptly when its expected tick arrives just after a queue check, rather than waiting for the next 52 ms frame poll. Frame calls remain serialized; input buffering, ordering, pause/replay handling, and negotiated 0–3 tick settings are unchanged. This pacing fix is included in the browser build and has not been deployed.

The **Graphics → Online play → Input buffer** control now offers Off, 1, 2, or 3 ticks. The first live samples prime the buffer without blocking match startup; the selected delay is used once the queue fills. For a match, both players use the same setting (the relay applies the higher choice). The pause menu and instant replay read your controls immediately, while live online gameplay keeps the selected input delay.


A single Cloudflare Worker serves the browser game and its multiplayer relay. It uses Cloudflare Workers Static Assets and a SQLite-backed Durable Object with WebSocket hibernation. No separate server, build, database setup, or secrets are needed. This is a deploy-only copy: keep the original archive if you need to rebuild the game.

## Online matchmaking startup fix

Select **Multiplayer → Online** once. A repeated Online start keeps the existing connection instead of replacing it. If the first connection fails before entering the queue, the browser tries again automatically (up to two retries); Cancel still stops the attempt. Disconnections after joining the queue or starting a match are not silently retried.

If you already run this game as a Cloudflare Worker, deploy the full updated project to the same Worker using the instructions below. Extracting this ZIP or opening `site/index.html` in a browser does not update the hosted game.

## Deploy

1. Install **Node.js 22.12 or newer** (with npm) and sign in to your Cloudflare account. In the Cloudflare dashboard, set up a `workers.dev` subdomain under Workers & Pages if your account doesn’t have one.
2. Extract the ZIP and open a terminal in the **`efootball23-java` folder**, where `wrangler.jsonc` is.
3. Run:

   ```sh
   npx --yes wrangler@4.166.0 login
   npx --yes wrangler@4.166.0 deploy
   ```

4. Open the HTTPS URL that Wrangler prints, typically `https://efootball23-java.<your-subdomain>.workers.dev`. Share that **same URL** with the other player. Don’t upload just `site/` to Cloudflare Pages: the game also needs the Worker and Durable Object configured in this ZIP.

To preview locally before deploying, run `npx --yes wrangler@4.166.0 dev` from the same folder and open the URL it prints. The multiplayer relay runs in the local Workers runtime. Cloudflare’s Free plan supports SQLite-backed Durable Objects; check [limits and pricing](https://developers.cloudflare.com/durable-objects/platform/pricing/) before sharing the site widely.

## Play online

- In each browser, open **Main Berdua → Online** to join the public matchmaking queue. Players are paired two at a time.
- To play privately, choose **Main Berdua → LAN Host**, then send the 10-character code to the other player. They open the same game URL and choose **LAN Join Code**. Despite the menu name, this works over the internet; you do not have to be on the same Wi-Fi. Anyone with the code can try to join, so share it privately.
- Use a current browser with WebAssembly GC support, such as current Chrome, Edge, or Firefox. Tap or click the game once if your browser blocks autoplay.

## Check your deployment

1. Visit `/api/e23/health` on your new site. It should return `{"ok":true,"relay":"e23"}`. This checks the Worker route, not a full match.
2. Open the game in two browser windows (ideally on different devices). Host a private room, join using its code, and play briefly to check that both devices respond. Then try **Online** with both windows to check public matchmaking.
3. If multiplayer fails but the game loads, confirm both players opened the same deployment URL. In browser DevTools, the `wss://…/api/e23/socket` request should upgrade with HTTP `101`. Opening that path as an ordinary web page instead returns `426` by design.

For an optional custom hostname, add a **Custom Domain** to this Worker under **Settings → Domains & Routes** in Cloudflare. Share that hostname with both players; the browser uses its own origin for the relay automatically.

The original game and audio assets are unchanged. See the enclosed third-party notices, and make sure you’re allowed to publish the included game and audio assets before sharing a public link.

## PES 2016 browser shell

The floating balls open the Controls, Graphics, Cheers, and Downloads panels from the supplied PES 2016 website. The playable browser game is still E23; Downloads contains the original PES 2016 JAR, not an E23 JAR. Use **Graphics → Online play → Input buffer** to choose 3 ticks (default), 2 ticks, or Off. Start a fresh match after changing it. Both players use the higher setting; set both to Off for a baseline. Both players must reload the updated website after the Worker is deployed. Use Main Berdua to start matchmaking or open a private room. To preview offline, run `python -m http.server 8000 --directory site` from this folder and open `http://localhost:8000/`. Static preview does not run the relay.
