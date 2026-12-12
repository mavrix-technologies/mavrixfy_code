import { AD_UNITS } from "@/constants/admob";
import { getGoogleMobileAdsModule, initializeMobileAds } from "@/lib/googleMobileAds";
import { logger } from "@/lib/logger";

const INTERSTITIAL_COOLDOWN_MS = 12 * 60 * 1000;
const INTERSTITIAL_LOAD_TIMEOUT_MS = 4500;

let lastShownAt = 0;
let showing = false;

/** Show a frequency-capped interstitial on natural completion boundaries without interrupting playback. */
export async function maybeShowInterstitialAd(): Promise<boolean> {
  if (showing) return false;
  if (Date.now() - lastShownAt < INTERSTITIAL_COOLDOWN_MS) return false;

  const ads = getGoogleMobileAdsModule();
  if (!ads || !AD_UNITS.INTERSTITIAL) return false;

  showing = true;
  try {
    return await new Promise<boolean>((resolve) => {
      let finished = false;
      const subscriptions: (() => void)[] = [];
      let timer: ReturnType<typeof setTimeout>;

      const finish = (shown: boolean) => {
        if (finished) return;
        finished = true;
        clearTimeout(timer);
        subscriptions.splice(0).forEach((unsubscribe) => unsubscribe());
        resolve(shown);
      };

      timer = setTimeout(() => finish(false), INTERSTITIAL_LOAD_TIMEOUT_MS);

      void (async () => {
        try {
          await initializeMobileAds();
          if (finished) return;
          const ad = ads.InterstitialAd.createForAdRequest(AD_UNITS.INTERSTITIAL, {
            requestNonPersonalizedAdsOnly: false,
          });
          subscriptions.push(
            ad.addAdEventListener(ads.AdEventType.LOADED, () => {
              if (finished) return;
              clearTimeout(timer);
              lastShownAt = Date.now();
              timer = setTimeout(() => finish(true), 60000);
              void Promise.resolve()
                .then(() => ad.show())
                .catch((error) => {
                  logger.warn("[Ads] Interstitial ad could not be shown", error);
                  finish(false);
                });
            })
          );
          subscriptions.push(ad.addAdEventListener(ads.AdEventType.CLOSED, () => finish(true)));
          subscriptions.push(ad.addAdEventListener(ads.AdEventType.ERROR, () => finish(false)));
          ad.load();
        } catch (error) {
          logger.warn("[Ads] Interstitial ad request failed", error);
          finish(false);
        }
      })();
    });
  } finally {
    showing = false;
  }
}
