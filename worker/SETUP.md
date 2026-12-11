# Setting up push alerts (one time, about 15 minutes)

The website can't check for new warnings while it's closed, so a small free
program on Cloudflare does it: every minute it asks the National Weather
Service about each location that has alerts turned on, and sends a
notification when a new warning appears.

Everything below happens in a web browser. A computer is easiest.
Cloudflare's menus move around from time to time; if a name doesn't match
exactly, look for the closest one.

## 1. Create a free Cloudflare account

Go to https://dash.cloudflare.com/sign-up and sign up. The free plan is enough.

## 2. Make a storage space for the alert list

1. In the left menu open **Storage & databases → Workers KV** (sometimes just **KV**).
2. **Create** a namespace called `hazard-watch-subs`.

## 3. Create the worker

1. In the left menu open **Compute → Workers & Pages**, then **Create → Start with Hello World**.
2. Name it `hazard-watch-alerts` and press **Deploy**.
3. Press **Edit code**. Delete everything in the editor, then paste the whole of
   `worker/worker.js` from this repository
   (raw file: https://raw.githubusercontent.com/ggroseta/hazard-watch/claude/first-version/worker/worker.js).
4. Press **Deploy**.

## 4. Connect the storage

1. Open the worker, then **Settings → Bindings → Add → KV namespace**.
2. Variable name: `SUBS`. Namespace: `hazard-watch-subs`. Save.

## 5. Run it every minute

1. **Settings → Trigger events** (or **Triggers**) → **Add → Cron trigger**.
2. Choose every minute, or type `* * * * *`. Save.

## 6. Add a contact address

**Settings → Variables and secrets → Add**: type *Text*, name `CONTACT`,
value `https://ggroseta.github.io/hazard-watch/`. Save and deploy.
The Weather Service and the phone push services ask for a contact; this tells
them which app is calling.

## 7. Check it

Copy the worker's address (it looks like
`https://hazard-watch-alerts.YOURNAME.workers.dev`) and open
`/health` on it. You should see `{"ok":true,"subscribers":0}`.

## 8. Connect the website

Put that address in `config.js`:

    window.HW_CONFIG = { pushServer: "https://hazard-watch-alerts.YOURNAME.workers.dev" };

(or tell Claude the address and it will do this). Once the site updates, open
Hazard Watch from your Home Screen, check your zip code and tap
**Turn on alerts**, then **Send a test**.

## iPhone app and Plus (secrets)

The iPhone app's alerts and Hazard Watch Plus need these on the worker
(Settings → Variables and Secrets → Add):

- `FCM_SERVICE_ACCOUNT` (Secret): the Firebase service-account JSON file, pasted whole.
- `APPSTORE_PRIVATE_KEY` (Secret): the App Store Connect **In-App Purchase** key, the whole
  `.p8` file pasted in. The worker uses it to ask Apple's App Store Server API whether a
  Plus subscription is active (Plus is sold with StoreKit; there is no third-party service).
- `APPSTORE_KEY_ID` and `APPSTORE_ISSUER_ID` (Text): shown next to that key in App Store
  Connect → Users and Access → Integrations → In-App Purchase.

Optional text variables: `PLUS_TEST_USERS` (comma-separated app user ids that get Plus
for testing) and `MAX_SUBS` (default 500). See `HANDOFF.md` for where each comes from.

## Good to know

- iPhone: alerts only work when Hazard Watch is opened from the Home Screen
  icon (iOS 16.4 or later), not from a Safari tab.
- Alerts arrive about a minute after the Weather Service issues a warning.
  Keep your phone's built-in Emergency Alerts on as well; for tornado and
  flash-flood warnings they're usually faster.
- Free plan limits are far above what a family needs. The worker keeps up to
  50 phones (change with a `MAX_SUBS` variable).

## Command-line alternative

With Node installed: `cd worker`, create the namespace with
`npx wrangler kv namespace create SUBS`, paste its id into `wrangler.toml`,
then `npx wrangler deploy`.

## Testing

`node worker/test.mjs` runs offline tests: it plays a phone and the Weather
Service and checks that new warnings are sent once, updates and old alerts
aren't, and every message is correctly encrypted and signed.

## Updating the live worker's code

The live worker is in the Cloudflare account signed in as the iCloud address (workers subdomain `ggroseta`),
not the one Google sign-in opens. Its keys, KV binding and every-minute cron are set in the dashboard, and
`wrangler.toml` here doesn't list them, so **don't run `wrangler deploy`**: it would drop them.
Upload only the code instead. Either paste `worker.js` into the dashboard editor and deploy, or, after
`npx wrangler login`, PUT it to `/accounts/<id>/workers/scripts/hazard-watch-alerts/content` (multipart: metadata
`{"main_module":"worker.js"}` plus the file). That changes the code and nothing else.
Last updated 2026-12-10: evacuation alerts always pushed, Android channel settings.
