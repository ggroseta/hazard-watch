# Hazard Watch iOS app: hand-off

Written at the end of a cloud session that could write and test code but could not
run Xcode. Continue on the Mac. A Claude Code session there should read this whole
file first, then work through "Steps" in order, building in Xcode after each one.

## Where things stand

| Piece | State |
|---|---|
| Website (GitHub Pages, branch `claude/first-version`) | Live at https://ggroseta.github.io/hazard-watch/ |
| Alert worker (Cloudflare `hazard-watch-alerts`) | **Live, already the Plus version** (`worker/worker.js`). 16 offline tests: `npm test` |
| iOS app (this branch, `claude/ios-app`) | **Builds and runs on the owner's iPhone** (2026-12-09). Steps 1–3 done; a test push alert arrives |
| Widget (`ios/HazardWatchWidget/`) | **Done**: `HazardWatchWidget` target (iOS 17+, App Group) is embedded in the app and works on the owner's iPhone (2026-12-09) |
| Firebase | **Done**: project `hazard-watch-e9bac` (owner's personal Google account), APNs key uploaded, `FCM_SERVICE_ACCOUNT` set in Cloudflare |
| App Store Connect | **Not set up yet**: needs the owner's account |
| Plus purchases | **StoreKit 2 directly** (RevenueCat removed 2026-12-09): `PlusStorePlugin.swift` in the app; the worker checks Apple's App Store Server API. Sandbox purchase tested end to end 2026-12-09 (tester ggroseta+hwtest@gmail.com); worker secrets and APPSTORE_* vars set in Cloudflare |

Stack: Capacitor 8.3.6 (Swift Package Manager, no CocoaPods), plain HTML/JS (no bundler),
plugins `@capacitor/geolocation`, `@capacitor-firebase/messaging`, plus two local Swift plugins (`WidgetBridge`, `PlusStore`).
Web code reaches plugins through `window.Capacitor.Plugins` (see `plugin()` in `app.js`).

Files that matter:
- `index.html`, `app.js` (data views), `alerts.js` (alerts, "Your alerts", Plus paywall), `config.js` (server URL, `sellsPlus`), `style.css`
- `scripts/build-www.mjs` copies the web files into `www/`; `npm run sync` = build + `cap sync ios`
- `ios/App/App/AppDelegate.swift` forwards APNs registration to Firebase
- `ios/App/App/ViewController.swift` + `WidgetBridgePlugin.swift` register a local plugin, `WidgetBridge`, that hands the location to the widget through the App Group (storyboard uses `ViewController`)
- `ios/HazardWatchWidget/*.swift`: the widget (fetches NWS alerts itself)
- `worker/worker.js`: Cloudflare worker; `worker/SETUP.md` explains it
- `store/listing.md`: App Store text, privacy answers, reviewer notes, subscription products

Identifiers used everywhere (change all together if the owner prefers others):
- Bundle ID `com.chuckwagonapps.hazardwatch` (capacitor.config.json, project.pbxproj)
- App Group `group.com.chuckwagonapps.hazardwatch` (WidgetBridgePlugin.swift, HazardWatchWidget.swift)
- Widget bundle ID `com.chuckwagonapps.hazardwatch.widget`
- Subscription products `hazardwatch.plus.monthly`, `hazardwatch.plus.yearly` (listed in `PlusStorePlugin.swift` and `worker/worker.js`)

## Steps

### 1. Get the code and open it
```
git clone https://github.com/ggroseta/hazard-watch.git
cd hazard-watch
git checkout claude/ios-app
npm install
npm run sync
npx cap open ios
```

### 2. Firebase (needed before the app will launch)
The Firebase plugin configures Firebase at start-up and **crashes without
`GoogleService-Info.plist`**.
1. https://console.firebase.google.com → Add project "Hazard Watch" (Analytics off is fine).
2. Add an iOS app with bundle ID `com.chuckwagonapps.hazardwatch`; download `GoogleService-Info.plist`.
3. Drag it into Xcode under `App/App`, target **App** checked, "Copy items if needed".
4. Apple developer account → Certificates, IDs & Profiles → Keys → **+** → enable Apple Push Notifications service → download the `.p8`; note Key ID and Team ID.
5. Firebase → Project settings → Cloud Messaging → Apple app configuration → upload that `.p8` with Key ID and Team ID.
6. Firebase → Project settings → Service accounts → **Generate new private key** (JSON).
7. Cloudflare dashboard → Workers → `hazard-watch-alerts` → Settings → Variables and Secrets → Add → type **Secret**, name `FCM_SERVICE_ACCOUNT`, value = the whole JSON file. Deploy.

### 3. Xcode signing and capabilities (target App)
Signing & Capabilities → Team = the owner's team. Add:
- **Push Notifications**
- **Background Modes** → Remote notifications (Info.plist already lists it)
- **App Groups** → `group.com.chuckwagonapps.hazardwatch`
- **In-App Purchase**
- Optional: **Time Sensitive Notifications** (severe alerts use that interruption level)

Build and run on the owner's iPhone. Check: zip 86326 loads; "Use my location" asks permission;
"Turn on alerts" → allow → "Send a test" arrives.

### 4. Widget target
1. File → New → Target → **Widget Extension**, name `HazardWatchWidget`. Untick Live Activity, Control and Configuration App Intent. Activate the scheme if asked.
2. Delete the Swift files Xcode generated in the new group; add `ios/HazardWatchWidget/HazardWatchWidget.swift` and `HazardWatchWidgetBundle.swift` to the **HazardWatchWidget** target only.
3. Widget target → General → Minimum Deployments **iOS 17.0** (uses `containerBackground` and `#Preview`).
4. Widget target → Signing & Capabilities → **App Groups** → the same group.
5. Run, add the widget to the home screen, check a zip in the app, and the widget should follow.

### 5. App Store Connect
1. My Apps → **+** New App: name "Hazard Watch: Weather & Rivers", bundle ID above, SKU `hazardwatch`.
2. Monetization → Subscriptions: group "Hazard Watch Plus", two auto-renewable products (IDs and prices in `store/listing.md`).
3. Users and Access → Integrations → **In-App Purchase** key: generate, download the `.p8`, note its Key ID and the Issuer ID.

### 6. Connect the alert service to Apple (Plus)
1. Cloudflare → `hazard-watch-alerts` → Settings → Variables and Secrets: Secret `APPSTORE_PRIVATE_KEY` = the whole In-App Purchase `.p8`;
   Text `APPSTORE_KEY_ID` and `APPSTORE_ISSUER_ID` from App Store Connect. Deploy.
2. Paste the current `worker/worker.js` into the worker's code editor and deploy (it now checks Plus with Apple instead of RevenueCat).
3. Test with a Sandbox Apple ID (Settings → App Store → Sandbox Account on the iPhone): add a second zip → paywall → buy → second location saves.
   For testing without buying, Cloudflare variable `PLUS_TEST_USERS` can list app user ids (the app's `localStorage.uid`).

### 7. Submit
Archive (Any iOS Device) → Distribute → App Store Connect. Fill in the listing from `store/listing.md`,
add screenshots (three in `store/`, plus "Your alerts" and the widget from the device), App Privacy answers,
reviewer notes, attach both subscriptions to the version, submit.

## Before going public: scale the alert service
The worker keeps every phone in one KV value (fine for hundreds). For a public launch:
Cloudflare Workers Paid ($5/month: more CPU time per run, more KV writes), and move devices to D1
or one KV key per device when it passes a few hundred. `MAX_SUBS` (default 500) caps sign-ups until then.

## Known gaps
- iOS now refuses to launch apps without the UIScene life cycle, so `SceneDelegate.swift` plus a `UIApplicationSceneManifest` in Info.plist were added (the Capacitor template lacks them).
- `@capacitor-firebase/messaging` recommends a `symlink` SPM option that needs Capacitor CLI 8.4+; with only one Firebase plugin it shouldn't matter. If Xcode reports a duplicate package identity, upgrade `@capacitor/cli` and add the option from that plugin's README.
- Android: free version builds and runs in the emulator (2026-12-10); test push arrives. See "Android (free version)" below.
- The site's two web fixes on this branch (stale gauges hidden, compact river rows on phones) should also go to `claude/first-version`, which is what GitHub Pages serves.

## Android (free version)

Added 2026-12-10 on `claude/ios-app`. Same web code; Plus, the widget and the rating prompt are iPhone-only
(`IOS` / `ANDROID` in `app.js`), so Android users get one free alert location and no paywall.
What's in `android/`: package `com.chuckwagonapps.hazardwatch`, location + notification permissions,
the Hazard Watch icon (adaptive, themed and legacy PNGs), splash, a white status-bar icon (`ic_stat_alert`),
and a high-importance `alerts` notification channel (created in `alerts.js`, default in the manifest).
The worker's FCM message has an `android` block (high priority, `alerts` channel, collapse tag): **deploy the worker** for it.

Done 2026-12-10: Android Studio installed (SDK in `~/Library/Android/sdk`, emulator "Medium Phone API 37",
its storage cut to 6 GB because the Mac's disk is nearly full), Firebase Android app registered and
`android/app/google-services.json` committed. Checked in the emulator: zip 74103 loads, evacuation tile,
"Turn on alerts" → allow → "Send a test" arrives on the alerts channel.
Build notes: Gradle is 9.1 (Android Studio's bundled Java 25 can't run 8.14) and `settings.gradle` uses the foojay
resolver so Gradle fetches the Java 21 toolchain the Capacitor plugins compile with.
Command-line build: `JAVA_HOME="/Applications/Android Studio.app/Contents/jbr/Contents/Home" ./gradlew assembleDebug` in `android/`.

Owner steps still to do:
1. **Google Play Console** (https://play.google.com/console), $25 once, as Chuckwagon App LLC (needs the LLC's D-U-N-S number;
   business accounts skip the 12-tester / 14-day closed test that new personal accounts must run).
2. Release build: Android Studio → Build → Generate Signed App Bundle. Create an upload key and **back it up**.
   Turn on Play App Signing. Bump `versionCode` in `android/app/build.gradle` for every upload.
3. Play listing: text from `store/listing.md` (drop the Plus parts), phone screenshots, feature graphic 1024×500,
   Data safety form (same answers as Apple's privacy answers: location and device push token, used only for alerts, not shared/sold),
   content rating questionnaire, target audience 18+ or all ages, privacy policy URL `https://ggroseta.github.io/hazard-watch/privacy.html`.

Later: Plus on Android needs Google Play Billing in the app plus a worker check against the Google Play Developer API,
and the widget needs an Android version (App Widget, Kotlin/Glance).
