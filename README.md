# Family Holiday Funtimes

A real-time multiplayer holiday trivia and live drawing party Progressive Web App (PWA) designed to be screen-shared on a TV or video call (such as Microsoft Teams) while guests play from their phones.

## Views & Join Codes

Everyone opens the same landing URL (`/`):

- **Player Controller (`/`)** — Join Code: `FAM`
- **Presenter Broadcast Screen (`/presenter`)** — Join Code: `FAM123`
- **Game Master Console (`/host`)** — Join Code: `FAM321`

## Local Development

```bash
npm install
npm run dev
```

The Express + Vite dev server starts on `http://localhost:3000` with health check at `GET /api/health`.

## Verification & Deployment

```bash
npm run lint
npx eslint firestore.rules
npm run build
```

See [DEPLOY.md](./DEPLOY.md) for deploying to a brand-new Firebase project and Firebase Hosting.
