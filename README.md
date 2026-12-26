# Family Holiday Funtimes

**Family Holiday Funtimes** is a real-time multiplayer holiday trivia and live drawing party Progressive Web App (PWA) designed to be screen-shared on a TV, projector, or video call (such as Microsoft Teams or Zoom) while family and friends play live from their phones.

Styled in deep holiday velvet crimson and sparkling animated gold, the app coordinates three synchronized roles in real time using Cloud Firestore—no individual accounts or downloads required.

---

## Key Features

- **Three Synchronized Screens**
  - **Player Controller (`/`)** — Mobile-friendly phone experience for answering trivia, drawing live on a touch canvas with brush color/size/undo tools, submitting guesses, and tracking live rank.
  - **Presenter Broadcast Screen (`/presenter`)** — Clean, TV-ready stage with animated holiday string lights, twinkling gold stardust, 8-direction magical stardust wipe transitions between rounds, QR code lobby join card, live drawing mirror, and synthesized holiday sound effects.
  - **Game Master Console (`/host`)** — Dedicated control deck for the host to configure round counts and timers, lock/unlock the room, kick players, moderate drawing guesses with one-tap overrides, advance phases, or start a fresh lobby.
- **Rich Holiday Content Database**
  - **190 Unique Holiday Trivia Questions** across 21 festive categories—including *Home Alone*, *The Grinch (2018)*, *How the Grinch Stole Christmas (2000)*, *The Nightmare Before Christmas*, *National Lampoon's Christmas Vacation*, *A Christmas Story*, *The Santa Clause*, *Jingle All the Way*, iconic holiday movie quotes, Christmas around the world, and New Year's facts—each paired with a fun fact revealed after the round.
  - **125 Unique Holiday Drawing Prompts** (105 classic festive prompts + 20 cheeky adult-holiday prompts mixed in) with accepted aliases and automatic **2-letter misspelling tolerance** plus holiday-prefix normalization.
  - **Smart Repeat Prevention** — Tracks previously played trivia questions and drawing prompts locally so back-to-back games pull fresh content until the entire bank is cycled.
- **Fair Pacing & Whole-Number Scoring (100-Point Party Scale)**
  - **Randomized Round Interleaving** — Every match starts with trivia and automatically places a random **2 to 5 trivia questions** between every drawing round, with fair artist rotation so everyone gets a turn to draw before anyone repeats.
  - **Trivia Scoring** — `+100 pts` for a correct answer, plus `+10 pts` for the fastest correct player (determined by server timestamp).
  - **Drawing Scoring** — `+100 pts` for every player who guesses the drawing correctly; the artist earns `0–100 pts` (in clean multiples of 5, scaling fairly for any group size with full 100-point credit at 75% correct) plus a `+10 pts` **Full-Room Sweep** bonus if everyone guesses it right.
  - **Flexible Host Overrides** — The Game Master can override any drawing guess as correct or incorrect during reveal, and scores recalculate deterministically.
- **Festive Audio & Finale Showmanship**
  - **Looping Pre-Game Lobby Music** — Orchestral holiday ambient music smoothly fades in and loops on the Presenter screen before the game starts, fades out cleanly when play begins, and syncs with the Presenter mute button.
  - **Intelligent Sleigh Jingle Bells** — Cooldown-gated synthesized jingle bells chime for special milestones (first guest arriving, every 4th guest, full-room trivia sweeps, drawing sweeps, champion reveal, and occasional round starts).
  - **Drumroll & Last-to-First Finale** — At the end of the game, the Presenter performs a synthesized snare drumroll, counts up from last place to 1st place with animated score count-ups and ascending chimes, and crowns the Holiday Champion before revealing the full podium.

---

## How It Works

### 1. Open the App & Enter a Join Code

Everyone visits the same URL (`/`). The join code entered on the welcome screen determines which role opens:

| Role | Join Code | Route | Purpose |
| :--- | :--- | :--- | :--- |
| **Players (Guests)** | `FAM` | `/` | Join the lobby with your name and play from your phone |
| **Presenter (TV / Screen Share)** | `FAM123` | `/presenter` | Full-screen shared display with QR code, animations, and audio |
| **Game Master (Host)** | `FAM321` | `/host` | Private control console to configure settings and run the show |

### 2. Lobby & Match Setup

1. Open the **Presenter Screen** (`FAM123`) on a TV or shared screen—ambient holiday music fades in and guests can scan the QR code or type `FAM` on their phones.
2. Open the **Game Master Console** (`FAM321`) on a second device or browser tab to set the number of trivia questions (1–50), drawing rounds (0–15), and timers (or use one-tap presets like *Brisk* or *Relaxed*).
3. Click **Start Game** once everyone has joined.

### 3. Playing Rounds

- **Trivia Rounds**: Players answer A/B/C/D on their phones before the timer expires. During reveal, the correct answer, fastest player badge, and a holiday fun fact appear on screen.
- **Drawing Rounds**: One player is spotlighted as the Artist and given a secret holiday prompt to draw live while everyone watches strokes sync in real time. Guests submit guesses during the guessing phase, followed by a reveal with automatic fuzzy matching and optional host overrides.
- **Mid-Game & Final Leaderboard**: Standings update with competition-style tie ranks (`1`, `T2`, `T2`, `4`) and culminate in the drumroll last-to-first finale reveal.

---

## Architecture

- **Frontend**: React 19, TypeScript, Tailwind CSS v4, Vite 8, `vite-plugin-pwa`, Lucide icons, Web Audio API synthesizer.
- **Real-Time Backend**: Cloud Firestore (`rooms/FAM`, `players`, `strokes`, `secrets`, `triviaBank/default`, `drawingBank/default`) with declarative security rules in `firestore.rules`.
- **Dev Server**: Lightweight Express + Vite middleware server (`server.ts`) for local development; production builds (`npm run build`) output a pure static SPA in `dist/`.

---

## Local Development

```bash
npm install
npm run dev
```

The development server runs at `http://localhost:3000` (with a health endpoint at `GET /api/health`).

### Tests, Linting & Build

```bash
npx tsx --test src/shared/gameTypes.test.ts
npm run lint
npm run rules:lint
npm run build
```

---

## Deployment

- **GitHub Pages (Ready Out of the Box)**: This repository includes `.github/workflows/deploy-pages.yml`, automatic `BASE_URL` asset resolution, and a generated `404.html` + `.nojekyll` SPA fallback. Push to `main`, then in your GitHub repository open **Settings → Pages** and set **Source** to **GitHub Actions**—your site will build and publish automatically.
- **Firebase Hosting & Firestore**: See [DEPLOY.md](./DEPLOY.md) for configuring a brand-new Firebase project, deploying `firestore.rules`, and publishing with Firebase Hosting.
