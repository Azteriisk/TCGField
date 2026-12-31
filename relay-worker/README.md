# TCGField Hosted `wss://` Relay (Cloudflare Workers Free Tier)

Zero-cost (**\$0/month**) cloud WebSocket relay using Cloudflare Workers + **SQLite-backed Durable Objects** with **WebSocket Hibernation**.

- Bridges **Phone 1**, **Phone 2**, and your **ESP32-S3** over encrypted **`wss://`** with **zero PC running on your LAN**.
- Lets phones on `https://tcgfield.azterisk.net` talk directly to your ESP32-S3 (no mixed-content block).
- Lets friends join **PLAY ONLINE** with just a **4-letter room code**.

## Live Deployment

Hosted free on Cloudflare Workers + SQLite Durable Objects:
- Health: **`https://tcgfield-relay.azteriisk.workers.dev/health`**
- WebSocket: **`wss://tcgfield-relay.azteriisk.workers.dev/ws`**

## Deploy Your Own Copy in 3 Commands

```bash
cd relay-worker
npm install
npx wrangler login
npm run deploy
```

Wrangler prints your live URL:

```text
https://tcgfield-relay.<your-subdomain>.workers.dev
```

Your WebSocket endpoint is:

```text
wss://tcgfield-relay.<your-subdomain>.workers.dev/ws
```

## Connect TCGField & ESP32-S3

1. **Web App (`https://tcgfield.azterisk.net`):**
   - Open **PAIR** → **WebSocket / ESP32** → paste `wss://tcgfield-relay.<your-subdomain>.workers.dev/ws` and enter your Room Code (e.g. `DUEL-4821`).
   - *(Optional default for all users)* Set `VITE_RELAY_WS_URL=wss://tcgfield-relay.<your-subdomain>.workers.dev/ws` in Vercel project environment variables and redeploy.
2. **ESP32-S3 Console:**
   - Open `http://<ESP32_IP>/` (or `PAIR` → **Configure ESP32-S3 Wi-Fi & Room (USB)**):
     - **WebSocket Relay Host IP:** `tcgfield-relay.<your-subdomain>.workers.dev` *(no `wss://` prefix needed)*
     - **WebSocket Port:** `443` *(port `443` automatically enables TLS `wss://`)*
     - **Room Code:** `DUEL-4821`

## Local Dev Test

```bash
npm run dev
```

Starts `http://127.0.0.1:8788/health` and `ws://127.0.0.1:8788/ws?room=TEST-1`.
