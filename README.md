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
