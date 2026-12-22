# Android and iPhone apps

One codebase makes the website and both apps. [Capacitor](https://capacitorjs.com) puts the web app inside a
real native app and lets it use phone features.

| Phone feature | Where |
|---|---|
| Workout reminders (work offline, no server) | `src/lib/reminders.ts` |
| Vibration when a timer ends | `src/lib/sound.ts` |
| Screen stays on during a workout | `src/lib/useWakeLock.ts` |
| Second copy of saved data in app storage | `src/lib/native.ts` |
| Android back button, opening on the plan | `src/components/AppSetup.tsx` |

## How the build works

`npm run build:mobile` saves the app as plain files in `out/` and copies them into `android/` and `ios/`.
There is no server inside a phone app, so server routes are named `*.web.ts` and left out. Payments are always
off in the apps: Google and Apple have their own rules for selling digital content.

Run it again after every change to the web code.

## Try it on an Android phone

GitHub builds the app after every push to `main`: open the repo's **Actions** tab, choose the latest run, and
download **level-up-android**. Unzip it, copy `app-debug.apk` to the phone and open it. This is a test version.
Each build is signed with a new test key, so uninstall the old one first (that deletes its data).

## Build on your own computer

- **Android:** install Android Studio, then `npm run android` and press Run.
- **iPhone:** install Xcode from the App Store, then `npm run ios` and press Run.

## Before publishing

- [ ] Decide the app id in `capacitor.config.ts` and the name. The id can **never** change after publishing.
      To change it, also update `android/app/build.gradle`, the `MainActivity` package and the Xcode project.
- [ ] Google Play Console and Apple Developer accounts (both charge a fee)
- [ ] Release signing key for Android, kept safe and never in this repo
- [ ] Privacy policy, health-app declarations, and age rating / under-18 rules in both stores
- [ ] Apple privacy manifest (`PrivacyInfo.xcprivacy`)
- [ ] Test on real phones, including a low-cost Android
- [ ] Trainer and dietitian review of all content

New icon? Edit `scripts/make-icons.mjs` and run `node scripts/make-icons.mjs`.
