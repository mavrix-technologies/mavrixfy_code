import Ionicons from "@expo/vector-icons/Ionicons";
import { Image } from "expo-image";
import { memo, useEffect, useState } from "react";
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
  type GoogleNativeAd,
} from "@/lib/googleMobileAds";
import { logger } from "@/lib/logger";

const NATIVE_VIDEO_AD_UNIT_ID = AD_UNITS.NATIVE_VIDEO;
const NATIVE_VIDEO_RETRY_COOLDOWN_MS = 20_000;
let lastNativeVideoFailureAt = 0;
const APP_BRAND_ICON = require("../../assets/images/mavrixfy_icon.png");

interface AdMobNativeVideoProps {
  loadDelayMs?: number;
  horizontalMargin?: number;
  showDevPreview?: boolean;
  /** Fall back to an inline adaptive banner when NativeAd has no fill (prevents $0 slots). */
  fallbackToBanner?: boolean;
}

const AdMobNativeVideo = memo(function AdMobNativeVideo({
  loadDelayMs = 0,
  horizontalMargin = 16,
  showDevPreview = false,
  fallbackToBanner = true,
}: AdMobNativeVideoProps) {
  const allowed = useCanRequestAds();
  const isAppActive = useAppIsActive();
  const Colors = useAppColors();
  const styles = useStyles();
  const [nativeAd, setNativeAd] = useState<GoogleNativeAd | null>(null);
  const [adLoaded, setAdLoaded] = useState(false);
  const [adError, setAdError] = useState(false);

  useEffect(() => {
    if (!allowed || !isAppActive) return;
    if (lastNativeVideoFailureAt > 0 && Date.now() - lastNativeVideoFailureAt < NATIVE_VIDEO_RETRY_COOLDOWN_MS) {
      setAdError(true);
      return;
    }
    setAdError(false);
    setNativeAd(null);
    let active = true;
    let loadedAd: GoogleNativeAd | null = null;
    let timer: ReturnType<typeof setTimeout> | null = null;

    const loadNativeVideoAd = async () => {
      try {
        const adsModule = getGoogleMobileAdsModule();
        if (!adsModule || !NATIVE_VIDEO_AD_UNIT_ID) {
          if (active) setAdError(true);
          return;
        }

        const { NativeAd, NativeAdEventType } = adsModule;
        const ad = await NativeAd.createForAdRequest(NATIVE_VIDEO_AD_UNIT_ID, {
          ...getAdRequestOptions(),
          startVideoMuted: true,
        });

        if (!active) {
          ad.destroy();
          return;
        }

        ad.addAdEventListener(NativeAdEventType.PAID, (event) => {
          recordAdPaidEvent("native_video", NATIVE_VIDEO_AD_UNIT_ID, event);
        });

        lastNativeVideoFailureAt = 0;
        loadedAd = ad;
        setNativeAd(ad);
        setAdLoaded(true);
      } catch (err) {
        logger.warn("[Ads] Failed to load native video ad:", err);
        lastNativeVideoFailureAt = Date.now();
        if (active) setAdError(true);
      }
    };

    if (loadDelayMs <= 0) {
      void loadNativeVideoAd();
    } else {
      timer = setTimeout(loadNativeVideoAd, loadDelayMs);
    }

    return () => {
      active = false;
      if (timer) clearTimeout(timer);
      if (loadedAd) {
        loadedAd.removeAllAdEventListeners();
        loadedAd.destroy();
      }
    };
  }, [loadDelayMs, allowed, isAppActive]);

  const adsModule = nativeAd ? getGoogleMobileAdsModule() : null;

  if (!allowed || adError || !NATIVE_VIDEO_AD_UNIT_ID || !nativeAd || !adsModule || !adLoaded) {
    if (__DEV__ && showDevPreview && !adError) {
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

    if (adError && fallbackToBanner) {
      return <AdMobBanner variant="inline" horizontalMargin={horizontalMargin} />;
    }

    return null;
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
