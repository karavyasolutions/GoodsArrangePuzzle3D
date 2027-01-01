# Goods Arrange Puzzle 3D

Sort groceries, sweets, drinks and toys: put three of the same on one shelf to clear them. 250 levels, 6 shops, 40 products, and 6 boosters paid with coins. Every finished level pays 50 coins and every watched ad pays 20. Needs the internet: without it the game pauses behind a "No internet" screen. Android only.

## Commands

| Command | What it does |
| --- | --- |
| `npm install` | First-time setup |
| `npm run dev` | Play in the browser at http://localhost:5190, with pretend ads |
| `npm test` | Tests the rules, all 250 levels, saving and ads |
| `npm run android` | Makes `release/goods-arrange-puzzle-3d-test.apk` for your phone, with Google's test ads |
| `npm run android:release` | Makes `release/goods-arrange-puzzle-3d.aab` for Google Play |

Building for Android needs JDK 21 and the Android SDK.

## Firebase

`android/app/google-services.json` links the game to the Firebase project. Only Firebase Analytics is included, with its automatic events, and without advertising ID or ad personalisation. Declare it in Play Console > Data safety.

## Before uploading to Google Play

1. **Ads.** The game's four AdMob IDs are in `ads.properties` and are used only in the Google Play build. The test APK always shows Google's test ads.
2. **Upload key.** Made on this computer: `~/goods-arrange-upload.jks`, with its password in `android/keystore.properties`. Neither is in git. Keep a copy of both somewhere safe: every update must be signed with this key.
3. **Version.** Raise `versionCode` in `android/app/build.gradle` for every upload.
4. **Package name.** It is `com.karavyasolutions.goodsarrangepuzzle3d` and can't change after the first upload.
5. Follow the checklist in section 8 of `ADS.md`, using the "Children's game" answers.

## Changing the game

- Coins, prices, shops, how often full-screen ads appear: `src/core/content.ts`
- Difficulty: `recipe()` in `src/core/levels.ts`, then `npm run levels`. Every level is checked by a solver.

## Making the video again

With `npm run dev` running: film each scene with `node tools/video/scenes.mjs <scene> <film folder>/<scene>` (mess, order, locks, magic, buy, shops, finish), then `tools/video/cut.mjs` (pictures), `tools/video/sound.py` (music) and `tools/video/join.sh`. The words on screen are at the top of `tools/video/edit.js`.

## App icon

The icon is idea 3C in `tools/icons.html`. `tools/icon.py` puts it in the app and in `store/icon-512.png`; the commands are at the top of that file.

## Credits

Products, labels, sounds and icons are original and made in code. Reflections: a Poly Haven sky (CC0). Font: Fredoka (SIL Open Font License).

## Google Play pictures

With `npm run dev` running: `node tools/store/shots.mjs <folder>` plays the game and takes the raw pictures, then `node tools/store/art.mjs <folder> <out>` makes the screenshots, feature graphic, logos and splash design. The listing text and privacy policy page are in `store/`.
