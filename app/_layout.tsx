import AddSongsBottomSheet from "@/components/AddSongsModal";
import { ErrorBoundary } from "@/components/ErrorBoundary";
import QueueBottomSheet from "@/components/QueueBottomSheet";
import { RatingPromptHost } from "@/components/RatingPromptModal";
import { ShareModal } from "@/components/ShareModal";
import { AppAppearanceProvider, createThemedStyles, useAppAppearanceState, useAppColors } from "@/contexts/AppearanceContext";
import { LaunchSplash } from "@/features/launch/LaunchSplash";
import { getLaunchReadySnapshot, publishLaunchReady, subscribeLaunchReady } from "@/features/launch/launchReadiness";
import { hideNativeSplash } from "@/features/launch/nativeSplash";
import { AuthProvider,useAuth } from "@/contexts/AuthContext";
import { DownloadProvider } from "@/contexts/DownloadContext";
import { NetworkProvider } from "@/contexts/NetworkContext";
import { PlayerProvider } from "@/contexts/PlayerContext";
import { useScreenTracking } from "@/hooks/useScreenTracking";
import { globalAddSongsSheetRef } from "@/lib/addSongsSheetRef";
import { logAppOpen, logSession, setUserId, setUserProperties } from "@/lib/analytics";
import { initCrashlytics, recordNonFatalError } from "@/lib/crashlytics";
import { startColdStartTrace, stopColdStartTrace } from "@/lib/performance";
import { useLibraryStore } from "@/features/library/store/libraryStore";
import { GUEST_LOGIN_ENABLED } from "@/lib/authFeatures";
import { logger } from "@/lib/logger";
import { syncProfileCountryToLocal, useContentCountry } from "@/lib/countryPreferences";
import { syncProfileLanguagesToLocal } from "@/lib/languagePreferences";
import { userNeedsOnboarding } from "@/services/auth/userProfile";
import * as Animated from "@/lib/nativeAnimated";
import { queryClient } from "@/lib/query-client";
import { globalQueueSheetRef } from "@/lib/queueRef";
import { initRemoteConfig } from "@/lib/remoteConfig";
import { syncEqualizerWithNative } from "@/services/audio/audioEqualizer";
import { initializeMobileAds, isFullScreenAdShowing } from "@/lib/googleMobileAds";
import { maybeShowAppOpenAdOnResume, preloadAppOpenAd, showAppOpenAdOnColdStart } from "@/services/ads/appOpenAdService";
import { preloadInterstitialAd } from "@/services/ads/interstitialAdService";
import { preloadRewardedAd } from "@/services/ads/rewardedAdService";
import { YouTubePoTokenHost } from "@/services/youtube/YouTubePoTokenHost";
import { checkAppVersion, getInstalledAppVersion, registerForPushNotificationsAsync, setupNotificationResponseHandler } from "@/services/notificationService";
import { showGlobalToast,subscribeGlobalToast,type ToastAction } from "@/utils/globalToast";
import { runAfterIdle } from "@/utils/idleTask";
import { Anton_400Regular } from "@expo-google-fonts/anton";
import { Inter_400Regular } from "@expo-google-fonts/inter/400Regular";
import { Inter_500Medium } from "@expo-google-fonts/inter/500Medium";
import { Inter_600SemiBold } from "@expo-google-fonts/inter/600SemiBold";
import { Inter_700Bold } from "@expo-google-fonts/inter/700Bold";
import { Inter_800ExtraBold } from "@expo-google-fonts/inter/800ExtraBold";
import Feather from "@expo/vector-icons/Feather";
import FontAwesome from "@expo/vector-icons/FontAwesome";
import Ionicons from "@expo/vector-icons/Ionicons";
import MaterialCommunityIcons from "@expo/vector-icons/MaterialCommunityIcons";
import MaterialIcons from "@expo/vector-icons/MaterialIcons";
import { QueryClientProvider } from "@tanstack/react-query";
import { useFonts } from "expo-font";
import { DarkTheme,DefaultTheme,Stack,ThemeProvider,useRouter,useSegments } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { useCallback,useEffect,useMemo,useRef,useState,useSyncExternalStore } from "react";
import {
AppState,
LogBox,
Linking,
Platform,
Pressable,
StyleSheet,
Text,
View,
type LayoutChangeEvent,
} from "react-native";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { MD3DarkTheme,MD3LightTheme,PaperProvider } from "react-native-paper";
import { useSafeAreaInsets } from "react-native-safe-area-context";

LogBox.ignoreLogs([
  "Unable to activate keep awake",
  "setBackgroundColorAsync",
]);

initCrashlytics();
startColdStartTrace();

export const unstable_settings = { anchor: "(tabs)" };

const NAV_UNMOUNT_SEGMENTS = new Set(["login", "onboarding", "import-songs", "profile", "delete-account"]);

const GLOBAL_TOAST_VISIBLE_MS = 1050;

const getNavigationTheme = (Colors: ReturnType<typeof useAppColors>, isDark: boolean) => {
  const base = isDark ? DarkTheme : DefaultTheme;
  return {
    ...base,
    colors: {
      ...base.colors,
      primary: Colors.primary,
      background: Colors.background,
      card: Colors.surface,
      text: Colors.text,
      border: Colors.cardBorder,
      notification: Colors.error,
    },
  };
};

const getPaperTheme = (Colors: ReturnType<typeof useAppColors>, isDark: boolean) => {
  const base = isDark ? MD3DarkTheme : MD3LightTheme;
  return {
    ...base,
    colors: {
      ...base.colors,
      primary: Colors.primary,
      onPrimary: isDark ? Colors.onPrimaryFill : Colors.onMedia,
      primaryContainer: Colors.primarySoft,
      onPrimaryContainer: Colors.text,
      error: Colors.error,
      background: Colors.background,
      surface: Colors.surface,
      surfaceVariant: Colors.surfaceLight,
      onSurface: Colors.text,
      onSurfaceVariant: Colors.subtext,
      outline: Colors.controlBorder,
    },
  };
};

export { showGlobalToast };

function GlobalToast() {
  const Colors = useAppColors();
  const styles = useStyles();
  const insets = useSafeAreaInsets();
  const [opacity] = useState(() => new Animated.Value(0));
  const [message, setMessage] = useState("Added to queue");
  const [visible, setVisible] = useState(false);
  const [action, setAction] = useState<ToastAction>();

  const showToast = useCallback((nextMessage: string, nextAction?: ToastAction) => {
    // react-doctor-disable-next-line react-doctor/no-impure-state-updater -- intentional state update in callback
    setMessage(nextMessage);
    setAction(nextAction);
    setVisible(true);
  }, []);

  useEffect(() => {
    return subscribeGlobalToast(showToast);
  }, [showToast]);

  useEffect(() => {
    if (!visible) return;

    opacity.stopAnimation();
    opacity.setValue(0);

    const animation = Animated.sequence([
      Animated.timing(opacity, {
        toValue: 1,
        duration: 120,
        isInteraction: false,
        useNativeDriver: true,
      }),
      Animated.delay(action ? 8000 : GLOBAL_TOAST_VISIBLE_MS),
      Animated.timing(opacity, {
        toValue: 0,
        duration: 160,
        isInteraction: false,
        useNativeDriver: true,
      }),
    ]);

    animation.start(({ finished }) => {
      if (finished) {
        setVisible(false);
      }
    });

    return () => {
      animation.stop();
    };
  }, [visible, message, opacity, action]);

  if (!visible) return null;

  const translateY = opacity.interpolate({
    inputRange: [0, 1],
    outputRange: [10, 0],
    extrapolate: "clamp",
  });

  return (
    <View pointerEvents="box-none" style={[styles.toastHost, { bottom: Math.max(142, insets.bottom + 126) }]}>
      <Animated.View
        style={[
          styles.toast,
          {
            opacity,
            transform: [{ translateY }],
          },
        ]}
      >
        <Ionicons name={action ? "information-circle" : "checkmark-circle"} size={16} color={Colors.primary} />
        <Text style={styles.toastText}>{message}</Text>
        {action && <Pressable accessibilityRole="link" accessibilityLabel={action.label}
          style={{ minHeight: 44, justifyContent: "center" }}
          onPress={() => {
            setVisible(false);
            if (!/^(?:https:|mailto:|tel:)/i.test(action.url.trim())) {
              showGlobalToast("Could not open the link.");
              return;
            }
            void Linking.openURL(action.url).catch(() => showGlobalToast("Could not open the link."));
          }}>
          <Text style={{ color: Colors.primary, fontWeight: "600" }}>{action.label}</Text>
        </Pressable>}
      </Animated.View>
    </View>
  );
}

function useRootLayoutNavigation(launchComplete: boolean) {
  useScreenTracking();
  const { push: routerPush, replace: routerReplace } = useRouter();
  const segments = useSegments();
  const { loading, isAuthenticated, isGuest, firebaseUser, user } = useAuth();
  const totalPlaylists = useLibraryStore((s) => s.playlists.length);

  useEffect(() => {
    setUserId(firebaseUser?.uid ?? null);
    const creationTime = firebaseUser?.metadata?.creationTime;
    const signupDate = creationTime
      ? new Date(creationTime).toISOString().slice(0, 10)
      : undefined;
    const userType = user?.isAdmin
      ? "admin"
      : isGuest || !isAuthenticated
        ? "guest"
        : "registered";
    setUserProperties({
      app_version: getInstalledAppVersion(),
      user_type: userType,
      ...(signupDate ? { signup_date: signupDate } : {}),
      total_playlists: totalPlaylists,
    });
  }, [firebaseUser?.metadata?.creationTime, firebaseUser?.uid, isAuthenticated, isGuest, totalPlaylists, user?.isAdmin]);

  useEffect(() => {
    if (!launchComplete) return;
    return setupNotificationResponseHandler((route) => {
      try {
        routerPush(route as any);
      } catch {
        // Ignore invalid deep-link route
      }
    });
  }, [launchComplete, routerPush]);
  const { preference: localCountryPreference } = useContentCountry();
  const isAllowedGuest = GUEST_LOGIN_ENABLED && isGuest;
  const activeSegment = segments[0] as string;
  const needsOnboarding = isAuthenticated && userNeedsOnboarding(user, localCountryPreference);

  useEffect(() => {
    if (Array.isArray(user?.preferredLanguages) && user.preferredLanguages.length > 0) {
      void syncProfileLanguagesToLocal(user.preferredLanguages).catch(() => {});
    }
  }, [user?.preferredLanguages]);

  useEffect(() => {
    if (typeof user?.country === "string" && user.country.trim()) {
      void syncProfileCountryToLocal(user.country).catch(() => {});
    }
  }, [user?.country]);

  // â”€â”€ App Startup & Version Check Sequence â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
  useEffect(() => {
    if (loading || !launchComplete) return;

    let isActive = true;
    let cancelIdle: (() => void) | undefined;

    const run = async () => {
      if (!isActive) return;

      if (firebaseUser?.uid) {
        void registerForPushNotificationsAsync(firebaseUser.uid);
      }

      const versionInfo = await checkAppVersion().catch(() => null);
      if (versionInfo?.hasUpdate && isActive) {
        try { routerReplace("/force-update" as any); } catch { /* ignore */ }
      }
    };

    const timer = setTimeout(() => {
      cancelIdle = runAfterIdle(() => {
        run().catch((err) => logger.error("[Layout] Startup check failed:", err));
      });
    }, 3000);

    return () => {
      isActive = false;
      clearTimeout(timer);
      cancelIdle?.();
    };
  }, [loading, launchComplete, firebaseUser?.uid, routerReplace]);

  const lastRedirectKeyRef = useRef<string | null>(null);

  useEffect(() => {
    if (loading) return;

    const seg0 = segments[0] as string | undefined;
    const inProtected = seg0 === "(tabs)";
    const inAuthOnly = seg0 === "login";
    const inOnboarding = seg0 === "onboarding";

    let target: "/(tabs)" | "/login" | "/onboarding" | null = null;
    if (needsOnboarding && !inOnboarding && (inProtected || inAuthOnly)) {
      target = "/onboarding";
    } else if (isAuthenticated && inAuthOnly && !needsOnboarding) {
      target = "/(tabs)";
    } else if (!isAuthenticated && !isAllowedGuest && (inProtected || inOnboarding)) {
      target = "/login";
    }

    if (!target) {
      lastRedirectKeyRef.current = null;
      return;
    }

    const redirectKey = `${seg0 ?? ""}:${target}`;
    if (lastRedirectKeyRef.current === redirectKey) return;
    lastRedirectKeyRef.current = redirectKey;
    routerReplace(target);
  }, [loading, isAuthenticated, isAllowedGuest, needsOnboarding, segments, routerReplace]);

  const unmountNavBar = NAV_UNMOUNT_SEGMENTS.has(activeSegment);

  useEffect(() => {
    if (unmountNavBar) {
      globalQueueSheetRef.current?.collapse();
    }
  }, [unmountNavBar]);

  // ── Official AdMob Launch (Splash App Open Video) & Preload Lifecycle ────
  // Shows straight out of LaunchSplash (never interrupts login, onboarding, or Home browsing).
  const allowLaunchAd = !loading && (isAuthenticated || isAllowedGuest) &&
    activeSegment !== "login" && activeSegment !== "onboarding" && activeSegment !== "force-update";
  const adLifecycleReady = launchComplete && allowLaunchAd;
  const backgroundedAtRef = useRef<number | null>(null);

  useEffect(() => {
    if (!adLifecycleReady) return;
    void preloadAppOpenAd();
    void preloadInterstitialAd();
    void preloadRewardedAd();
    const subscription = AppState.addEventListener("change", (nextState) => {
      if (nextState === "background" || nextState === "inactive") {
        if (isFullScreenAdShowing()) return;
        if (backgroundedAtRef.current === null) {
          backgroundedAtRef.current = Date.now();
        }
      } else if (nextState === "active" && backgroundedAtRef.current !== null) {
        const elapsedMs = Date.now() - backgroundedAtRef.current;
        backgroundedAtRef.current = null;
        void maybeShowAppOpenAdOnResume(elapsedMs);
      }
    });
    return () => subscription.remove();
  }, [adLifecycleReady]);

  const redirectPending =
    (needsOnboarding && (activeSegment === "(tabs)" || activeSegment === "login")) ||
    (isAuthenticated && activeSegment === "login" && !needsOnboarding) ||
    (!isAuthenticated && !isAllowedGuest && (activeSegment === "(tabs)" || activeSegment === "onboarding"));
  return {
    launchReady: !loading && !!activeSegment && !redirectPending,
    allowLaunchAd,
    playerToolsEnabled: !loading && (isAuthenticated || isAllowedGuest) && activeSegment !== "login" && activeSegment !== "onboarding",
  };
}

const isAndroid = Platform.OS === "android";

// The route hosts one shared gesture-driven player surface on both platforms.
const playerScreenOptions = {
  presentation: "transparentModal" as const,
  animation: "none" as const,
  gestureEnabled: false,
  contentStyle: { backgroundColor: "transparent" },
};

const useQueueScreenOptions = createThemedStyles(Colors => ({
  presentation: "formSheet" as const,
  animation: "slide_from_bottom" as const,
  animationDuration: 250,
  sheetAllowedDetents: [1],
  sheetGrabberVisible: true,
  sheetCornerRadius: 24,
  contentStyle: { backgroundColor: Colors.darkMode ? "#1E1E1E" : Colors.surface },
}));

const useSongOptionsScreenOptions = createThemedStyles(Colors => ({
  presentation: isAndroid ? ("transparentModal" as const) : ("formSheet" as const),
  animation: isAndroid ? ("none" as const) : ("slide_from_bottom" as const),
  animationDuration: 220,
  sheetAllowedDetents: [0.88, 1],
  sheetCornerRadius: 24,
  contentStyle: { backgroundColor: isAndroid ? "transparent" : Colors.surface },
}));

const artistMixScreenOptions = {
  presentation: isAndroid ? ("formSheet" as const) : ("card" as const),
  ...(isAndroid && {
    sheetAllowedDetents: [1],
    sheetCornerRadius: 24,
  }),
};

function RootLayoutNav({ launchComplete }: { launchComplete: boolean }) {
  const Colors = useAppColors();
  const queueScreenOptions = useQueueScreenOptions();
  const songOptionsScreenOptions = useSongOptionsScreenOptions();
  const { launchReady, allowLaunchAd, playerToolsEnabled } = useRootLayoutNavigation(launchComplete);
  const [navigationLaidOut, setNavigationLaidOut] = useState(false);
  const markNavigationLaidOut = useCallback(({ nativeEvent: { layout } }: LayoutChangeEvent) => {
    if (layout.width > 0 && layout.height > 0) setNavigationLaidOut(true);
  }, []);

  useEffect(() => {
    if (launchReady && navigationLaidOut) publishLaunchReady(allowLaunchAd);
  }, [launchReady, navigationLaidOut, allowLaunchAd]);

  return (
    <View style={{ flex: 1 }} onLayout={markNavigationLaidOut} accessibilityElementsHidden={!launchComplete}
      importantForAccessibility={launchComplete ? "auto" : "no-hide-descendants"}>
      <Stack
        screenOptions={{
          headerShown: false,
          orientation: "portrait",
          contentStyle: { backgroundColor: Colors.background },
          animation: "slide_from_right",
          animationDuration: 240,
          gestureEnabled: true,
          fullScreenGestureEnabled: false,
        }}
      >
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="player" options={playerScreenOptions} dangerouslySingular />
        <Stack.Screen name="queue" options={queueScreenOptions} />
        <Stack.Screen name="song-options" options={songOptionsScreenOptions} />
        <Stack.Screen name="artist-mix" options={artistMixScreenOptions} />
        <Stack.Screen name="downloaded-songs" />
        <Stack.Screen name="downloads" />
        <Stack.Screen name="playlist" />
        <Stack.Screen name="artist" />
        <Stack.Screen name="profile" />
        <Stack.Screen name="profile/[section]" />
        <Stack.Screen name="login" />
        <Stack.Screen name="onboarding" options={{ headerShown: false, gestureEnabled: false }} />
        <Stack.Screen name="equalizer" />
        <Stack.Screen name="listening-history" />
        <Stack.Screen name="assistant" />
      </Stack>

      {playerToolsEnabled && <YouTubePoTokenHost />}

      {playerToolsEnabled && <View style={[StyleSheet.absoluteFill, { zIndex: 999 }]} pointerEvents="box-none">
        <QueueBottomSheet ref={globalQueueSheetRef} />
        <AddSongsBottomSheet ref={globalAddSongsSheetRef} />
      </View>}
    </View>
  );
}

export default function RootLayout() {
  const appearance = useAppAppearanceState();
  const { colors: Colors, scheme, ready: appearanceReady } = appearance;
  const isDark = scheme === "dark";
  const navigationTheme = useMemo(() => getNavigationTheme(Colors, isDark), [Colors, isDark]);
  const paperTheme = useMemo(() => getPaperTheme(Colors, isDark), [Colors, isDark]);
  const [error, setError] = useState<Error | null>(null);
  // Owned above AuthProvider's keyed subtree: signing in must not replay startup.
  const launchSnapshot = useSyncExternalStore(subscribeLaunchReady, getLaunchReadySnapshot);
  const launchReady = launchSnapshot.ready;
  const [launchAdFinished, setLaunchAdFinished] = useState(false);
  const [launchComplete, setLaunchComplete] = useState(false);
  const [fontDeadlineReached, setFontDeadlineReached] = useState(false);
  const launchAdStartedRef = useRef(false);
  const finishLaunch = useCallback(() => setLaunchComplete(true), []);

  useEffect(() => {
    void initializeMobileAds();
    void preloadAppOpenAd();
  }, []);

  const launchAdDone = launchReady && appearanceReady && !launchSnapshot.allowLaunchAd
    ? true
    : launchAdFinished;

  // Hold LaunchSplash until the full-screen opening ad finishes (or skips/times out).
  useEffect(() => {
    if (!launchReady || !appearanceReady || launchAdStartedRef.current || !launchSnapshot.allowLaunchAd) return;
    launchAdStartedRef.current = true;
    void showAppOpenAdOnColdStart(4000)
      .catch(() => false)
      .finally(() => {
        setLaunchAdFinished(true);
      });
  }, [launchReady, appearanceReady, launchSnapshot.allowLaunchAd]);

  useEffect(() => {
    if (launchComplete) return;
    const timer = setTimeout(() => {
      // Never tear down the splash state while a full-screen launch ad is actively presenting.
      if (isFullScreenAdShowing()) return;
      void hideNativeSplash("launchFailsafe");
      setLaunchAdFinished(true);
      setLaunchComplete(true);
    }, 9000);
    return () => clearTimeout(timer);
  }, [launchComplete]);

  useEffect(() => {
    if (Platform.OS === "android") {
      try {
        // eslint-disable-next-line @typescript-eslint/no-require-imports -- Load optional Android SystemUI inside its platform guard.
        const SystemUI = require("expo-system-ui");
        SystemUI.setBackgroundColorAsync?.(Colors.background)?.catch?.(() => { });
      } catch {
        // SystemUI not available in current environment
      }
    }
  }, [Colors.background]);

  useEffect(() => {
    if (!launchComplete) return;
    stopColdStartTrace({ ads_enabled: launchSnapshot.allowLaunchAd });
    return runAfterIdle(() => {
      void initRemoteConfig();
      void logAppOpen();
      void logSession("cold_start");
      void syncEqualizerWithNative();
    });
  }, [launchComplete, launchSnapshot.allowLaunchAd]);

  useEffect(() => {
    let lastBackgroundAt = 0;
    let lastState = AppState.currentState;
    const sub = AppState.addEventListener("change", (nextState) => {
      if (nextState === "background" || nextState === "inactive") {
        if (lastState === "active") lastBackgroundAt = Date.now();
      } else if (nextState === "active" && lastState !== "active") {
        if (lastBackgroundAt > 0 && Date.now() - lastBackgroundAt >= 30_000) {
          void logAppOpen();
          void logSession("foreground");
        }
      }
      lastState = nextState;
    });
    return () => sub.remove();
  }, []);

  const [fontsLoaded, fontError] = useFonts({
    Inter_400Regular,
    Inter_500Medium,
    Inter_600SemiBold,
    Inter_700Bold,
    Inter_800ExtraBold,
    Anton_400Regular,
    ...Ionicons.font,
    ...MaterialIcons.font,
    ...MaterialCommunityIcons.font,
    ...Feather.font,
    ...FontAwesome.font,
  });

  useEffect(() => {
    if (fontsLoaded || fontError || fontDeadlineReached) return;
    const timer = setTimeout(() => {
      logger.warn("[Launch] Font loading exceeded 8s; continuing with fallback fonts.");
      setFontDeadlineReached(true);
    }, 8000);
    return () => clearTimeout(timer);
  }, [fontsLoaded, fontError, fontDeadlineReached]);

  const handleError = useCallback((err: Error) => {
    recordNonFatalError(err, "ui:ErrorBoundary");
    void hideNativeSplash("rootError");
    setError(err);
  }, []);

  if (error) {
    return (
      <View style={{ flex: 1, justifyContent: "center", alignItems: "center", backgroundColor: Colors.background, padding: 20 }}>
        <Text style={{ color: Colors.error, fontSize: 20, marginBottom: 10 }}>Error Loading App</Text>
        <Text style={{ color: Colors.text, fontSize: 14 }}>{error.message}</Text>
      </View>
    );
  }

  return (
    <AppAppearanceProvider value={appearance}>
      <ErrorBoundary onError={handleError}>
        <QueryClientProvider client={queryClient}>
          <GestureHandlerRootView style={{ flex: 1 }}>
            <ThemeProvider value={navigationTheme}>
              <PaperProvider theme={paperTheme}>
                <NetworkProvider>
                  <AuthProvider>
                    {(fontsLoaded || fontError || fontDeadlineReached) ? (
                      <DownloadProvider>
                        <PlayerProvider>
                          <RootLayoutNav launchComplete={launchComplete} />
                          <GlobalToast />
                          <ShareModal />
                          <RatingPromptHost />
                        </PlayerProvider>
                      </DownloadProvider>
                    ) : null}
                  </AuthProvider>
                </NetworkProvider>
              </PaperProvider>
            </ThemeProvider>
            <StatusBar style={isDark ? "light" : "dark"} />
            {!launchComplete && <LaunchSplash ready={launchReady && appearanceReady && launchAdDone} onComplete={finishLaunch} />}
          </GestureHandlerRootView>
        </QueryClientProvider>
      </ErrorBoundary>
    </AppAppearanceProvider>
  );
}

const useStyles = createThemedStyles(Colors => StyleSheet.create({
  toastHost: {
    position: "absolute",
    left: 0,
    right: 0,
    alignItems: "center",
    zIndex: 50,
  },
  toast: {
    flexDirection: "row",
    alignItems: "center",
    gap: 7,
    maxWidth: "78%",
    paddingVertical: 9,
    paddingHorizontal: 14,
    borderRadius: 20,
    backgroundColor: Colors.darkMode ? "rgba(24, 28, 34, 0.96)" : Colors.surface,
    borderWidth: 1,
    borderColor: Colors.cardBorderStrong,
  },
  toastText: {
    flexShrink: 1,
    color: Colors.text,
    fontSize: 13,
    fontFamily: "Inter_700Bold",
  },
}));
