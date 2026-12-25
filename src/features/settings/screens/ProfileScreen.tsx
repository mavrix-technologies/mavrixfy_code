import { ContentCountryPicker } from "@/components/ContentCountryPicker";
import { NativeStackHeader } from "@/components/NativeStackHeader";
import { useAppAppearance, useAppColors, createThemedStyles } from "@/contexts/AppearanceContext";
import type { AppearancePreference } from "@/constants/colors";
import { useAuth } from "@/contexts/AuthContext";
import { useDownloads } from "@/contexts/DownloadContext";
import { usePlayerActions } from "@/contexts/PlayerContext";
import { clearCatalogPlaylistCache } from "@/data/providers/MusicCatalogProvider";
import { userNeedsOnboarding } from "@/services/auth/userProfile";
import { clearDailyNewReleaseSongCache } from "@/data/providers/NewReleaseProvider";
import { clearFeaturedArtistsCache } from "@/data/providers/ArtistProvider";
import { clearQuickPicksCache } from "@/data/providers/QuickPicksProvider";
import { getAccountScope } from "@/lib/accountScope";
import { setHapticsPreference } from "@/lib/haptics";
import { clearCachedHomePublicPlaylists,notifyHomeCacheInvalidated } from "@/lib/homeCache";
import { queryClient } from "@/lib/query-client";
import { clearSearchRepositoryCache } from "@/lib/searchRepository";
import {
clearRecentlyPlayed,
clearSearchHistory,
getSettings,
hasSeenNewFeatures,
isHighQualityEntitled,
markNewFeaturesSeen,
saveSettings,
setMiniPlayerSecondaryControlPreference,
type AppSettings,
} from "@/lib/storage";
import { requestHighQualityUnlockWithRewardedAd } from "@/services/ads/highQualityEntitlementService";
import { checkAppVersion,getInstalledAppVersion,getInstalledBuildNumber } from "@/services/notificationService";
import { clearYouTubeConnectionStreams, clearYouTubeHomeCache, clearYouTubeSearchCache } from "@/services/youtube/YouTubeMusic";
import { NativePlaybackPlayer } from "@/services/audio/NativePlaybackPlayer";
import { clearUnusedPreparedAudio } from "@/services/audio/nextTrackPreload";
import { clearSavedYouTubeHomeCache } from "@/features/home/hooks/homeFeedCache";
import { Image } from "expo-image";
import { useFocusEffect, useLocalSearchParams, useRouter } from "expo-router";
import { useCallback, useEffect, useState } from "react";
import {
Alert,
Platform,
ScrollView,
StyleSheet,
Text,
View,
} from "react-native";
import { Avatar, Banner } from "react-native-paper";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { ProfileAboutSection } from "../components/ProfileAboutSection";
import { ProfileAccountHeader } from "../components/ProfileAccountHeader";
import { ProfileLibrarySection } from "../components/ProfileLibrarySection";
import { ProfilePlaybackSection } from "../components/ProfilePlaybackSection";
import { SegmentPicker, SimpleRow } from "../components/SettingsUIComponents";

const PROFILE_SECTIONS = {
  appearance: "Appearance",
  "streaming-downloads": "Streaming & Downloads",
  playback: "Playback",
  controls: "Controls",
  library: "Library & Data",
  account: "Account",
  about: "About",
} as const;

const APPEARANCE_OPTIONS: { label: string; value: AppearancePreference }[] = [
  { label: "Light", value: "light" },
  { label: "Dark", value: "dark" },
  { label: "System", value: "system" },
];

type ProfileSection = keyof typeof PROFILE_SECTIONS;

interface ProfileAccountSecurityGroupProps {
  isAuthenticated: boolean;
  email?: string | null;
  onLogout: () => void;
  onDeleteAccount: () => void;
  onSignIn: () => void;
}

function ProfileAccountSecurityGroup({
  isAuthenticated,
  email,
  onLogout,
  onDeleteAccount,
  onSignIn,
}: ProfileAccountSecurityGroupProps) {
  const styles = useStyles();
  return (
    <View style={styles.sectionGroup}>
      {isAuthenticated ? (
        <>
          <SimpleRow icon="mail-outline" title="Email" value={email || "—"} />
          <SimpleRow icon="log-out-outline" title="Sign Out" onPress={onLogout} danger />
          <SimpleRow icon="trash-outline" title="Delete Account" onPress={onDeleteAccount} danger isLast />
        </>
      ) : (
        <SimpleRow icon="log-in-outline" title="Sign In to Manage Account" onPress={onSignIn} isLast />
      )}
    </View>
  );
}

function useProfileSettingsController() {
  const { replace: routerReplace, push: routerPush } = useRouter();
  const { user, isAuthenticated, logout } = useAuth();
  const { changeStreamingQuality } = usePlayerActions();
  const { updatePreferences } = useDownloads();

  const [checkingStoreUpdate, setCheckingStoreUpdate] = useState(false);
  const [changingQuality, setChangingQuality] = useState<AppSettings["streamingQuality"] | null>(null);
  const [settings, setSettings] = useState<AppSettings>({
    streamingQuality: "medium",
    highQualityUnlocked: false,
    highQualityExpiresAt: null,
    videoBackgroundQuality: "auto",
    smartAutoplayEnabled: true,
    smartAutoplayMode: "similar-trending",
    downloadQuality: "high",
    downloadWifiOnly: false,
    dataSaverEnabled: false,
    equalizer: { "60Hz": 0, "150Hz": 0, "400Hz": 0, "1KHz": 0, "2.4KHz": 0, "15KHz": 0 },
    equalizerEnabled: false,
    hapticsEnabled: false,
    miniPlayerSecondaryControl: "queue",
    crossfade: 0,
    gapless: true,
    normalizeVolume: false,
    ambientBackdropEnabled: false,
    preferredLanguages: ["hindi", "punjabi"],
    contentCountry: "",
  });

  useEffect(() => {
    const controller = new AbortController();
    void Promise.all([getSettings(), hasSeenNewFeatures()]).then(([s, seen]) => {
      if (controller.signal.aborted) return;
      queueMicrotask(() => {
        if (controller.signal.aborted) return;
        setSettings(s);
        setHapticsPreference(Boolean(s.hapticsEnabled));
        if (!seen) void markNewFeaturesSeen();
      });
    });
    return () => controller.abort();
  }, []);

  useEffect(() => {
    if (Array.isArray(user?.preferredLanguages) && user.preferredLanguages.length > 0) {
      const controller = new AbortController();
      void import("@/lib/languagePreferences")
        .then(({ syncProfileLanguagesToLocal }) => syncProfileLanguagesToLocal(user.preferredLanguages))
        .then((synced) => {
          if (!controller.signal.aborted && synced) {
            setSettings((current) => ({ ...current, preferredLanguages: synced }));
          }
        })
        .catch(() => {});
      return () => controller.abort();
    }
  }, [user?.preferredLanguages]);

  useEffect(() => {
    if (typeof user?.country === "string" && user.country.trim()) {
      const controller = new AbortController();
      void import("@/lib/countryPreferences")
        .then(({ syncProfileCountryToLocal }) => syncProfileCountryToLocal(user.country))
        .then((synced) => {
          if (!controller.signal.aborted && synced) {
            setSettings((current) =>
              current.contentCountry ? current : { ...current, contentCountry: synced }
            );
          }
        })
        .catch(() => {});
      return () => controller.abort();
    }
  }, [user?.country]);

  useFocusEffect(
    useCallback(() => {
      const controller = new AbortController();
      void getSettings().then((s) => {
        if (!controller.signal.aborted) setSettings(s);
      });
      return () => controller.abort();
    }, [])
  );

  const updateSettings = useCallback(async (partial: Partial<AppSettings>) => {
    if (typeof partial.contentCountry === "string") {
      setSettings((current) => ({ ...current, ...partial }));
      const { saveContentCountry } = await import("@/lib/countryPreferences");
      await saveContentCountry(partial.contentCountry, user?.id);
      const { contentCountry: _ignored, ...rest } = partial;
      if (Object.keys(rest).length === 0) return;
      await saveSettings(rest);
    } else {
      await saveSettings(partial);
      setSettings((current) => ({ ...current, ...partial }));
    }

    if (typeof partial.hapticsEnabled === "boolean") {
      setHapticsPreference(partial.hapticsEnabled);
    }
    if (typeof partial.normalizeVolume === "boolean") {
      void import("@/services/audio/NativePlaybackPlayer")
        .then(({ setNativeNormalizeVolume }) => setNativeNormalizeVolume(Boolean(partial.normalizeVolume)))
        .catch(() => {});
    }
    if (Array.isArray(partial.preferredLanguages)) {
      void import("@/lib/languagePreferences")
        .then(({ savePreferredLanguages }) => savePreferredLanguages(partial.preferredLanguages!, user?.id))
        .catch(() => {});
    }
    if (partial.miniPlayerSecondaryControl) {
      setMiniPlayerSecondaryControlPreference(partial.miniPlayerSecondaryControl);
    }
    if (partial.downloadQuality || typeof partial.downloadWifiOnly === "boolean") {
      try {
        await updatePreferences({
          ...(partial.downloadQuality ? { quality: partial.downloadQuality } : {}),
          ...(typeof partial.downloadWifiOnly === "boolean" ? { wifiOnly: partial.downloadWifiOnly } : {}),
        });
      } catch {
        Alert.alert("Settings not saved", "Could not update download preferences. Please try again.");
      }
    }
  }, [updatePreferences, user?.id]);

  const handleQualityChange = useCallback(
    async (value: AppSettings["streamingQuality"], reapply = false) => {
      if (changingQuality || (!reapply && value === settings.streamingQuality)) return;
      setChangingQuality(value);
      try {
        if (!reapply && value === "high" && !isHighQualityEntitled(settings) && !(await requestHighQualityUnlockWithRewardedAd())) return;
        await changeStreamingQuality(value);
        setSettings(await getSettings());
      } finally {
        setChangingQuality(null);
      }
    },
    [settings, changeStreamingQuality, changingQuality]
  );

  const handleLogout = useCallback(() => {
    Alert.alert("Sign Out", "Are you sure you want to sign out?", [
      { text: "Cancel", style: "cancel" },
      {
        text: "Sign Out",
        style: "destructive",
        onPress: async () => {
          await logout();
          routerReplace("/login");
        },
      },
    ]);
  }, [logout, routerReplace]);

  const handleCheckStoreUpdate = useCallback(async () => {
    if (checkingStoreUpdate) return;
    setCheckingStoreUpdate(true);
    try {
      const versionInfo = await checkAppVersion();
      if (versionInfo?.hasUpdate) {
        routerPush("/force-update" as any);
        return;
      }
      Alert.alert("Latest Version", "You are using the latest version of Mavrixfy.");
    } catch {
      Alert.alert("Error", "Could not check for updates. Please check your connection.");
    } finally {
      setCheckingStoreUpdate(false);
    }
  }, [checkingStoreUpdate, routerPush]);

  const handleClearCache = useCallback(() => {
    Alert.alert(
      "Clear Cache & History",
      "Clear temporary files, search history, and listening history?",
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Clear",
          style: "destructive",
          onPress: async () => {
            try {
              const account = getAccountScope().accountId ?? "guest";
              const homeQueries = { predicate: ({ queryKey }: { queryKey: readonly unknown[] }) =>
                (queryKey[0] === "youtube-home" && queryKey[1] === account) ||
                queryKey[0] === "youtube-explore" || queryKey[0] === "youtube-playlist-suggestions" };
              const histories = Promise.allSettled([clearSearchHistory(), clearRecentlyPlayed()]);
              clearSearchRepositoryCache();
              clearYouTubeSearchCache();
              clearYouTubeHomeCache();
              clearYouTubeConnectionStreams();
              await queryClient.cancelQueries(homeQueries);
              const caches = await Promise.allSettled([
                clearCatalogPlaylistCache(),
                clearCachedHomePublicPlaylists(),
                clearSavedYouTubeHomeCache(account),
                clearDailyNewReleaseSongCache(),
                clearFeaturedArtistsCache(),
                clearQuickPicksCache(),
                Image.clearDiskCache(),
                Image.clearMemoryCache(),
                NativePlaybackPlayer.clearStreamingCache(),
                clearUnusedPreparedAudio(),
              ]);
              const cleared = [...await histories, ...caches];
              void queryClient.resetQueries(homeQueries);
              notifyHomeCacheInvalidated();
              if (cleared.some(result => result.status === "rejected" || result.value === false)) {
                Alert.alert("Notice", "Some cache or history could not be cleared.");
              } else {
                Alert.alert("Done", "Cache and history cleared.");
              }
            } catch {
              Alert.alert("Notice", "Some cache or history could not be cleared.");
            }
          },
        },
      ]
    );
  }, []);

  return {
    user,
    isAuthenticated,
    routerPush,
    routerReplace,
    settings,
    checkingStoreUpdate,
    changingQuality,
    updateSettings,
    handleQualityChange,
    handleLogout,
    handleCheckStoreUpdate,
    handleClearCache,
    appVersion: getInstalledAppVersion(),
    buildNumber: getInstalledBuildNumber(),
  };
}

export function ProfileScreen() {
  const Colors = useAppColors();
  const styles = useStyles();
  const { preference, setPreference } = useAppAppearance();
  const insets = useSafeAreaInsets();
  const { section: sectionParam } = useLocalSearchParams<{ section?: string }>();
  const section = typeof sectionParam === "string" && sectionParam in PROFILE_SECTIONS
    ? sectionParam as ProfileSection
    : null;
  const {
    user,
    isAuthenticated,
    routerPush,
    routerReplace,
    settings,
    checkingStoreUpdate,
    changingQuality,
    updateSettings,
    handleQualityChange,
    handleLogout,
    handleCheckStoreUpdate,
    handleClearCache,
    appVersion,
    buildNumber,
  } = useProfileSettingsController();

  const bottomInset = Platform.OS === "web" ? 20 : insets.bottom;
  const openSection = (target: ProfileSection) => routerPush(`/profile/${target}` as any);
  const hasCountrySet = Boolean(user?.country || settings.contentCountry);
  const hasPendingSetup = isAuthenticated && userNeedsOnboarding(user);

  return (
    <View style={styles.screen}>
      <NativeStackHeader title={section ? PROFILE_SECTIONS[section] : "Profile"} />

      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={[
          styles.scrollBody,
          { paddingTop: section ? 20 : 10, paddingBottom: Math.max(bottomInset, 16) + 32 },
        ]}
        showsVerticalScrollIndicator={false}
      >
        {!section && (
          <>
            <ProfileAccountHeader
              user={user}
              isAuthenticated={isAuthenticated}
              onSignInPress={() => routerReplace("/login")}
            />
            <Banner
              visible={hasPendingSetup}
              elevation={0}
              style={styles.setupBanner}
              contentStyle={styles.setupBannerContent}
              icon={({ size }) => (
                <Avatar.Icon
                  size={size + 10}
                  icon={!hasCountrySet ? "account-cog-outline" : "tune-variant"}
                  color={Colors.primary}
                  style={styles.setupAvatar}
                />
              )}
              actions={[
                {
                  label: "Continue",
                  onPress: () => routerPush("/onboarding"),
                },
              ]}
            >
              {!hasCountrySet
                ? "Finish your music setup by choosing your country and favorite music."
                : "Almost done — finish your music preferences for better recommendations."}
            </Banner>
            <Text style={styles.sectionLabel}>PREFERENCES</Text>
            <View style={styles.sectionGroup}>
              <View style={styles.regionRow}>
                <ContentCountryPicker
                  value={settings.contentCountry || user?.country || ""}
                  subtitle=""
                  onChange={(contentCountry) => void updateSettings({ contentCountry })}
                />
              </View>
              <SimpleRow
                icon="contrast-outline"
                title="Appearance"
                value={APPEARANCE_OPTIONS.find(option => option.value === preference)?.label}
                onPress={() => openSection("appearance")}
              />
              <SimpleRow icon="cloud-download-outline" title="Streaming & Downloads" onPress={() => openSection("streaming-downloads")} />
              <SimpleRow icon="play-circle-outline" title="Playback" onPress={() => openSection("playback")} />
              <SimpleRow icon="hand-left-outline" title="Controls" onPress={() => openSection("controls")} />
              <SimpleRow icon="options-outline" title="Equalizer" onPress={() => routerPush("/equalizer" as any)} isLast />
            </View>

            <Text style={styles.sectionLabel}>LIBRARY</Text>
            <ProfileLibrarySection
              onDownloadedSongs={() => routerPush("/downloaded-songs" as any)}
              onClearCache={handleClearCache}
            />

            <Text style={styles.sectionLabel}>ACCOUNT</Text>
            <ProfileAccountSecurityGroup
              isAuthenticated={isAuthenticated}
              email={user?.email}
              onLogout={handleLogout}
              onDeleteAccount={() => routerPush("/delete-account")}
              onSignIn={() => routerReplace("/login")}
            />
            <View style={[styles.sectionGroup, { marginTop: 12 }]}>
              <SimpleRow icon="information-circle-outline" title="About" onPress={() => openSection("about")} isLast />
            </View>
          </>
        )}

        {(section === "streaming-downloads" || section === "playback" || section === "controls") && (
          <ProfilePlaybackSection
            section={section}
            settings={settings}
            updateSettings={updateSettings}
            onQualityChange={handleQualityChange}
            loadingQuality={changingQuality}
          />
        )}

        {section === "appearance" && (
          <SegmentPicker options={APPEARANCE_OPTIONS} value={preference} onChange={value => {
            void setPreference(value).catch(() =>
              Alert.alert("Appearance not saved", "Please try again."));
          }} />
        )}

        {section === "library" && (
          <ProfileLibrarySection
            onDownloadedSongs={() => routerPush("/downloaded-songs" as any)}
            onClearCache={handleClearCache}
          />
        )}

        {section === "account" && (
          <ProfileAccountSecurityGroup
            isAuthenticated={isAuthenticated}
            email={user?.email}
            onLogout={handleLogout}
            onDeleteAccount={() => routerPush("/delete-account")}
            onSignIn={() => routerReplace("/login")}
          />
        )}

        {section === "about" && (
          <ProfileAboutSection
            appVersion={appVersion}
            buildNumber={buildNumber}
            checkingStoreUpdate={checkingStoreUpdate}
            onCheckStoreUpdate={() => void handleCheckStoreUpdate()}
          />
        )}
      </ScrollView>
    </View>
  );
}

const useStyles = createThemedStyles(Colors => StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  scrollView: {
    flex: 1,
  },
  scrollBody: {
    paddingHorizontal: 16,
  },
  sectionLabel: {
    color: Colors.darkMode ? "rgba(255, 255, 255, 0.38)" : Colors.subtext,
    fontSize: 12.5,
    fontFamily: "Inter_700Bold",
    letterSpacing: 0.9,
    marginTop: 26,
    marginBottom: 10,
    marginLeft: 6,
  },

  sectionGroup: {
    borderRadius: 16,
    backgroundColor: Colors.darkMode ? "rgba(255, 255, 255, 0.04)" : Colors.surfaceLight,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: Colors.darkMode ? "rgba(255, 255, 255, 0.08)" : Colors.cardBorder,
    overflow: "hidden",
  },
  setupBanner: {
    marginTop: 16,
    borderRadius: 16,
    backgroundColor: Colors.primarySoft,
    overflow: "hidden",
  },
  setupBannerContent: {
    backgroundColor: Colors.primarySoft,
  },
  setupAvatar: {
    backgroundColor: Colors.darkMode ? "rgba(38, 225, 154, 0.14)" : Colors.surface,
  },
  regionRow: {
    paddingHorizontal: 18,
    paddingVertical: 15,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: Colors.darkMode ? "rgba(255, 255, 255, 0.07)" : Colors.cardBorder,
  },
}));

export default ProfileScreen;
