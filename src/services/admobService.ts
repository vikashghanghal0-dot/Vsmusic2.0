import { Capacitor, type PluginListenerHandle } from '@capacitor/core';
import {
  AdMob,
  AdmobConsentStatus,
  BannerAdPosition,
  BannerAdSize,
  InterstitialAdPluginEvents,
  RewardAdPluginEvents,
  type AdMobRewardItem,
} from '@capacitor-community/admob';

// Official Google AdMob Android Test IDs (used safely when real IDs aren't configured yet)
const TEST_BANNER_ID = 'ca-app-pub-3940256099942544/6300978111';
const TEST_REWARDED_ID = 'ca-app-pub-3940256099942544/5224354917';
const TEST_INTERSTITIAL_ID = 'ca-app-pub-3940256099942544/1033173712';

const RAW_BANNER_ID = (import.meta.env.VITE_ADMOB_BANNER_ID || '').trim();
const RAW_REWARDED_ID = (import.meta.env.VITE_ADMOB_REWARDED_ID || '').trim();
const RAW_INTERSTITIAL_ID = (import.meta.env.VITE_ADMOB_INTERSTITIAL_ID || '').trim();

const BANNER_ID = RAW_BANNER_ID || TEST_BANNER_ID;
const REWARDED_ID = RAW_REWARDED_ID || TEST_REWARDED_ID;
const INTERSTITIAL_ID = RAW_INTERSTITIAL_ID || TEST_INTERSTITIAL_ID;

const IS_BANNER_TEST = !RAW_BANNER_ID;
const IS_REWARDED_TEST = !RAW_REWARDED_ID;
const IS_INTERSTITIAL_TEST = !RAW_INTERSTITIAL_ID;

let initialized = false;
let initPromise: Promise<boolean> | null = null;
let bannerVisible = false;
let lastBannerMargin = -1;

// Gentle interstitial pacing (memory-only so fresh launches never show an instant ad)
const SKIPS_PER_INTERSTITIAL = 6;
const INTERSTITIAL_COOLDOWN_MS = 5 * 60 * 1000;
let skipCount = 0;
let lastInterstitialAt = 0;
let interstitialBusy = false;

export function getAdMobConfigStatus() {
  return {
    nativeAvailable: isNativeAdMobAvailable(),
    bannerLive: Boolean(RAW_BANNER_ID),
    rewardedLive: Boolean(RAW_REWARDED_ID),
    interstitialLive: Boolean(RAW_INTERSTITIAL_ID),
    anyLive: Boolean(RAW_BANNER_ID || RAW_REWARDED_ID || RAW_INTERSTITIAL_ID),
  };
}

export function isNativeAdMobAvailable(): boolean {
  try {
    return Capacitor.isNativePlatform() && Capacitor.getPlatform() === 'android';
  } catch {
    return false;
  }
}

export async function initAdMob(): Promise<boolean> {
  if (!isNativeAdMobAvailable()) return false;
  if (initialized) return true;
  if (initPromise) return initPromise;

  initPromise = (async () => {
    try {
      await AdMob.initialize({
        initializeForTesting: IS_BANNER_TEST && IS_REWARDED_TEST && IS_INTERSTITIAL_TEST,
      });

      // Best-effort UMP consent check for EEA/regulated regions
      try {
        const consent = await AdMob.requestConsentInfo();
        if (
          consent.isConsentFormAvailable &&
          consent.status === AdmobConsentStatus.REQUIRED
        ) {
          await AdMob.showConsentForm();
        }
      } catch {
        // Non-blocking: proceed even if UMP isn't configured in AdMob console yet
      }

      initialized = true;
      return true;
    } catch {
      initPromise = null;
      return false;
    }
  })();

  return initPromise;
}

export async function showBannerAd(marginBottomDp = 126): Promise<void> {
  if (!isNativeAdMobAvailable()) return;
  const ready = await initAdMob();
  if (!ready) return;

  try {
    if (bannerVisible && lastBannerMargin === marginBottomDp) {
      await AdMob.resumeBanner();
      return;
    }
    if (bannerVisible) {
      await AdMob.removeBanner();
      bannerVisible = false;
    }
    await AdMob.showBanner({
      adId: BANNER_ID,
      adSize: BannerAdSize.BANNER,
      position: BannerAdPosition.BOTTOM_CENTER,
      margin: marginBottomDp,
      isTesting: IS_BANNER_TEST,
    });
    bannerVisible = true;
    lastBannerMargin = marginBottomDp;
  } catch {
    // Ignore quietly if offline or ad unit not filled yet
  }
}

export async function hideBannerAd(): Promise<void> {
  if (!isNativeAdMobAvailable() || !bannerVisible) return;
  try {
    await AdMob.hideBanner();
  } catch {
    // ignore
  }
}

export async function removeBannerAd(): Promise<void> {
  if (!isNativeAdMobAvailable() || !bannerVisible) return;
  try {
    await AdMob.removeBanner();
  } catch {
    // ignore
  } finally {
    bannerVisible = false;
    lastBannerMargin = -1;
  }
}

export interface RewardedAdResult {
  ok: boolean;
  rewarded: boolean;
  error?: string;
}

export async function showRewardedVideoAd(): Promise<RewardedAdResult> {
  if (!isNativeAdMobAvailable()) {
    return { ok: false, rewarded: false, error: 'Rewarded video ads run inside the Android APK.' };
  }
  const ready = await initAdMob();
  if (!ready) {
    return { ok: false, rewarded: false, error: 'Ad service is starting up. Please try again.' };
  }

  return new Promise<RewardedAdResult>(async (resolve) => {
    let settled = false;
    let earnedReward = false;
    const handles: PluginListenerHandle[] = [];

    const finish = async (result: RewardedAdResult) => {
      if (settled) return;
      settled = true;
      await Promise.allSettled(handles.map((h) => h.remove()));
      resolve(result);
    };

    try {
      handles.push(
        await AdMob.addListener(RewardAdPluginEvents.Rewarded, (_reward: AdMobRewardItem) => {
          earnedReward = true;
        }),
      );
      handles.push(
        await AdMob.addListener(RewardAdPluginEvents.Dismissed, () => {
          void finish({ ok: true, rewarded: earnedReward });
        }),
      );
      handles.push(
        await AdMob.addListener(RewardAdPluginEvents.FailedToLoad, (err) => {
          void finish({
            ok: false,
            rewarded: false,
            error: err?.message || 'No ad available right now. Try again shortly.',
          });
        }),
      );
      handles.push(
        await AdMob.addListener(RewardAdPluginEvents.FailedToShow, (err) => {
          void finish({
            ok: false,
            rewarded: false,
            error: err?.message || 'Could not play the video ad. Please retry.',
          });
        }),
      );

      await AdMob.prepareRewardVideoAd({
        adId: REWARDED_ID,
        isTesting: IS_REWARDED_TEST,
      });
      await AdMob.showRewardVideoAd();
    } catch (err) {
      void finish({
        ok: false,
        rewarded: false,
        error: err instanceof Error ? err.message : 'Unable to load sponsor video.',
      });
    }
  });
}

export async function maybeShowInterstitialOnSkip(callbacks?: {
  onBeforeShow?: () => void;
  onAfterDismiss?: () => void;
}): Promise<boolean> {
  if (!isNativeAdMobAvailable() || interstitialBusy) return false;

  skipCount += 1;
  const now = Date.now();
  if (skipCount < SKIPS_PER_INTERSTITIAL || now - lastInterstitialAt < INTERSTITIAL_COOLDOWN_MS) {
    return false;
  }

  const ready = await initAdMob();
  if (!ready) return false;

  skipCount = 0;
  lastInterstitialAt = now;
  interstitialBusy = true;

  return new Promise<boolean>(async (resolve) => {
    let settled = false;
    const handles: PluginListenerHandle[] = [];

    const finish = async (shown: boolean) => {
      if (settled) return;
      settled = true;
      interstitialBusy = false;
      await Promise.allSettled(handles.map((h) => h.remove()));
      if (shown) callbacks?.onAfterDismiss?.();
      resolve(shown);
    };

    try {
      handles.push(
        await AdMob.addListener(InterstitialAdPluginEvents.Dismissed, () => {
          void finish(true);
        }),
      );
      handles.push(
        await AdMob.addListener(InterstitialAdPluginEvents.FailedToLoad, () => {
          void finish(false);
        }),
      );
      handles.push(
        await AdMob.addListener(InterstitialAdPluginEvents.FailedToShow, () => {
          void finish(false);
        }),
      );

      await AdMob.prepareInterstitial({
        adId: INTERSTITIAL_ID,
        isTesting: IS_INTERSTITIAL_TEST,
      });
      callbacks?.onBeforeShow?.();
      await AdMob.showInterstitial();
    } catch {
      void finish(false);
    }
  });
}
