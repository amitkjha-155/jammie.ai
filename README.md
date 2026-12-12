# Unsorted · Jammie

A mobile-first (and desktop-responsive) 2D HTML5 Canvas web game for founders and creators—find your brand's unsorted problems, shoot them in under 60 seconds, get a `1080×1920` shareable brand card with a personalized insight, and join the [Jammie](https://jammie.ai) waitlist.

**Live:** [https://amitk.tech](https://amitk.tech)

---

## How It Works

1. **5 Adaptive Brand Questions (~15s)**
   - Opens straight on Question 1 (`"your brand has unsorted stuff. let’s shoot it."`, or `"your friend beat 3 brand monsters. your turn."` when arriving from a shared link).
   - **Question 1** comes from the base `Set 1` bank in `config.js`.
   - **Questions 2–5** are generated dynamically via Gemini (`gemini-3.5-flash-lite`) based on your Question 1 answer and prior history, with instant static fallbacks in `config.js`.
   - Every run locks strictly to **3 unsorted** and **2 sorted** topics across `Brief`, `Customer`, `Competitors`, `Voice`, `Memory`, and `AI` (`which hurts more?` / `which have you nailed?`).
2. **Round 1: Clear What's Sorted (~15s)**
   - Aim with touch drag, desktop mouse hover/click, `Arrow`/`WASD` + `Space`, or the `fire` button (`360×640` 9:16 canvas).
   - Blast 6 glossy blueberry balls representing your 2 sorted topics.
3. **Coin & Jam Gun Trade Transition**
   - Bursting the final blue ball awards `1` Jammie coin, followed by a glowing/rocking **Jam Gun** trade spotlight (`trade 1 coin for the jam gun`).
   - Tap the pulsing `jam gun` shop button (or `B`) to upgrade from pellets to jam blobs.
4. **Round 2: Your Unsorted Problems (~15s)**
   - Splat the 3 wobbling Crumpler monsters (`Brief`, `Customer`, `Competitors`, `Voice`, `Memory`, or `AI`).
5. **Share Card, AI Insight, Fixes & Waitlist**
   - Generates an on-device **`1080×1920` PNG** trading card titled from the first monster you shot, featuring a **large personalized brand insight** (prefetched via Gemini), your `nailed:` and `slayed:` badges, and an optional brand name input.
   - Supports mobile Web Share (`navigator.share` with image file) and PNG download + clipboard copy fallback.
   - Displays 1-line Jammie fixes for your 3 problems, an interactive **`ask jammie about your brand`** AI Q&A box, and a pinned **`join the jammie waitlist`** CTA (`?ref=TEAM_TAG`).

---

## Project Structure

```text
.
├── index.html                  # App shell (Questions, Canvas Game, Share Studio)
├── styles.css                  # Responsive mobile 9:16 & desktop studio styles
├── config.js                   # Editable setup, copy, questions, titles, insights, fixes
├── game.js                     # 3:2 question engine, Canvas game, audio, 1080x1920 card & Q&A
├── dev_server.py               # Local static + /api/qa Python server reading .env.local
├── package.json                # Enables ESM ("type": "module") for serverless functions
├── netlify.toml                # Netlify publish & /api/qa -> /.netlify/functions/qa redirect
├── lib/
│   └── qa-core.js              # Shared Gemini API prompt & JSON handler
├── api/
│   └── qa.js                   # Vercel serverless adapter (POST /api/qa)
├── netlify/
│   └── functions/
│       └── qa.js               # Netlify Functions v2 adapter (POST /api/qa)
├── functions/
│   └── api/
│       └── qa.js               # Cloudflare Pages Functions adapter (POST /api/qa)
├── bg/
│   ├── jammie_ai_web_background.svg      # Desktop responsive game background
│   └── jammie_ai_android_background.svg  # Mobile 9:16 responsive game background
└── share/
    ├── brief.html ... ai.html  # 6 static LinkedIn Open Graph share pages
    └── og-brief.png ... og-ai.png        # 1200x627 LinkedIn preview images
```

---

## Configuration (`config.js`)

All setup values and copy live in `CONFIG` inside `config.js`:

- `WAITLIST_URL`: Destination URL (`https://jammie.ai`)
- `TEAM_TAG`: Appended to waitlist links as `?ref=TEAM_TAG`
- `GAME_URL`: Public URL printed on share cards & captions (defaults to `window.location` if blank)
- `AI_ENDPOINT`: Serverless endpoint (`/api/qa`)
- `QUESTIONS`, `CARD_TITLES`, `CARD_INSIGHTS`, `FIX_LINES`, `COPY`

Analytics events (`started`, `finished`, `share tapped`, `arrived from a share`, `waitlist tapped`, `ai question asked`) pass through `window.track(eventName, props)` in `game.js` (automatically forwards to `window.jammieTrack`, `plausible`, or `gtag` if present).

---

## Local Development

1. Create `.env.local` in the project root (already ignored by `.gitignore`):
   ```env
   GEMINI_API_KEY=your_google_ai_studio_key
   ```
2. Start the local server (serves static files and `POST /api/qa`):
   ```sh
   python3 dev_server.py
   ```
3. Open [http://localhost:8765](http://localhost:8765).

---

## Deployment

This repo includes zero-build serverless adapters for **Netlify**, **Vercel**, and **Cloudflare Pages** sharing `lib/qa-core.js`.

On your chosen host:
1. Set environment variable **`GEMINI_API_KEY`** (do **not** commit `.env.local`).
2. Deploy the repository root (`.`):
   - **Netlify:** Uses `netlify.toml` + `netlify/functions/qa.js` (`POST /api/qa`).
   - **Vercel:** Uses `api/qa.js` + `package.json` (`POST /api/qa`).
   - **Cloudflare Pages:** Uses `functions/api/qa.js` (`POST /api/qa`).
