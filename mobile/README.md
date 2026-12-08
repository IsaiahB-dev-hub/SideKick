# SideKick iPhone app

A native iPhone app for pros, built with [Capacitor](https://capacitorjs.com). It opens
https://sidekickbooking.com/app inside the app and adds what a website can't do:

- **Push alerts** when a client books, moves or cancels (Apple Push Notification service, sent from `src/lib/push.ts`).
- **Tapping an alert** opens that day's calendar on that booking.
- **Links that open the app**: sign-in, confirm, invite and `/app` links on sidekickbooking.com open in the app once it's installed.
- **Offline screen** instead of a blank page, and the Glow app icon and splash screen.
- **No buying in the app** (Apple rule 3.1.1): plan and setup checkout, the billing portal, prices and "pick a plan" buttons are hidden
  inside the app (`src/lib/native.ts`). Pros buy on the website. Sign-in only in the app.
- **Delete my account** in Settings (Apple rule 5.1.1(v)).

App id: `com.sidekickbooking.app` · Name: SideKick · iPhone only, portrait, iOS 16+.

## Folder

| Path | What it is |
|---|---|
| `capacitor.config.json` | Start page, allowed sites, app user agent (`SideKickApp`), push settings |
| `www/` | Built-in pages: a blank start page and the offline screen |
| `assets/` | The 1024 px app icon and splash used to make the icon sets |
| `ios/` | The Xcode project (Swift Package Manager, no CocoaPods) |
| `../codemagic.yaml` | Cloud build to TestFlight, so no Mac is needed |

## After changing anything in this folder

```
cd mobile
npm install
npx cap sync ios       # needs Node 24+
```

## Build in the cloud (no Mac)

1. Sign up at codemagic.io with GitHub and add the SideKick repo.
2. In App Store Connect: Users and Access → Integrations → App Store Connect API → make a key with **App Manager** access. Download the `.p8` file once.
3. In Codemagic: Team settings → Integrations → Developer Portal → add that key and name it exactly **SideKick App Store key**.
4. In `codemagic.yaml`, set `APP_STORE_APPLE_ID` to the app's Apple ID number (App Store Connect → the app → App Information).
5. In Codemagic, start the **SideKick iPhone app to TestFlight** workflow. Codemagic makes the signing certificate and profile,
   builds, and uploads to TestFlight (free plan: 500 Mac build minutes a month; a build takes about 10 minutes).

## Push alert setup (once)

1. developer.apple.com → Certificates, IDs & Profiles → Keys → **+** → tick **Apple Push Notifications service (APNs)** → download the `.p8` (only once).
2. In Vercel → SideKick → Settings → Environment Variables, add:
   - `APNS_KEY_ID`: the key's 10-character id
   - `APNS_TEAM_ID` and `APPLE_TEAM_ID`: your Team ID (developer.apple.com → Membership)
   - `APNS_PRIVATE_KEY`: the whole text of the `.p8` file, including the BEGIN and END lines
3. Run `supabase/migrations/20261222000000_push_devices.sql` in the Supabase SQL Editor.
4. Redeploy. On the App ID (com.sidekickbooking.app), make sure **Push Notifications** and **Associated Domains** are ticked.

Push alerts are off and nothing breaks until those are set.
