# Deploying Family Holiday Funtimes to a Brand-New Firebase Project

Follow these steps to deploy **Family Holiday Funtimes** to your own Firebase project (Cloud Firestore `(default)` database + Firebase Hosting).

## 1. Prerequisites

- Node.js 20+
- Firebase CLI installed globally (`npm install -g firebase-tools`)
- Logged into Firebase (`firebase login`)

## 2. Create & Configure Your Firebase Project

1. In the [Firebase Console](https://console.firebase.google.com/), create a new project (e.g., `holiday-party-fun`).
2. Enable **Cloud Firestore** with the `(default)` database in your preferred region.
3. Under **Project Settings → Your Apps**, register a **Web App** and copy its configuration values (`apiKey`, `authDomain`, `projectId`, `storageBucket`, `messagingSenderId`, `appId`).
4. Copy `.env.example` to `.env` and fill in your new Web App values:

```env
VITE_BASE_PATH="/"
VITE_FIREBASE_API_KEY="your-api-key"
VITE_FIREBASE_AUTH_DOMAIN="your-project-id.firebaseapp.com"
VITE_FIREBASE_PROJECT_ID="your-project-id"
VITE_FIREBASE_STORAGE_BUCKET="your-project-id.firebasestorage.app"
VITE_FIREBASE_MESSAGING_SENDER_ID="your-messaging-sender-id"
VITE_FIREBASE_APP_ID="your-app-id"
VITE_FIREBASE_DATABASE_ID="(default)"
```

5. Update `.firebaserc` with your new Firebase Project ID:

```json
{
  "projects": {
    "default": "your-project-id"
  }
}
```

## 3. Optional: Create a Dedicated Hosting Site

```bash
firebase hosting:sites:create holiday-party-fun
```

If using a secondary hosting site, add `"site": "holiday-party-fun"` inside `"hosting"` in `firebase.json`.

## 4. Validate, Build, and Deploy

```bash
npm install
npm run lint
npx eslint firestore.rules
npm run build
firebase deploy --only firestore,hosting
```

## 5. Join Codes

- **Players:** `FAM`
- **Presenter Screen (`/presenter`):** `FAM123`
- **Game Master Console (`/host`):** `FAM321`
