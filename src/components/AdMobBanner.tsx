import { AD_UNITS } from "@/constants/admob";
import { createThemedStyles, useAppColors } from "@/contexts/AppearanceContext";
import { useNetwork } from "@/contexts/NetworkContext";
import { useAppIsActive } from "@/lib/appActivity";
import {
  useCanRequestAds,
  getAdRequestOptions,
  getGoogleMobileAdsModule,
  recordAdPaidEvent,
  type GoogleMobileAdsModule,
} from "@/lib/googleMobileAds";
import { logAdEvent, reportAdLoadFailure } from "@/services/ads/adDiagnostics";
import { memo, useEffect, useMemo, useState } from "react";
import { StyleSheet, Text, useWindowDimensions, View } from "react-native";

// Never fall back to AD_UNITS.NATIVE — mismatched unit formats always fail in AdMob.
const BANNER_AD_UNIT_ID = AD_UNITS.BANNER;
// Minimum spacing across screens so rapid navigation cannot flood AdMob with banner requests.
const MIN_BANNER_MOUNT_INTERVAL_MS = 60_000;
let lastBannerMountAt = 0;

export type AdMobBannerVariant = "anchored" | "inline";

interface AdMobBannerProps {
  loadDelayMs?: number;
  variant?: AdMobBannerVariant;
  maxHeight?: number;
  horizontalMargin?: number;
}

/**
 * Official declarative <BannerAd> wrapper.
 * - One native AdView per mounted slot (no retry loops, no key-remount storms).
 * - AdMob Console controls automatic refresh (30-60s+); JS never polls or force-retries failures.
 * - Throttles new banner mounts across screens to at least 60s apart.
 */
const AdMobBanner = memo(function AdMobBanner({
  loadDelayMs = 0,
  variant = "anchored",
  maxHeight = 140,
  horizontalMargin = 16,
}: AdMobBannerProps) {
  const allowed = useCanRequestAds();
  useAppColors();
  const styles = useStyles();
  const { isOnline } = useNetwork();
  const isAppActive = useAppIsActive();
  const { width: windowWidth } = useWindowDimensions();

  const [isLoaded, setIsLoaded] = useState(false);
  const [hasError, setHasError] = useState(false);
  const [adsModule, setAdsModule] = useState<GoogleMobileAdsModule | null>(null);

  const requestOptions = useMemo(() => (allowed ? getAdRequestOptions() : undefined), [allowed]);
  // Account for horizontal card margin + 2px border so adaptive banners fit cleanly without clipping.
  const innerWidth = Math.max(280, Math.floor(windowWidth - horizontalMargin * 2 - 2));

  useEffect(() => {
    if (!allowed || adsModule || !isOnline || !isAppActive) return;
    let cancelled = false;
    const timer = setTimeout(() => {
      if (cancelled) return;
      const now = Date.now();
      if (lastBannerMountAt > 0 && now - lastBannerMountAt < MIN_BANNER_MOUNT_INTERVAL_MS) {
        return;
      }
      lastBannerMountAt = now;
      logAdEvent(`banner_${variant}`, `Mounting BannerAd unit=${BANNER_AD_UNIT_ID}`);
      setAdsModule(getGoogleMobileAdsModule());
    }, Math.max(0, loadDelayMs));
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [loadDelayMs, allowed, adsModule, isOnline, isAppActive, variant]);

  if (!allowed || !adsModule || !BANNER_AD_UNIT_ID) {
    return null;
  }

  const { BannerAd, BannerAdSize } = adsModule;
  const adSize =
    variant === "inline"
      ? BannerAdSize.INLINE_ADAPTIVE_BANNER
      : BannerAdSize.LARGE_ANCHORED_ADAPTIVE_BANNER;

  return (
    <View
      style={[
        styles.outer,
        { marginHorizontal: horizontalMargin },
        (!isLoaded || hasError) && styles.hidden,
      ]}
    >
      <View style={styles.card}>
        <View style={styles.labelRow}>
          <View style={styles.adPill}>
            <Text style={styles.adPillText}>AD</Text>
          </View>
          <Text style={styles.sponsoredText}>Sponsored</Text>
        </View>
        <View style={styles.adSlot}>
          <BannerAd
            key={`banner-${variant}`}
            unitId={BANNER_AD_UNIT_ID}
            size={adSize}
            width={innerWidth}
            maxHeight={variant === "inline" ? maxHeight : undefined}
            requestOptions={requestOptions}
            onAdLoaded={(dimensions) => {
              setIsLoaded(true);
              setHasError(false);
              logAdEvent(`banner_${variant}`, "Loaded", {
                width: dimensions?.width,
                height: dimensions?.height,
              });
            }}
            onPaid={(event) => {
              recordAdPaidEvent(`banner_${variant}`, BANNER_AD_UNIT_ID, event);
            }}
            onAdFailedToLoad={(error) => {
              reportAdLoadFailure(`banner_${variant}`, BANNER_AD_UNIT_ID, error);
              setIsLoaded(false);
              setHasError(true);
            }}
          />
        </View>
      </View>
    </View>
  );
});

export default AdMobBanner;

const useStyles = createThemedStyles((Colors) =>
  StyleSheet.create({
    outer: {
      marginVertical: 10,
    },
    hidden: {
      position: "absolute",
      left: 0,
      right: 0,
      opacity: 0,
      height: 0,
      overflow: "hidden",
      marginVertical: 0,
    },
    card: {
      borderRadius: 14,
      borderWidth: 1,
      borderColor: Colors.cardBorder,
      backgroundColor: Colors.darkMode ? "#1A1D21" : Colors.surface,
      overflow: "hidden",
    },
    labelRow: {
      flexDirection: "row",
      alignItems: "center",
      gap: 6,
      paddingHorizontal: 10,
      paddingTop: 6,
      paddingBottom: 4,
      borderBottomWidth: StyleSheet.hairlineWidth,
      borderBottomColor: Colors.cardBorder,
    },
    adPill: {
      paddingHorizontal: 5,
      paddingVertical: 1,
      borderRadius: 4,
      backgroundColor: Colors.darkMode ? "rgba(255,255,255,0.10)" : Colors.surfaceLight,
    },
    adPillText: {
      color: Colors.subtext,
      fontSize: 9,
      fontFamily: "Inter_700Bold",
      letterSpacing: 0.6,
    },
    sponsoredText: {
      color: Colors.subtext,
      fontSize: 10,
      fontFamily: "Inter_500Medium",
    },
    adSlot: {
      width: "100%",
      alignItems: "center",
      justifyContent: "center",
      minHeight: 50,
    },
  })
);
