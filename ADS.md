# Ads Guide for Any Game

How to add, fix and check banner, full-screen and reward ads in any mobile game: Unity, Flutter, native Android, React Native, Godot and others.
It describes **what the ads must do**, not code in one language. The examples are for Android; section 10 covers iPhone.

## Instructions for the AI assistant

You are reading this because the user wants ads added, fixed or checked in this game. The user builds apps with AI and may not read code, so do the technical work yourself and explain results in simple words. If the user asked for something else, use only the parts that apply.

### Steps, in this order

1. **Inspect.** Identify the technology, the ads plugin and its installed version. Find all existing ad code, IDs, reward buttons, and the points and save system.
2. **Collect answers.** Look in the user's message and the project first. Ask only for what is still missing, in one message:
   - App ID, Banner ID, Full-screen ID, Reward ID
   - Is the game for children?
   - What is the reward for one video?
   - Where should full-screen ads appear?
3. **Diagnose.** If ads already exist, compare the problem with the table in section 2 and find the real cause before changing code.
4. **Build.** Follow sections 3 to 6. Section 4 is the required behaviour; write the code in the way that suits this technology.
5. **Verify.** Run the project's checks and tests, make a release build, and go through section 8.
6. **Report.** Use the format below.

### Always

- Keep all ad code in one place, and have only one ad system in the game.
- Use test IDs in development builds and real IDs in release builds, chosen automatically.
- Give a reward once, and only after the SDK reports it was earned.
- Keep the game working when there is no internet or no ad.
- Keep the game's own design, points and saved progress.
- Apply section 5 before any ad loads if the game is for children.

### Never

- Never invent an ID, or copy one from another game. If a real ID is missing, keep the test ID and say so clearly.
- Never guess plugin class, method or setting names. Check the documentation for the installed version.
- Never tap real ads or play real reward videos to test (section 7).
- Never put passwords, keystores or signing keys in code, chat or git.
- Never say something works if you didn't test it.

### Stop and ask the user before

- deleting files, saved data or features
- changing the package name, signing key or prices of items
- uploading or publishing anything

### Report format

```text
Done:            what changed, in simple words
Files changed:   list
Tested:          what was checked, and the result
Not tested:      what the user must check on a real phone
IDs:             real or test, for each ad type
Your next steps: numbered list
```

## How to use this file (for the user)

1. Copy this file into the main folder of the game.
2. Collect the 4 IDs in section 1.
3. Open the game in Claude Code (or another AI coding tool) and paste this message with your answers:

```text
Read ADS.md and add or fix the ads in this game by following it.
First find out which technology and ads plugin version this game uses, and what ad code already exists.
Use the official documentation for that plugin version. Do not guess class or method names.
Reuse or replace the old ad code; never leave two ad systems.
Keep this game's own design, points and save system.

App ID:          ca-app-pub-XXXXXXXXXXXXXXXX~XXXXXXXXXX
Banner ID:       ca-app-pub-XXXXXXXXXXXXXXXX/XXXXXXXXXX
Full-screen ID:  ca-app-pub-XXXXXXXXXXXXXXXX/XXXXXXXXXX
Reward ID:       ca-app-pub-XXXXXXXXXXXXXXXX/XXXXXXXXXX
Is this game for children? YES / NO
Reward for one video: (example: 10 points)
Where full-screen ads appear: (example: after every 3 levels)

Run the project's checks and tests, make a release build, then go through the checklist in section 8.
Tell me what you could not test.
```

**To make Claude Code read this file automatically**, add this line to the `CLAUDE.md` file in the game's main folder (create the file if it doesn't exist):

```text
For any work on ads, read @ADS.md first and follow it.
```

## 1. IDs you need from AdMob

Create a separate app in AdMob for **every game**. Never reuse another game's IDs.

| ID | Looks like | Where it goes |
|---|---|---|
| App ID | has `~` in it | The app's settings or manifest (section 3) |
| Banner, Interstitial (full-screen) and Rewarded unit IDs | have `/` in them | The game's one ads file or script |

Mixing up the App ID (`~`) and an ad unit ID (`/`) is a common mistake. A missing or wrong App ID can crash the app when it opens.

**Google's test IDs for Android** (use these in every development build):

| Type | Test ID |
|---|---|
| App ID | `ca-app-pub-3940256099942544~3347511713` |
| Banner | `ca-app-pub-3940256099942544/6300978111` |
| Interstitial | `ca-app-pub-3940256099942544/1033173712` |
| Rewarded | `ca-app-pub-3940256099942544/5224354917` |

## 2. Find your problem

| Problem | Usual cause | Fix |
|---|---|---|
| Ads work in development but not in release | New ad units, or no ad available | New units can take time to start. Check the error code below |
| App crashes when it opens, release only | Code shrinking (R8/ProGuard) removed classes the ads SDK needs | Keep rules, section 3 |
| App crashes when it opens, all builds | App ID missing or wrong | Section 3 |
| Banner is on some screens only | Each screen or scene loads its own banner | One shared banner, section 4 |
| Banner disappears and never returns | No retry after a failed load | Retry after 30 seconds |
| Screen jumps, or the banner covers buttons | No space reserved | Reserve the banner's height from the start |
| Reward button does nothing | No ad was ready and the player wasn't told | Loading popup and message, section 4 |
| Reward given without watching | Reward given when the ad opens or closes | Give it only on the SDK's "reward earned" event |
| Watched the video but got no reward | Reward event arrived just after the ad closed | Wait about half a second after closing before deciding |
| Reward given twice | Double tap, or the event was handled twice | Ignore taps while an ad is active; one reward per ad |
| Reward ad fails after the game was open a long time | Loaded ads expire after about 1 hour | Replace a loaded ad after 55 minutes |
| Game sound plays over the ad | Game isn't paused | Pause on open, resume on close or failure |
| Game freezes or crashes after an ad (Unity) | Ad events can arrive outside the main thread | Move the work to the main thread before touching game objects |

**Android load error codes**

| Code | Meaning | What to do |
|---|---|---|
| 0 | Internal error | Try again later; check the IDs |
| 1 | Invalid request | Check the ad unit ID and its type |
| 2 | Network error | Check the phone's internet |
| 3 | No ad available ("no fill") | Setup is usually fine. Wait and retry |

## 3. Setup by technology

| Technology | Ads plugin | Where the App ID goes |
|---|---|---|
| Unity | Google Mobile Ads Unity Plugin (official) | **Assets > Google Mobile Ads > Settings** |
| Flutter | `google_mobile_ads` (official) | `AndroidManifest.xml` |
| Native Android (Kotlin/Java) | Google Mobile Ads SDK (official) | `AndroidManifest.xml` |
| React Native | `react-native-google-mobile-ads` (community) | The plugin's block in `app.json` |
| Godot and others | A community AdMob plugin; check that it is maintained | See the plugin's documentation |

**App ID in the Android manifest**, inside `<application>`. Do this only if the plugin doesn't add it for you:

```xml
<meta-data
    android:name="com.google.android.gms.ads.APPLICATION_ID"
    android:value="ca-app-pub-XXXXXXXXXXXXXXXX~XXXXXXXXXX"/>
```

**Keep rules for the release-only crash.** Add these if the release log says `Failed to create an instance of androidx.work.impl.WorkDatabase`:

```proguard
-keep class * extends androidx.room.RoomDatabase { <init>(); }
-keep class androidx.work.impl.WorkDatabase_Impl { *; }
-keep class androidx.room.** { *; }
-dontwarn androidx.room.paging.**
```

They go in `proguard-rules.pro`. In Unity, turn on **Custom Proguard File** in the Android Publishing Settings and use the file it creates.

## 4. How the ads must work

Put all ad code in **one place** (one service, manager or script). The rest of the game only asks it to show an ad.

**Start-up**
1. Apply the children's settings first, if the game needs them (section 5).
2. Start the ads SDK once.
3. Only then load the banner, one full-screen ad and one reward ad.
4. The game must open and work normally even if ads fail to start.

**Real and test IDs**
- Release builds use the real IDs. Development builds always use the test IDs.
- Choose this automatically from the build type, not by editing the file each time.

**Banner**
- Use one banner for the whole game, and keep it when the screen or scene changes.
- Reserve its space from the start, inside the phone's safe area.
- If it fails, retry after 30 seconds.
- In a children's game, label it "Advertisement".

**Full-screen ad**
- Show it only at natural breaks, such as between levels.
- Never show it during play, when the app opens, or when the player leaves.
- If no ad is ready, continue the game straight away.
- Load the next one after each ad closes.

**Reward ad**
1. The player taps a button that clearly says it plays an ad, such as **WATCH AD +10**.
2. Ignore more taps until this ad is finished.
3. If no ad is ready, show "Getting your ad" with a Cancel button, and wait up to 15 seconds.
4. If there is still no ad, show a friendly message. Don't leave the button doing nothing.
5. Pause the game and its sound, then show the ad.
6. Give the reward once, only if the SDK reports it was earned. Save it immediately.
7. If the player closed the ad early, explain that the whole ad must be watched.
8. Resume the game and load the next ad.

After failed loads, wait longer each time: 20, 40, 80 seconds, up to about 5 minutes.

## 5. Games for children

- Before any ad loads, set ads to **child-directed**, with a maximum content rating of **G**, and request **non-personalized** ads. Setting names differ between plugin versions, so check the documentation.
- Mark every ad, and every button that opens one, with a clear "AD" label.
- Remove the advertising ID permissions from the Android manifest. Add `xmlns:tools="http://schemas.android.com/tools"` to the `<manifest>` tag, then:

```xml
<uses-permission android:name="com.google.android.gms.permission.AD_ID"
    tools:node="remove"/>
<uses-permission android:name="android.permission.ACCESS_ADSERVICES_AD_ID"
    tools:node="remove"/>
<uses-permission android:name="android.permission.ACCESS_ADSERVICES_ATTRIBUTION"
    tools:node="remove"/>
<uses-permission android:name="android.permission.ACCESS_ADSERVICES_TOPICS"
    tools:node="remove"/>
```

In Unity, put these in a custom main manifest, which you can turn on in the Android Publishing Settings.

## 6. Unlocking items with ads

For a locked theme, character or level, don't show only a "Need more points" message. Open a popup:

- **Not enough points:** show "You have 40 / 100 points" and a **WATCH AD +10** button. Keep the popup open after each video and update the points.
- **Enough points:** change the button to **UNLOCK**.

Check how many videos each item needs. A 500-point item at 10 points per video needs 50 videos, which is too many for most players.

## 7. Protect the AdMob account

- **Never tap your own real ads**, and don't watch real reward videos again and again to test. Google can limit or close the account.
- Test with a development build, or add your phone in AdMob under **Settings > Test devices**.
- Never ask players to tap ads. You may offer a reward only for watching a reward ad.
- Don't place buttons right next to the banner.

## 8. Checklist before upload

**Ads**
- [ ] This game has its own 4 IDs, and no `XXXX` is left
- [ ] The release build contains the real IDs, not the test IDs
- [ ] The banner shows on every screen and covers no buttons
- [ ] Every reward button gives its reward once, and only after a full video
- [ ] With the internet off, the game still works and reward buttons show a message
- [ ] Game and sound pause during full-screen ads and resume afterwards
- [ ] Children's settings match the game's real audience

**Build**
- [ ] The Android version code is higher than the last upload
- [ ] The **release** build was tested on a real phone, not only the development build
- [ ] The Play Store file is an AAB signed with your upload key, not a debug key

**Play Console > App content**

| Question | Children's game | Other games |
|---|---|---|
| Contains ads | Yes | Yes |
| Target audience | Include the children's age groups | Only the real age groups |
| Advertising ID | No (section 5 removes it) | Yes, for advertising |
| Data safety | Declare the data AdMob collects | Declare the data AdMob collects |
| Privacy policy | Public web link required | Public web link required |

A privacy popup inside the game doesn't replace the public web link.

## 9. Consent message

Games that aren't only for children and have players in Europe or the UK need a consent message before ads load. Set it up in AdMob under **Privacy & messaging**, then add Google's UMP consent step before the ads start.

## 10. iPhone

Create a separate iOS app and ad units in AdMob. Android IDs don't work on iOS. Add the iOS App ID as `GADApplicationIdentifier` in `Info.plist`, or in the plugin's settings.

---

Google's rules and plugins change. Check the current AdMob, Google Play and plugin documentation before each release.
