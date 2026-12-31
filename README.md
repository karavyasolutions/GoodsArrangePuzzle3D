# Goods Arrange Puzzle 3D

Sort groceries, sweets, drinks and toys: put three of the same on one shelf to clear them. 250 levels, 6 shops, 40 products, and 6 boosters paid with coins. Every finished level pays 50 coins and every watched ad pays 20. Works offline. Android only.

## Commands

| Command | What it does |
| --- | --- |
| `npm install` | First-time setup |
| `npm run dev` | Play in the browser at http://localhost:5190, with pretend ads |
| `npm test` | Tests the rules, all 250 levels, saving and ads |
| `npm run android` | Makes `release/goods-arrange-puzzle-3d-test.apk` for your phone, with Google's test ads |
| `npm run android:release` | Makes `release/goods-arrange-puzzle-3d.aab` for Google Play |

Building for Android needs JDK 21 and the Android SDK.

## Before uploading to Google Play

1. **Ads.** The game's four AdMob IDs are in `ads.properties` and are used only in the Google Play build. The test APK always shows Google's test ads.
2. **Upload key.** Create it once, keep it and its password safe, and never put it in git:
   `keytool -genkeypair -v -keystore ~/goods-arrange-upload.jks -alias upload -keyalg RSA -keysize 2048 -validity 10000`
   Then create `android/keystore.properties` with `storeFile=` (full path), `storePassword=`, `keyAlias=upload` and `keyPassword=`.
3. **Version.** Raise `versionCode` in `android/app/build.gradle` for every upload.
4. **Package name.** It is `com.karavyasolutions.goodsarrangepuzzle3d` and can't change after the first upload.
5. Follow the checklist in section 8 of `ADS.md`, using the "Children's game" answers.

## Changing the game

- Coins, prices, shops, how often full-screen ads appear: `src/core/content.ts`
- Difficulty: `recipe()` in `src/core/levels.ts`, then `npm run levels`. Every level is checked by a solver.

## Credits

Products, labels, sounds and icons are original and made in code. Reflections: a Poly Haven sky (CC0). Font: Fredoka (SIL Open Font License).
