# Form: personal training app

A single-page phone app (plain HTML and JavaScript) plus a small Cloudflare Worker.
The Worker serves the app and relays calls to the Garmin Personal API so your key never reaches the browser.

## Layout
- `public/index.html`: the whole app. Your data is saved in the browser (localStorage).
- `src/index.js`: the Worker. Routes: `/test`, `/dash`, `/api/*` (Garmin relay), `/food/*` (Open Food Facts relay).
- `wrangler.jsonc`: Worker config. The name `garmin-relay` matches the existing Worker, so secrets carry over.
- `CHANGELOG.md`: what changed and when.

## Secrets (never commit these)
Set in Cloudflare, Worker settings, Variables and Secrets:
- `GARMIN_API_KEY`: your Garmin Personal API key
- `APP_PASSCODE`: a long random passcode the app sends with each request

## Deploy
Recommended: in Cloudflare, open the Worker, go to Settings, Builds, and connect this GitHub repo.
Every push to `main` then deploys automatically.

Manual: `npm install` then `npx wrangler deploy`.

## Use
Open the Worker address on your phone, go to the Garmin tab, tap Connect Garmin, and enter the passcode.
Then add the page to your home screen.
