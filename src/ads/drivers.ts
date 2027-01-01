import { AdMob, BannerAdPluginEvents, BannerAdPosition, BannerAdSize, InterstitialAdPluginEvents, MaxAdContentRating, RewardAdPluginEvents } from '@capacitor-community/admob';
import { Capacitor, registerPlugin } from '@capacitor/core';
import type { AdDriver, ShowEvents } from './ads';
/** Filled in by Gradle: test IDs in debug builds, ads.properties in release builds. See android/app/build.gradle. */
export interface BuildInfo { debug: boolean; testAds: boolean; banner: string; full: string; reward: string; bannerHeight: number }
const Build = registerPlugin<{ get(): Promise<BuildInfo> }>('BuildInfo');

function admob(): AdDriver {
  let ids: BuildInfo, bannerFailed = () => {};
  let on: ShowEvents | null = null;
  // The audience includes children, so no request may be personalised.
  const npa = true;
  return {
    bannerHeight: async () => (await Build.get()).bannerHeight,
    async start() {
      ids = await Build.get();
      const R = RewardAdPluginEvents, F = InterstitialAdPluginEvents;
      await Promise.all([
        AdMob.addListener(BannerAdPluginEvents.FailedToLoad, () => bannerFailed()),
        AdMob.addListener(R.Showed, () => on?.opened()), AdMob.addListener(R.Rewarded, () => on?.earned()),
        AdMob.addListener(R.Dismissed, () => on?.closed()), AdMob.addListener(R.FailedToShow, () => on?.failed()),
        AdMob.addListener(F.Showed, () => on?.opened()), AdMob.addListener(F.Dismissed, () => on?.closed()), AdMob.addListener(F.FailedToShow, () => on?.failed()),
      ]);
      // Every ad is a child ad. Google says not to set the under-age-of-consent tag as well: child-directed already covers it.
      // These settings are applied by the plugin before the SDK starts, and nothing loads until this returns.
      await AdMob.initialize({ tagForChildDirectedTreatment: true, maxAdContentRating: MaxAdContentRating.General, initializeForTesting: ids.debug });
    },
    async banner(failed) { bannerFailed = failed; await AdMob.showBanner({ adId: ids.banner, isTesting: ids.testAds, adSize: BannerAdSize.ADAPTIVE_BANNER, position: BannerAdPosition.BOTTOM_CENTER, margin: 0, npa }); },
    async load(kind) { const o = { adId: kind === 'full' ? ids.full : ids.reward, isTesting: ids.testAds, npa }; await (kind === 'full' ? AdMob.prepareInterstitial(o) : AdMob.prepareRewardVideoAd(o)); },
    show(kind, events) {
      on = events;
      // The reward call never settles when the player closes early, so only the events above are trusted.
      (kind === 'full' ? AdMob.showInterstitial() : AdMob.showRewardVideoAd()).catch(() => events.failed());
    },
  };
}
/** Pretend ads for the browser during development, so every ad path can be tried without Google. */
function pretend(): AdDriver {
  const wait = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));
  const mode = () => (window as unknown as { fakeAds?: string }).fakeAds;
  return {
    bannerHeight: async () => 50,
    start: () => wait(50),
    async banner(failed) { if (mode() === 'none') { failed(); return; } document.getElementById('banner-slot')!.innerHTML = '<b class="fake-banner">Test banner</b>'; },
    async load() { await wait(300); if (mode() === 'none') throw new Error('no fill'); },
    show(kind, on) {
      const el = document.createElement('div'); el.className = 'fake-ad';
      el.innerHTML = `<p>Pretend ${kind === 'full' ? 'full-screen' : 'reward'} ad</p>${kind === 'reward' ? '<button data-x="earn">Watch to the end</button>' : ''}<button data-x="close">Close</button>`;
      el.onclick = (e) => { const x = (e.target as HTMLElement).dataset.x; if (!x) return; el.remove(); if (x === 'earn') { on.closed(); setTimeout(on.earned, 100); } else on.closed(); };
      document.body.append(el); on.opened();
    },
  };
}
export const chooseDriver = (): AdDriver | null => (Capacitor.getPlatform() === 'android' ? admob() : import.meta.env.DEV ? pretend() : null);
