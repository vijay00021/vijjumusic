# VijjuMusic

A private, ad-free personal cloud music streaming Progressive Web App (PWA) designed for daily listening on desktop and iPhone without App Store distribution or paid streaming APIs.

## Features

- **Private Owner Authentication**: Email/password sign-in via Supabase Auth with public registration disabled and persistent sessions.
- **MP3 Cloud Upload & Metadata Extraction**: Multi-file drag-and-drop uploads with automatic ID3 tag extraction (`music-metadata`), client-side cover art compression, SHA-256 duplicate detection, inline metadata editing (English & Telugu Unicode), and partial-upload rollback cleanup.
- **Secure Private Streaming**: Audio and album artwork live in private Supabase Storage buckets and stream on demand using short-lived signed URLs with automatic expiration recovery.
- **Persistent Global Player & Media Session**: Single `HTMLAudioElement` across all routes, drag-and-drop queue, Play Next / Add to Queue, shuffle, repeat (`off` / `all` / `one`), sleep timer (`15/30/45/60m` + end of song), desktop keyboard shortcuts, and iOS lock-screen / Bluetooth controls.
- **Playlists, Favourites & Stats**: Custom playlists (custom covers or auto-generated 2×2 mosaics, drag-and-drop track reordering), synced Liked Songs, date-grouped Listening History, and real-time Listening Statistics.
- **PWA & Opt-In Offline Playback**: Installable Home Screen app (`VijjuMusic`) with user-isolated IndexedDB offline storage (cleared automatically on logout) and non-interruptive update prompts.

## Technology Stack

- **Frontend**: React 19, Vite 8, Tailwind CSS v4, React Router v7, Zustand, Lucide React
- **Metadata & PWA**: `music-metadata`, `vite-plugin-pwa` (Workbox)
- **Backend & Storage**: Supabase Auth, PostgreSQL (with Row Level Security), Private Storage Buckets
- **Hosting**: Netlify (Static SPA + CDN + HTTPS)

## Architecture

```text
React + Vite PWA (Netlify HTTPS)
 ├── Single Global HTMLAudioElement + Media Session API
 ├── IndexedDB (vijjumusic_offline_v1 — user-isolated offline tracks)
 └── Supabase Client (HTTPS + WSS Realtime, Anon/Publishable Key + User JWT)
       ├── Supabase Auth (owner-only account)
       ├── PostgreSQL + RLS (profiles, songs, playlists, playlist_songs,
       │                     favourites, listening_history, playback_state)
       └── Private Storage Buckets (`songs`, `artwork` — signed URLs only)
```

## Local Development

1. **Install dependencies** (requires Node.js `>=22.12.0`):
   ```powershell
   npm install
   ```
2. **Configure environment variables**:
   ```powershell
   Copy-Item .env.example .env
   ```
   Fill in `.env` with your Supabase Project URL and public anon/publishable key:
   - `VITE_SUPABASE_URL`
   - `VITE_SUPABASE_ANON_KEY`
   - `VITE_APP_NAME=VijjuMusic`
3. **Run locally**:
   ```powershell
   npm run dev
   ```
4. **Lint & build**:
   ```powershell
   npm run lint
   npm run build
   ```

## Supabase Setup

1. Run [supabase/schema.sql](supabase/schema.sql) in the Supabase SQL Editor to create tables, indexes, triggers, RLS policies, and private `songs` / `artwork` storage buckets.
2. Run [supabase/migrations/phase5_playback_state.sql](supabase/migrations/phase5_playback_state.sql) and [supabase/migrations/phase6_permissions_and_sync.sql](supabase/migrations/phase6_permissions_and_sync.sql).
3. Create your owner account in **Authentication → Users** and disable **Allow new users to sign up**.
4. Under **Authentication → URL Configuration**, set **Site URL** and **Redirect URLs** to your production Netlify HTTPS URL (`https://vijjumusic.netlify.app` or your assigned site URL) and `http://localhost:5173`.

## Production Deployment (GitHub + Netlify)

1. Push the project to a private GitHub repository (`vijjumusic`).
2. Import the repository into Netlify (`npm run build`, publish `dist`, branch `main`).
3. Add `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`, and `VITE_APP_NAME=VijjuMusic` under **Site configuration → Environment variables**.
4. Deploy and verify HTTPS, SPA route refreshes, and `manifest.webmanifest`.

## iPhone PWA Installation

1. Open your deployed HTTPS URL in **Safari** on iPhone.
2. Sign in with your owner credentials.
3. Tap **Share → Add to Home Screen**, confirm the name **VijjuMusic**, and tap **Add**.
4. Launch **VijjuMusic** from your Home Screen and sign in once inside the standalone app.

## Security Considerations

- `VITE_*` variables are bundled into frontend JavaScript and are publicly inspectable—never put `service_role` or secret keys in `.env` or Netlify client variables.
- Data security is enforced server-side by Supabase Auth JWTs, PostgreSQL **Row Level Security (RLS)** on every table, and private Storage policies scoped to `<auth.uid()>/...`.
- Service worker caching excludes authenticated Supabase REST/Auth/Storage endpoints; offline IndexedDB audio is keyed by `userId` and cleared automatically on sign-out.

## Known Browser & iOS Limitations

- iOS Safari/Chrome enforces hardware-only volume (`audio.volume` is read-only).
- iOS blocks unmuted autoplay on fresh page load; restored sessions wait for one tap.
- Apple may evict cached website storage under low-storage conditions or prolonged inactivity.
- Safari and the installed Home Screen PWA keep separate cookie/storage sessions, so you sign in once inside the Home Screen app.
