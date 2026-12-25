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
import { logger } from "@/lib/logger";
import { memo, useEffect, useMemo, useRef, useState } from "react";
import { StyleSheet, Text, useWindowDimensions, View } from "react-native";

// Never fall back to AD_UNITS.NATIVE — mismatched unit formats always fail in AdMob.
const BANNER_AD_UNIT_ID = AD_UNITS.BANNER;
const RETRY_BACKOFF_MS = 30000;

export type AdMobBannerVariant = "anchored" | "inline";

interface AdMobBannerProps {
  loadDelayMs?: number;
  variant?: AdMobBannerVariant;
  maxHeight?: number;
  horizontalMargin?: number;
}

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
  const [attempt, setAttempt] = useState(0);
  const [adsModule, setAdsModule] = useState<GoogleMobileAdsModule | null>(null);
  const retryTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const retriedRef = useRef(false);

  const requestOptions = useMemo(() => allowed ? getAdRequestOptions() : undefined, [allowed]);
  // Account for horizontal card margin + 2px border so adaptive banners fit cleanly without clipping.
  const innerWidth = Math.max(280, Math.floor(windowWidth - horizontalMargin * 2 - 2));

  useEffect(() => {
    if (!isOnline || !isAppActive) return;
    if (hasError && retriedRef.current) {
      // Coming back online in the foreground gives a failed slot one clean reload.
      retriedRef.current = false;
      setHasError(false);
      setIsLoaded(false);
      setAttempt((prev) => prev + 1);
    }
  }, [hasError, isAppActive, isOnline]);

  useEffect(() => {
    let cancelled = false;
    const timer = setTimeout(() => {
      if (!cancelled && allowed) setAdsModule(getGoogleMobileAdsModule());
    }, Math.max(0, loadDelayMs));
    return () => {
      cancelled = true;
      clearTimeout(timer);
      if (retryTimerRef.current) {
        clearTimeout(retryTimerRef.current);
        retryTimerRef.current = null;
      }
    };
  }, [loadDelayMs, attempt, allowed]);

  if (!allowed || !adsModule || !BANNER_AD_UNIT_ID || hasError) {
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
        !isLoaded && styles.hidden,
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
            key={`banner-${variant}-${attempt}`}
            unitId={BANNER_AD_UNIT_ID}
            size={adSize}
            width={innerWidth}
            maxHeight={variant === "inline" ? maxHeight : undefined}
            requestOptions={requestOptions}
            onAdLoaded={() => {
              setIsLoaded(true);
              setHasError(false);
              retriedRef.current = false;
            }}
            onPaid={(event) => {
              recordAdPaidEvent(`banner_${variant}`, BANNER_AD_UNIT_ID, event);
            }}
            onAdFailedToLoad={(error) => {
              logger.warn(`[Ads] Banner (${variant}) failed to load:`, error);
              setIsLoaded(false);
              setHasError(true);
              if (!retriedRef.current && isOnline && isAppActive) {
                retriedRef.current = true;
                retryTimerRef.current = setTimeout(() => {
                  setHasError(false);
                  setAttempt((prev) => prev + 1);
                }, RETRY_BACKOFF_MS);
              }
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
