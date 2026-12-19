# Deployment

Inventory is a static site. Anything that can serve files can host it.

## GitHub Pages with the included workflow (recommended)

1. Create a repository, for example `Inventory`, and push this project to the `main` branch.
2. Open **Settings → Pages**. Under **Build and deployment**, set **Source** to **GitHub Actions**.
3. Push a commit, or run **Actions → Deploy to GitHub Pages → Run workflow**.
4. After the run finishes, your site is at `https://<user>.github.io/<repo>/`.

The workflow validates the project, bundles and minifies the styles and scripts into `app.css` and `app.js`, minifies `index.html`, fills in the absolute URLs used by the social preview tags, and publishes the result. The readable source stays in the repository.

If you fork the project, replace `eulercodes/Inventory` in `README.md`, `CONTRIBUTING.md` and `.github/ISSUE_TEMPLATE/config.yml` with your own user and repository name. Upload `assets/social-preview.png` under **Settings → General → Social preview** so links to the repository show the banner.

## Repository settings

Set these on the repository page so it is easy to find and looks right when shared.

| Setting | Value |
| :-- | :-- |
| About → Description | `Offline-first inventory and shopping tracker with workspaces. No server, no account. Photos, providers, prices, payment plans, reminders, themes.` |
| About → Website | `https://eulercodes.github.io/Inventory/` |
| About → Topics | `inventory`, `inventory-management`, `shopping-list`, `gear-tracker`, `workspaces`, `offline-first`, `vanilla-javascript`, `html`, `css`, `javascript`, `json`, `no-dependencies`, `privacy`, `pwa`, `github-pages`, `dark-mode`, `rtl` |
| Settings → General → Social preview | Upload `assets/social-preview.png` (1280 x 640) |

## GitHub Pages from a branch

You can also choose **Deploy from a branch** and select `main` and `/ (root)`. The app works in that mode, but the files are served unminified and the social preview tags keep their `__SITE_URL__` placeholder, so link previews will not show an image. The `.nojekyll` file is already included.

## Offline use

The build copies `sw.js` into the site and stamps it with the package version. On GitHub Pages and any https host the page caches itself after the first visit. Serve the whole folder from one origin, and keep `sw.js` in the same folder as `index.html` so it covers the whole app.

## Use your own data

The page loads `LIBRARY.json` from the same folder on startup. To publish your own library, replace the sample `LIBRARY.json` and the `images/` folder, then commit.

Everything in a public repository is public. If your library holds anything private, use a private repository (Pages for private repositories needs a paid plan) or leave `LIBRARY.json` out of the repository and link a local copy in your browser instead. Without a `LIBRARY.json` on the server, the app starts with its welcome dialog.

## Other hosts

Copy the contents of `dist/` after `npm run build`, or just copy the repository files, to any static host such as Netlify, Cloudflare Pages, Vercel or your own server. No special rewrite rules are needed.

```bash
npm install
SITE_URL=https://example.com/inventory npm run build
```

## Custom domain

Add the domain under **Settings → Pages → Custom domain**, create the DNS records GitHub lists, and enable **Enforce HTTPS**. GitHub adds the `CNAME` file for you.

## HTTPS

Linking a file and moving photos to a folder use browser APIs that require a secure context. GitHub Pages and `localhost` both qualify.

## Local preview

```bash
npm run serve
```

Then open <http://localhost:8000>.
