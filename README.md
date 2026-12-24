# Life OS — Personal Notion-like PWA (GitHub Pages + Neon)

A cozy, Android-native-feeling Progressive Web App (PWA) combining **Goals**, **nested Pages & Tables**, **Tasks**, a **Calendar view**, **interconnected page links**, and your **RM Spending Journal** — hosted free on **GitHub Pages** and synced to **Neon PostgreSQL** through a lightweight **Cloudflare Worker** API bridge.

## Folder Structure

```
personal-life-os/
├── index.html              # Complete frontend (Home, Goals/Pages, Calendar, Spending)
├── manifest.json           # Android PWA manifest (standalone app experience)
├── sw.js                   # Offline service worker
├── schema.sql              # Neon Postgres database schema
├── icons/
│   ├── icon-192.png
│   ├── icon-512.png
│   └── apple-touch-icon.png
└── worker/
    ├── worker.js           # Secure Cloudflare Worker API bridge for Neon
    ├── package.json
    └── wrangler.toml
```

---

## Step 1: Set Up Neon PostgreSQL (Database)

1. Sign in at **https://console.neon.tech** and create a free project.
2. Open the **SQL Editor** in your Neon dashboard.
3. Paste the entire contents of `schema.sql` and click **Run**.
4. Copy your **Connection string** (starts with `postgresql://...`) from the Neon dashboard. Keep it private!

---

## Step 2: Deploy the Cloudflare Worker (Secure API Bridge)

> Why? GitHub Pages is static, so putting your Neon `DATABASE_URL` inside `index.html` would expose it publicly. This free Cloudflare Worker keeps your database URL secret and protects your endpoints with a personal `API_KEY`.

1. Install Node.js (v18+) if you don't have it yet.
2. In your terminal, go into the `worker/` folder:
   ```bash
   cd worker
   npm install
   ```
3. Log in to Cloudflare (free account):
   ```bash
   npx wrangler login
   ```
4. Store your Neon connection string and invent a strong personal API key as encrypted secrets:
   ```bash
   npx wrangler secret put DATABASE_URL
   # Paste your Neon postgresql://... string

   npx wrangler secret put API_KEY
   # Enter any strong random password/token you'll paste into the app settings
   ```
5. Deploy the worker:
   ```bash
   npx wrangler deploy
   ```
6. Copy the deployed Worker URL shown in your terminal (e.g. `https://life-os-api.yourname.workers.dev`).

---

## Step 3: Host on GitHub Pages

1. Create a new GitHub repository (e.g. `life-os`).
2. Upload `index.html`, `manifest.json`, `sw.js`, and the `icons/` folder to the root of the repository. (You do **not** need to upload `schema.sql` or `worker/` to GitHub Pages, though it's safe since there are no secrets in them.)
3. Go to **Settings → Pages** in your GitHub repository.
4. Under **Build and deployment**, set **Source** to **Deploy from a branch**, pick `main` and `/ (root)`, then click **Save**.
5. Wait ~1 minute and open your GitHub Pages URL on Chrome on Android.

---

## Step 4: Install as an Android App & Connect Neon

1. Open your GitHub Pages URL in **Chrome on Android**.
2. Tap the **⋮ menu** → **Add to Home screen** / **Install app**.
3. Open **Life OS** from your home screen.
4. Tap the **⚙️ Settings** icon in the top right.
5. Paste your **Worker URL** and your **Personal API Key**, then tap **Save & Sync Now**.
6. The status dot next to the title will turn **green** when synced with Neon.

> Note: Even before connecting Neon, the app works immediately offline using `localStorage`.
