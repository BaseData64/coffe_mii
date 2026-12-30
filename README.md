# Makiiverse

A Wii U / Miiverse-inspired community portal.

## GitHub Pages

1. Upload the contents of this folder to the repository root (so `index.html` is at the root).
2. Open **Settings → Pages** in GitHub.
3. Select **Deploy from a branch**, choose the `main` branch and `/ (root)`.
4. Open the published Pages URL.

Makiiverse uses hash-based public-profile routes on GitHub Pages so a shared profile opens correctly without server-side rewrite rules. A profile link looks like:

`https://YOUR-ACCOUNT.github.io/YOUR-REPOSITORY/index.html#/user/123456789/`

The nine-digit Profile ID is generated and stored in Firebase. The **Share Profile** control copies the link on browsers without the native share sheet, or opens the device share sheet when available. Public profile pages can be viewed without signing in; account actions such as publishing and editing still require authentication.

## Firebase notes

The deployed site still uses the Firebase project configured in the JavaScript modules. Confirm that the Realtime Database rules published in Firebase match `database.rules.json`, and add the GitHub Pages hostname to Firebase Authentication's authorized domains if users need to sign in from the published site.

## Community catalog

The Communities home is rendered from `js/23-communities.js`. It contains nine Wii U game communities, grouped into Adventure & Creation, Multiplayer & Competition, and Party & Minigames, plus the separate General community. The catalog uses the existing Wii U game artwork in `img/COMMU WiiU v24`. New Wii U game cards should be added to that file with a unique `id`, an image path, a description, and a section ID. Keep the existing community IDs unchanged so previously published posts remain associated with their communities.

When adding community IDs, update the accepted `communityId` values in `database.rules.json` as well. Publish the updated Realtime Database rules in Firebase; uploading the site files alone does not update the rules already deployed in Firebase.

## Public profile link previews (Cloudflare Workers)

The `cloudflare/` folder contains a Worker that generates Open Graph/Twitter preview metadata for shared profile URLs. It displays the Mii face, Mii name, bio, lifetime Mii Clicker points, and public post count. The Worker has been preconfigured to redirect to this GitHub Pages site: `https://basedata64.github.io/coffe_mii/` (hash-based profile routing).

Deploy the Worker by following `cloudflare/README.md`. After Cloudflare creates the Worker, copy its `.workers.dev` URL into `js/00-profile-share-config.js` and publish the updated site files. Until that final URL is configured, profile sharing continues to use the existing direct Makiiverse URLs.
