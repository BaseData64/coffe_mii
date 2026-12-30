# Makiiverse profile share previews (Cloudflare Workers)

This Worker generates server-rendered Open Graph/Twitter metadata for public profile links. Normal visitors are redirected to the existing Makiiverse profile page; link-preview bots receive the Mii face, Mii name, bio, lifetime Mii Clicker points, and public post count.

## Deploy from the Cloudflare dashboard

1. Open **Workers & Pages** in the Cloudflare dashboard.
2. Choose **Create application → Create Worker** and name it `makiiverse-profile-share`.
3. Choose **Edit code**, replace the starter code with the full contents of `profile-share-worker.js`, then **Deploy**.
4. In the Worker, open **Settings → Variables and Secrets → Variables** and add:

   - `APP_BASE_URL`: your Makiiverse hosting base URL, without the final slash or `index.html`.
   - `APP_ROUTE_MODE`: `hash` for GitHub Pages; `path` for Firebase Hosting or a host configured to rewrite `/user/123456789/` to `index.html`.
   - `FIREBASE_DATABASE_URL`: `https://maki-s-bio-default-rtdb.firebaseio.com` (already the current project endpoint).

   GitHub Pages example: `APP_BASE_URL=https://YOUR-USERNAME.github.io/YOUR-REPOSITORY`, `APP_ROUTE_MODE=hash`.
   Root-domain/Firebase Hosting example: `APP_BASE_URL=https://YOUR-DOMAIN`, `APP_ROUTE_MODE=path`.

5. Save the variables and redeploy if Cloudflare prompts you.
6. Copy the Worker URL ending in `.workers.dev` from its overview page.
7. Open `js/00-profile-share-config.js` in the Makiiverse project and set `window.MAKIIVERSE_PROFILE_SHARE_BASE` to that URL, without a trailing slash. Upload the updated Makiiverse files to GitHub Pages/your current host.

## Test

After deploying and configuring the Worker, open:

- `https://YOUR-WORKER.YOUR-SUBDOMAIN.workers.dev/u/123456789`
- `https://YOUR-WORKER.YOUR-SUBDOMAIN.workers.dev/u/123456789/mii.png`

Replace the sample ID with a real nine-digit Profile ID. The first URL should redirect your browser to the real profile. The second redirects directly to the same public Mii archive image URL used by Makiiverse's profile renderer. The Open Graph `og:image` metadata also points directly to that archive, avoiding a server-side image fetch through Cloudflare. Share the first URL in WhatsApp/Discord to test the preview. Preview platforms cache cards, so after changes use their official preview/debugger refresh tools if available.

## Data access

The Worker reads only existing public Realtime Database paths: `public_users/{ProfileID}`, `mii_clicker`, and `posts`. The current database rules already allow public reads for these paths. No Firebase Admin key, private account data, or service-account secret is used. Points are lifetime `mii_clicker/{uid}/clicks`; post count matches the public profile page's `posts` filtered by `autor`.
