# Google Play Release — Dough & Ferment Calculators

Play Console app: **Dough & Ferment Calculators**, package `com.sourdough.optimizer`,
created 2026-10-29 in the ENFTC organisation account (free, App). The launcher label
on the phone is the shorter **Dough & Ferment** (`app.json` `name`).

Release access: service account `play-publisher@gen-lang-client-0819398282.iam.gserviceaccount.com`
(key `~/.play-key.json`, helper scripts in `~/.config/play-publisher/`). It can see this
package; a draft release goes up with `play-upload.sh`.

## Status (2026-10-29)

| Item | State |
|---|---|
| Console app created | done |
| Release AAB on the internal track | published to internal testing 2026-10-30 (build 3, versionCode 3, 3.0.0; tester list "HR Buzz testers"), see "Builds" |
| Store listing | saved in Console, "Ready to send for review" (title, short and full description, icon, feature graphic, 7 screenshots); source `STORE_LISTING.md` |
| Privacy policy | https://sourdoughcalculator.uk/privacy (renders `PRIVACY.md`); needs a push to show the new name |
| Setup forms in Console | all done (content rating by the user; AI-generated-assets declaration: icon and feature graphic labelled; the new icon and feature graphic are code-drawn by Claude, so keep the label) |
| Screenshots | 8 uploaded (`../play-assets/screenshots/`, 1080x2160), re-rendered 2026-10-30 from the app's own web build to show the four-tools-and-More bar (landing, bread formula, bread plan, starter, yogurt, lacto-ferment, More, settings); uploaded through the API, which sent them for review together with the icon. Native status bar and nav bar are not in them. The web export clipped the tab labels (48 px bar), so `_layout.tsx` gives the web bar a 64 px height; phones are unaffected |
| Feature graphic | done (`../play-assets/feature-graphic.png`, 1024x500) |
| Sent for review | yes, 2026-10-30: 8 changes (listing, content rating, audience, privacy policy, ads, data safety, health, category); Play's quick checks run first, review usually takes up to about 7 days |
| **Review result** | **Rejected 2026-10-30 (Metadata policy, "Hi-res icon (en-GB)")**: the store icon was the Expo template's blue chevron on a blueprint grid, nothing to do with the app. The same placeholder was the launcher icon, adaptive icon, monochrome icon, splash and favicon. Replaced on 2026-10-30 by a new set (loaf and a bubbling jar on a cream disc, dark brown field, the same family as the web apps' icons) in `assets/images/`, plus `../play-assets/icon-512.png` and a feature graphic that uses it. Build 4 (3.0.1) is on the internal track and the listing's icon and feature graphic were replaced through the API on 2026-10-30 (committed with `changesNotSentForReview=true`: the API refuses to send changes for review itself). On 2026-10-30 the two listing changes (icon, feature graphic) were sent for review from the Console (Publishing overview) on their own. The user's pending PRODUCTION release (build 3, 3.0.0, 177 countries + rest of world, notes "Initial release") was deliberately held back with "Save for later": build 3 still has the old chevron icon and 7-tab bar. Before releasing to production: repoint that release at build 4 (or newer), re-render the screenshots for the new bar, and wait for the icon review to pass. Production already holds build 3 per the API, so check what the Console says before submitting |
| Production | 2026-10-30, at the user's explicit go: the held-back production release (full rollout, 177 countries + rest of world, notes "Initial release") was repointed from build 3 to **build 4 (3.0.1)** through the API; Play sent it for review automatically (once a review is in progress, `edits:commit` auto-sends and refuses `changesNotSentForReview`). Build 4 is also on the internal track. Waiting on Google; the earlier icon/feature-graphic/screenshot changes are in the same review round |
| Live | 2026-10-31: build 4 (3.0.1) passed review and is **Active in production**, 178 countries/regions. Play then flagged "DEX code optimisation is below our threshold" (obfuscation 1%, needs 25%+): the release build had R8 and resource shrinking off. `plugins/withAndroidMinify.js` (in `app.json`) now sets `android.enableMinifyInReleaseBuilds` and `android.enableShrinkResourcesInReleaseBuilds`; the bundle carries `proguard.map` (Play reads it for crash deobfuscation, no separate upload). Build 5 (3.0.2, versionCode 5) is on the INTERNAL track only; not run on a device yet (no phone connected, emulator crashes). Install it from internal testing and check the bar, More, location and the starter log before promoting it to production |
| Build 5 | 2026-10-31: tested on the phone by the user ("works fine"), then pointed at production with `~/.config/play-publisher/play-production.sh com.sourdough.optimizer 5 3.0.2 "<notes>"` (full rollout, notes replaced) and sent for review by Play. Waiting on Google; build 4 stays live until it passes |
| Build 6 | 2026-12-24: 3.0.3 drops ACCESS_FINE_LOCATION (weather and water hardness need only a fix within a few km). Play wants a location declaration for precise location by **28 Jan 2027** or it blocks updates, so build 6 must replace build 5 in production before then. Same day: internal testing, checked on a phone by the user, then pointed at production (run 51659638972) and **live** the same evening (178 countries). Location declaration no longer asked for. Precise location unticked in Data safety, submitted for review 2026-12-24. App-level trader status (applies) published 2026-12-24 |
| Next build (not built yet) | 2026-12-31: the health claims in the yogurt and vegetable ferment sections are removed in the code (one misread a colorectal cancer study). The build will also carry the new bread rise model, so try the bread times on a phone before production. Users keep seeing them until a new build is released; `app.json` still has versionCode 6, so bump it first. |
| Next build: ferments | 2026-12-31: the vegetable ferment texts no longer give a "safe" date or a "tastes ready around pH 4.7" figure; safety is a measured pH of 4.6 or lower. A jar that is too cold or too warm gets no schedule and no calendar buttons, and a hot forecast is no longer read as a cool one. Live on the web, but app users keep the old texts until a new build is released |

## Builds

**Releases go through GitHub Actions** (since 2026-11-04): Actions → **Play release** → Run workflow
(`.github/workflows/play-release.yml`). No Play service-account key exists anywhere: the workflow gets
a one-hour token from Google through Workload Identity Federation (pool `github`, provider
`sourdough-production`, service account `play-ci`, which only accepts this repo's `production`
environment on `main`). Every run waits for the owner's approval in the `production` environment.

- `status`: read-only list of tracks and releases. Use it first to check the setup.
- `upload-internal`: builds the bundle and uploads it to the internal track. Bump
  `android.versionCode` in `app.json` (now 6) first; Play rejects a reused code.
- `promote-production`: points production at a versionCode that's already uploaded, with optional
  en-GB notes. Test the build from internal testing first.

The build job installs the npm and Gradle dependencies and has no secrets: it signs with a throwaway
key. The `play` job installs nothing; it re-signs the bundle with the upload key (environment secret,
SHA-256 `4C:66:E0:B9…`, checked) using the JDK's jarsigner, then calls `scripts/play/*.sh`.

Local builds still work for testing on a device (they can't upload any more):

```bash
cd SourDoughMobile
export JAVA_HOME=~/.jdks/temurin-21.0.12.1          # the default JDK 25 breaks Gradle
npx expo prebuild --platform android --no-install
cd android && ./gradlew bundleRelease -PreactNativeArchitectures=arm64-v8a,armeabi-v7a,x86_64,x86
```

Signing for local builds comes from `keystore.properties` (gitignored) via
`plugins/withAndroidSigningConfig.js`; the upload key is `~/.android-keys/sourdough-upload.jks`.

Permissions in the release manifest: location (coarse only since build 6), internet, vibrate. The
template's `SYSTEM_ALERT_WINDOW` and external-storage permissions are blocked in `app.json`
(`blockedPermissions`); the app needs none of them. `android.permission.DUMP` in the merged
manifest only guards the AndroidX profile-installer receiver.

## Console checklist

1. **App access**: all functionality available without special access (no accounts).
2. **Ads**: no.
3. **Content rating**: category utility/reference or "all other app types"; no violence,
   sexuality, language, gambling, user-generated content or user interaction features.
4. **Target audience**: 18+ (the app is not for children).
5. **Data safety**: see below.
6. **Government apps**: no. **Financial features**: none. **Health apps**: none (it is a
   cooking tool, not a health app). **Advertising ID**: no.
7. **Store listing**: from `STORE_LISTING.md`, icon, feature graphic, phone screenshots.
8. **Privacy policy URL**: `https://sourdoughcalculator.uk/privacy`.
9. **Contact**: info@sourdoughcalculator.uk, https://sourdoughcalculator.uk.
10. **Testers** for the internal track, then promote to closed or production when ready.

The user ticks the policy and export declarations and any legal attestation; everything else
can be filled through the Console with browser tools.

## Data Safety answers

- **Collects or shares user data?** Yes, only location, and only when the user allows it.
- **Location (approximate only; precise is blocked in `app.json` since 3.0.3 (build 6);
  unticked in the form 2026-12-24)**: collected, shared (with Open-Meteo for the weather
  and OpenStreetMap Nominatim for the place name; the developer receives nothing), optional,
  purpose **App functionality**. The app asks first and works without it.
- **Everything else** (personal info, financial, health, messages, photos, files, contacts,
  calendar, app activity, web browsing, device ids): not collected. Recipes, starter log and
  history stay on the device.
- **Encrypted in transit?** Yes (HTTPS).
- **Can users ask for data to be deleted?** The developer holds no data; uninstalling or
  clearing app data removes everything.
- **Google Calendar links**: a link opened by the user's own tap in the browser or Calendar
  app; the app does not transmit anything itself.

## Open items

- Wait for review; then promote to closed or production when ready. Add a deobfuscation file only if R8/proguard is enabled (Play warns about its absence).
- Optional: native screenshots from the phone, at 1080 px or more wide.
- Expo hooks and the Android builds still use `com.sourdough.optimizer` unchanged; the app
  name is not the package name, so nothing needs migrating.
