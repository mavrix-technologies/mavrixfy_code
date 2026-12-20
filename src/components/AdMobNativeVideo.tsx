import { Image } from "expo-image";
import { useEffect,useState } from "react";
import { StyleSheet,Text,View } from "react-native";

import { AD_UNITS } from "@/constants/admob";
import { getGoogleMobileAdsModule,initializeMobileAds,type GoogleNativeAd } from "@/lib/googleMobileAds";
import { logger } from "@/lib/logger";

const NATIVE_VIDEO_AD_UNIT_ID = AD_UNITS.NATIVE_VIDEO;
const APP_BRAND_ICON = require("../../assets/images/mavrixfy_icon.png");

export default function AdMobNativeVideo({
  loadDelayMs = 0,
  horizontalMargin = 16,
  showDevPreview = false,
}: {
  loadDelayMs?: number;
  horizontalMargin?: number;
  showDevPreview?: boolean;
}) {
  const [nativeAd, setNativeAd] = useState<GoogleNativeAd | null>(null);
  const [adLoaded, setAdLoaded] = useState(false);
  const [adError, setAdError] = useState(false);

  useEffect(() => {
    let active = true;
    let loadedAd: GoogleNativeAd | null = null;
    let timer: any = null;

    const loadNativeVideoAd = async () => {
      try {
        const adsModule = getGoogleMobileAdsModule();
        if (!adsModule || !NATIVE_VIDEO_AD_UNIT_ID) {
          if (active) setAdError(true);
          return;
        }

        await initializeMobileAds();
        if (!active) return;

        const { NativeAd } = adsModule;
        const ad = await NativeAd.createForAdRequest(NATIVE_VIDEO_AD_UNIT_ID, {
          requestNonPersonalizedAdsOnly: false,
          startVideoMuted: true,
        });

        if (!active) {
          ad.destroy();
          return;
        }

        loadedAd = ad;
        setNativeAd(ad);
        setAdLoaded(true);
      } catch (err) {
        logger.warn("[Ads] Failed to load native video ad:", err);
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
        loadedAd.destroy();
      }
    };
  }, [loadDelayMs]);

  const adsModule = nativeAd ? getGoogleMobileAdsModule() : null;

  if (adError || !NATIVE_VIDEO_AD_UNIT_ID || !nativeAd || !adsModule || !adLoaded) {
    if (__DEV__ && showDevPreview) {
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
            <Image
              source={APP_BRAND_ICON}
              style={styles.logoImage}
              contentFit="cover"
            />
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
                AdMob Native Video slot (hidden in production if unfilled)
              </Text>
            </View>
            <Text style={styles.actionButtonText}>Learn More</Text>
          </View>
        </View>
      );
    }
    return null;
  }

  const { NativeAdView, NativeAsset, NativeAssetType, NativeMediaView } = adsModule;

  return (
    <View style={[styles.container, { marginHorizontal: horizontalMargin }]}>
      <NativeAdView nativeAd={nativeAd} style={styles.nativeAdView}>
        <NativeMediaView resizeMode="cover" style={styles.mediaView} />

        <View style={styles.infoRow}>
          {nativeAd.icon ? (
            <NativeAsset assetType={NativeAssetType.ICON}>
              <Image
                source={{ uri: nativeAd.icon.url }}
                style={styles.logoImage}
                contentFit="cover"
              />
            </NativeAsset>
          ) : (
            <Image
              source={APP_BRAND_ICON}
              style={styles.logoImage}
              contentFit="cover"
            />
          )}

          <View style={styles.textColumn}>
            <View style={styles.titleRow}>
              <View style={styles.badgeContainer}>
                <Text style={styles.badgeText}>AD</Text>
              </View>
              <NativeAsset assetType={NativeAssetType.HEADLINE}>
                <Text style={styles.titleText} numberOfLines={1}>
                  {nativeAd.headline}
                </Text>
              </NativeAsset>
            </View>

            {nativeAd.body && (
              <NativeAsset assetType={NativeAssetType.BODY}>
                <Text style={styles.subtitleText} numberOfLines={2}>
                  {nativeAd.body}
                </Text>
              </NativeAsset>
            )}
          </View>

          {nativeAd.callToAction && (
            <NativeAsset assetType={NativeAssetType.CALL_TO_ACTION}>
              <Text style={styles.actionButtonText}>{nativeAd.callToAction}</Text>
            </NativeAsset>
          )}
        </View>
      </NativeAdView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    marginHorizontal: 16,
    marginVertical: 12,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.08)",
    overflow: "hidden",
    backgroundColor: "#11141a",
  },
  nativeAdView: {
    width: "100%",
    backgroundColor: "#11141a",
  },
  mediaView: {
    width: "100%",
    aspectRatio: 16 / 9,
    backgroundColor: "#000000",
  },
  devPreviewMedia: {
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 20,
    gap: 6,
    backgroundColor: "#0b0f16",
  },
  devPreviewBadge: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
    backgroundColor: "rgba(38, 225, 154, 0.14)",
    borderWidth: 0.5,
    borderColor: "rgba(38, 225, 154, 0.45)",
  },
  devPreviewBadgeText: {
    color: "#26e19a",
    fontSize: 10,
    fontFamily: "Inter_700Bold",
    letterSpacing: 0.6,
  },
  devPreviewMediaTitle: {
    color: "#ffffff",
    fontSize: 15,
    fontFamily: "Inter_700Bold",
  },
  devPreviewMediaSub: {
    color: "rgba(255, 255, 255, 0.6)",
    fontSize: 12,
    fontFamily: "Inter_400Regular",
    textAlign: "center",
  },
  infoRow: {
    flexDirection: "row",
    alignItems: "center",
    padding: 12,
    gap: 12,
  },
  logoImage: {
    width: 40,
    height: 40,
    borderRadius: 8,
    backgroundColor: "rgba(255, 255, 255, 0.03)",
  },
  textColumn: {
    flex: 1,
    justifyContent: "center",
    gap: 2,
  },
  titleRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  badgeContainer: {
    backgroundColor: "rgba(255, 255, 255, 0.08)",
    borderRadius: 3,
    paddingHorizontal: 4,
    paddingVertical: 1.5,
    borderWidth: 0.5,
    borderColor: "rgba(255, 255, 255, 0.15)",
  },
  badgeText: {
    color: "rgba(255, 255, 255, 0.7)",
    fontSize: 8,
    fontFamily: "Inter_700Bold",
    letterSpacing: 0.5,
  },
  titleText: {
    color: "#ffffff",
    fontSize: 13,
    fontFamily: "Inter_600SemiBold",
    flexShrink: 1,
  },
  subtitleText: {
    color: "rgba(255, 255, 255, 0.5)",
    fontSize: 11,
    lineHeight: 15,
    fontFamily: "Inter_400Regular",
  },
  actionButtonText: {
    color: "#10141a",
    fontSize: 11,
    fontFamily: "Inter_700Bold",
    backgroundColor: "#26e19a",
    borderRadius: 16,
    paddingHorizontal: 12,
    paddingVertical: 6.5,
    overflow: "hidden",
    textAlign: "center",
  },
});
