# 1xbt player app (Android)

An Android app built with Capacitor around the player app's web code. The code itself lives in `../updated-frontend` and is never changed here: each build copies it into `.site/`, builds it into `www/`, and packs that into the APK. The app's pages run from the phone, so **no website needs hosting**. Only the API (with its database) must run on a server the phones can reach.

## Build

Needs Java 21 and the Android SDK (installed via Homebrew: `openjdk@21`, `android-commandlinetools`).

```bash
npm run build
```

This makes a test APK at `dist/1xbt.club-player.apk` that talks to the local test API on this Mac over Wi-Fi (`http://<this Mac's address>:5055`, found automatically). Run the API with `npm run local` in `updated-backend`.

For the hosted API:

```bash
LOGO_API_ORIGIN=https://api.logo.com npm run build
```

An `https` API makes the app https-only. Plain http is allowed only in a test build, and only to that one test host.

## What the build does

| Step | File |
| --- | --- |
| Copy the web code, install its packages, build it with the API address | `scripts/build-web.sh` |
| Write `capacitor.config.json` (app id `com.onexbt.player`, name, http/https) | `scripts/write-config.js` |
| Android settings: network security (no plain http except a test host), status bar below the app (Android 15) | `scripts/android-network.js` |
| App icon and splash screens (the 1xbt logo) | `scripts/make-art.js` |
| Native project sync and Gradle build | `scripts/build-apk.sh` |

The app's name and id are in `app.env`.

## The server side

The API must accept the app: `CORS_ORIGINS` in production includes `https://localhost`, which is where the app's pages load from (see `deploy/env/api.env.example`). The local test server already accepts it.

## Sports

The Sports section talks to the sportsbook service over a socket. The app does not know its address: the API hands it out with each sports pass (`SPORTSBOOK_URL` on the API), so moving or adding the sportsbook needs no new build.

- An API without sports answers "not available" and the app says so; everything else works as before.
- A test build allows plain http only to the API's own host, so the sportsbook must be on that host (any port) or on https.
- The local test API hands out `http://{host}:4200`: the same name the app used to reach the API (this Mac's address on a phone, `10.0.2.2` in the emulator).

## Before giving the app to players

- **Release signing:** the debug APK is for testing. A release APK needs your own signing key (a keystore you keep safe; every update must be signed with the same key). Ask and it can be added to the build.
- **Distribution:** Google Play accepts real-money gaming apps only in some countries, with a licence and Google's approval. Otherwise the APK is shared directly, and players allow "install unknown apps".
