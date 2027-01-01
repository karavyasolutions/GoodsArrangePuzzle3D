# Goods Arrange Puzzle 3D

3D goods-sorting puzzle for Android only (no iOS). Babylon.js + TypeScript in a Capacitor 7 app. The audience includes children.

For any work on ads, read @ADS.md first and follow it.

- `src/core/` rules, solver, levels, saving. No drawing here; covered by `npm test`.
- `src/ads/` the only ad code. `ads.ts` is behaviour, `drivers.ts` talks to AdMob. Every ad request must stay child-directed, rated G and non-personalised.
- `src/three/` product models (`products.ts`) and the shelves and shop scene (`stage.ts`).
- `src/main.ts` screens and buttons.
- Levels are generated: change recipes in `src/core/levels.ts`, then run `npm run levels`. After changing product models run `npm run thumbs` (needs `npm run dev`).
- Import Babylon from deep paths and add its side-effect imports by hand; the type checker does not notice when one is missing, so play a level after changing imports.
- The owner wants the game online only: `setOffline` in `src/main.ts` pauses everything when there is no internet. This replaces the "works without internet" lines in ADS.md.
- Firebase Analytics must stay child-safe: keep its settings in `AndroidManifest.xml`.
- Never change `appId` after the first upload to Google Play.
