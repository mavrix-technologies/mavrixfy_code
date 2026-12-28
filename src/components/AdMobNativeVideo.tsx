import Ionicons from "@expo/vector-icons/Ionicons";
import { Image } from "expo-image";
import { memo, useEffect, useMemo, useState } from "react";
import { StyleSheet, Text, View } from "react-native";

import AdMobBanner from "@/components/AdMobBanner";
import { AD_UNITS } from "@/constants/admob";
import { createThemedStyles, useAppColors } from "@/contexts/AppearanceContext";
import { useAppIsActive } from "@/lib/appActivity";
import {
  useCanRequestAds,
  getAdRequestOptions,
  getGoogleMobileAdsModule,
  recordAdPaidEvent,
  type GoogleMobileAdsModule,
} from "@/lib/googleMobileAds";
import { logAdEvent, reportAdLoadFailure } from "@/services/ads/adDiagnostics";

const NATIVE_VIDEO_AD_UNIT_ID = AD_UNITS.NATIVE_VIDEO;
const APP_BRAND_ICON = require("../../assets/images/mavrixfy_icon.png");

interface AdMobNativeVideoProps {
  loadDelayMs?: number;
  horizontalMargin?: number;
  showDevPreview?: boolean;
  /** Fall back to an inline adaptive banner when NativeAd has no fill. */
  fallbackToBanner?: boolean;
}

function DevNativePreview({
  horizontalMargin,
}: {
  horizontalMargin: number;
}) {
  const styles = useStyles();
  return (
    <View style={[styles.container, { marginHorizontal: horizontalMargin }]}>
      <View style={[styles.mediaView, styles.devPreviewMedia]}>
        <View style={styles.devPreviewBadge}>
          <Text style={styles.devPreviewBadgeText}>AD · TEST PREVIEW</Text>
        </View>
        <Text style={styles.devPreviewMediaTitle}>Native Video Ad</Text>
        <Text style={styles.devPreviewMediaSub}>
          Live Google test video loads in dev-client &amp; release builds
        </Text>
      </View>
      <View style={styles.infoRow}>
        <Image source={APP_BRAND_ICON} style={styles.logoImage} contentFit="cover" />
        <View style={styles.textColumn}>
          <View style={styles.titleRow}>
            <View style={styles.badgeContainer}>
              <Text style={styles.badgeText}>AD</Text>
            </View>
            <Text style={styles.titleText} numberOfLines={1}>
              Sponsored
            </Text>
          </View>
          <Text style={styles.subtitleText} numberOfLines={2}>
            AdMob Native Video slot
          </Text>
        </View>
        <Text style={styles.actionButtonText}>Learn More</Text>
      </View>
    </View>
  );
}

/**
 * Uses the official react-native-google-mobile-ads v17 `useNativeAd` hook,
 * which owns lifecycle cleanup, StrictMode coalescing, and no-fill vs error status.
 */
function LoadedNativeVideoSlot({
  adsModule,
  horizontalMargin,
  fallbackToBanner,
  showDevPreview,
  autoLoad,
}: {
  adsModule: GoogleMobileAdsModule;
  horizontalMargin: number;
  fallbackToBanner: boolean;
  showDevPreview: boolean;
  autoLoad: boolean;
}) {
  const Colors = useAppColors();
  const styles = useStyles();
  const requestOptions = useMemo(
    () => ({
      ...getAdRequestOptions(),
      startVideoMuted: true,
    }),
    []
  );

  const { status, nativeAd, error } = adsModule.useNativeAd({
    adUnitId: NATIVE_VIDEO_AD_UNIT_ID,
    requestOptions,
    autoLoad,
  });

  useEffect(() => {
    if (status === "loaded" && nativeAd) {
      logAdEvent("native_video", `Loaded responseId=${nativeAd.responseId}`);
      const sub = nativeAd.addAdEventListener(adsModule.NativeAdEventType.PAID, (event) => {
        recordAdPaidEvent("native_video", NATIVE_VIDEO_AD_UNIT_ID, event);
      });
      return () => sub.remove();
    }
    return undefined;
  }, [adsModule, nativeAd, status]);

  useEffect(() => {
    if ((status === "no-fill" || status === "error") && error) {
      reportAdLoadFailure("native_video", NATIVE_VIDEO_AD_UNIT_ID, error);
    }
  }, [status, error]);

  if (status === "no-fill" || status === "error") {
    return fallbackToBanner ? (
      <AdMobBanner variant="inline" horizontalMargin={horizontalMargin} />
    ) : null;
  }

  if (status !== "loaded" || !nativeAd) {
    return __DEV__ && showDevPreview ? (
      <DevNativePreview horizontalMargin={horizontalMargin} />
    ) : null;
  }

  const { NativeAdView, NativeAsset, NativeAssetType, NativeMediaView } = adsModule;
  const rating = typeof nativeAd.starRating === "number" && nativeAd.starRating > 0 ? nativeAd.starRating : null;

  return (
    <View style={[styles.container, { marginHorizontal: horizontalMargin }]}>
      <NativeAdView nativeAd={nativeAd} style={styles.nativeAdView}>
        <View style={styles.headerRow}>
          <View style={styles.badgeContainer}>
            <Text style={styles.badgeText}>AD</Text>
          </View>
          {nativeAd.advertiser ? (
            <NativeAsset assetType={NativeAssetType.ADVERTISER}>
              <Text style={styles.advertiserText} numberOfLines={1}>
                {nativeAd.advertiser}
              </Text>
            </NativeAsset>
          ) : (
            <Text style={styles.advertiserText}>Sponsored</Text>
          )}
          {rating !== null && (
            <NativeAsset assetType={NativeAssetType.STAR_RATING}>
              <View style={styles.ratingRow}>
                <Ionicons name="star" size={11} color="#F5B301" />
                <Text style={styles.ratingText}>{rating.toFixed(1)}</Text>
              </View>
            </NativeAsset>
          )}
        </View>

        <NativeMediaView resizeMode="cover" style={styles.mediaView} />

        <View style={styles.infoRow}>
          {nativeAd.icon ? (
            <NativeAsset assetType={NativeAssetType.ICON}>
              <Image source={{ uri: nativeAd.icon.url }} style={styles.logoImage} contentFit="cover" />
            </NativeAsset>
          ) : (
            <Image source={APP_BRAND_ICON} style={styles.logoImage} contentFit="cover" />
          )}

          <View style={styles.textColumn}>
            <NativeAsset assetType={NativeAssetType.HEADLINE}>
              <Text style={styles.titleText} numberOfLines={1}>
                {nativeAd.headline}
              </Text>
            </NativeAsset>

            {nativeAd.body ? (
              <NativeAsset assetType={NativeAssetType.BODY}>
                <Text style={styles.subtitleText} numberOfLines={2}>
                  {nativeAd.body}
                </Text>
              </NativeAsset>
            ) : nativeAd.store ? (
              <NativeAsset assetType={NativeAssetType.STORE}>
                <Text style={styles.subtitleText} numberOfLines={1}>
                  {nativeAd.store}
                </Text>
              </NativeAsset>
            ) : null}
          </View>

          {nativeAd.callToAction ? (
            <NativeAsset assetType={NativeAssetType.CALL_TO_ACTION}>
              <Text
                style={[
                  styles.actionButtonText,
                  {
                    backgroundColor: Colors.primaryFill,
                    color: Colors.onPrimaryFill,
                  },
                ]}
                numberOfLines={1}
              >
                {nativeAd.callToAction}
              </Text>
            </NativeAsset>
          ) : null}
        </View>
      </NativeAdView>
    </View>
  );
}

const AdMobNativeVideo = memo(function AdMobNativeVideo({
  loadDelayMs = 0,
  horizontalMargin = 16,
  showDevPreview = false,
  fallbackToBanner = true,
}: AdMobNativeVideoProps) {
  const allowed = useCanRequestAds();
  const isAppActive = useAppIsActive();
  const [readyToLoad, setReadyToLoad] = useState(loadDelayMs <= 0);
  const adsModule = allowed && NATIVE_VIDEO_AD_UNIT_ID ? getGoogleMobileAdsModule() : null;

  useEffect(() => {
    if (loadDelayMs <= 0 || !allowed || readyToLoad) return;
    const timer = setTimeout(() => setReadyToLoad(true), loadDelayMs);
    return () => clearTimeout(timer);
  }, [allowed, loadDelayMs, readyToLoad]);

  if (!allowed || !NATIVE_VIDEO_AD_UNIT_ID || !adsModule) {
    return __DEV__ && showDevPreview ? (
      <DevNativePreview horizontalMargin={horizontalMargin} />
    ) : null;
  }

  return (
    <LoadedNativeVideoSlot
      adsModule={adsModule}
      horizontalMargin={horizontalMargin}
      fallbackToBanner={fallbackToBanner}
      showDevPreview={showDevPreview}
      autoLoad={readyToLoad && isAppActive}
    />
  );
});

export default AdMobNativeVideo;

const useStyles = createThemedStyles((Colors) =>
  StyleSheet.create({
    container: {
      marginVertical: 12,
      borderRadius: 16,
      borderWidth: 1,
      borderColor: Colors.cardBorder,
      overflow: "hidden",
      backgroundColor: Colors.darkMode ? "#1A1D21" : Colors.surface,
    },
    nativeAdView: {
      width: "100%",
      backgroundColor: Colors.darkMode ? "#1A1D21" : Colors.surface,
    },
    headerRow: {
      flexDirection: "row",
      alignItems: "center",
      gap: 6,
      paddingHorizontal: 12,
      paddingVertical: 8,
    },
    advertiserText: {
      flex: 1,
      color: Colors.subtext,
      fontSize: 11,
      fontFamily: "Inter_500Medium",
    },
    ratingRow: {
      flexDirection: "row",
      alignItems: "center",
      gap: 3,
    },
    ratingText: {
      color: Colors.subtext,
      fontSize: 11,
      fontFamily: "Inter_600SemiBold",
    },
    mediaView: {
      width: "100%",
      aspectRatio: 16 / 9,
      backgroundColor: Colors.darkMode ? "#0D0F12" : Colors.surfaceLight,
    },
    devPreviewMedia: {
      alignItems: "center",
      justifyContent: "center",
      paddingHorizontal: 20,
      gap: 6,
    },
    devPreviewBadge: {
      paddingHorizontal: 8,
      paddingVertical: 3,
      borderRadius: 6,
      backgroundColor: Colors.primarySoft,
    },
    devPreviewBadgeText: {
      color: Colors.primary,
      fontSize: 10,
      fontFamily: "Inter_700Bold",
      letterSpacing: 0.6,
    },
    devPreviewMediaTitle: {
      color: Colors.text,
      fontSize: 15,
      fontFamily: "Inter_700Bold",
    },
    devPreviewMediaSub: {
      color: Colors.subtext,
      fontSize: 12,
      fontFamily: "Inter_400Regular",
      textAlign: "center",
    },
    infoRow: {
      flexDirection: "row",
      alignItems: "center",
      paddingHorizontal: 12,
      paddingVertical: 12,
      gap: 10,
    },
    logoImage: {
      width: 42,
      height: 42,
      borderRadius: 10,
      backgroundColor: Colors.surfaceLight,
      flexShrink: 0,
    },
    textColumn: {
      flex: 1,
      minWidth: 0,
      justifyContent: "center",
      gap: 2,
    },
    titleRow: {
      flexDirection: "row",
      alignItems: "center",
      gap: 6,
    },
    badgeContainer: {
      backgroundColor: Colors.darkMode ? "rgba(255,255,255,0.10)" : Colors.surfaceLight,
      borderRadius: 4,
      paddingHorizontal: 5,
      paddingVertical: 1.5,
    },
    badgeText: {
      color: Colors.subtext,
      fontSize: 9,
      fontFamily: "Inter_700Bold",
      letterSpacing: 0.6,
    },
    titleText: {
      color: Colors.text,
      fontSize: 14,
      fontFamily: "Inter_600SemiBold",
      flexShrink: 1,
    },
    subtitleText: {
      color: Colors.subtext,
      fontSize: 12,
      lineHeight: 16,
      fontFamily: "Inter_400Regular",
    },
    actionButtonText: {
      fontSize: 12,
      fontFamily: "Inter_700Bold",
      borderRadius: 18,
      paddingHorizontal: 14,
      paddingVertical: 8,
      overflow: "hidden",
      textAlign: "center",
      flexShrink: 0,
    },
  })
);
