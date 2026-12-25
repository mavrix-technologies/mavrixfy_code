import { useAppColors } from "@/contexts/AppearanceContext";
import { useAuth } from "@/contexts/AuthContext";
import MusicTasteSetup from "@/features/assistant/components/MusicTasteSetup";
import { AiSparkleAvatar } from "@/features/assistant/components/AssistantRichText";
import { useMusicTaste } from "@/features/assistant/hooks/useMusicTaste";
import type { MusicTaste } from "@/features/assistant/musicTaste";
import { getActiveContentCountry, normalizeIsoCountryCode, saveContentCountry, useContentCountry } from "@/lib/countryPreferences";
import { db } from "@/lib/firebase";
import { savePreferredLanguages } from "@/lib/languagePreferences";
import { userNeedsOnboarding } from "@/services/auth/userProfile";
import { useRouter } from "expo-router";
import { doc, serverTimestamp, setDoc } from "firebase/firestore";
import { useCallback, useEffect } from "react";
import { ActivityIndicator, View } from "react-native";

export default function OnboardingRoute() {
  const Colors = useAppColors();
  const router = useRouter();
  const { firebaseUser, isGuest, user } = useAuth();
  const uid = isGuest ? undefined : firebaseUser?.uid;
  const taste = useMusicTaste(uid);
  const { preference } = useContentCountry();

  const finishRoute = useCallback(() => {
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace("/(tabs)");
    }
  }, [router]);

  const alreadyCompleted = Boolean(uid) && !userNeedsOnboarding(user, preference);

  useEffect(() => {
    if (alreadyCompleted) {
      router.replace("/(tabs)");
    }
  }, [alreadyCompleted, router]);

  const markOnboardingComplete = useCallback(async (countryCode?: string) => {
    if (!uid) return;
    try {
      await setDoc(
        doc(db, "users", uid),
        {
          onboardingCompleted: true,
          ...(countryCode ? { country: countryCode } : {}),
          updatedAt: serverTimestamp(),
        },
        { merge: true }
      );
    } catch {
      // Offline writes queue automatically in Firestore
    }
  }, [uid]);

  const handleSave = useCallback(
    async (draft: MusicTaste, countryCode?: string): Promise<boolean> => {
      if (countryCode !== undefined) {
        await saveContentCountry(countryCode, uid);
      }
      if (draft.languages.length > 0) {
        await savePreferredLanguages(draft.languages, uid);
      }
      const saved = await taste.save(draft);
      if (saved) {
        await markOnboardingComplete(countryCode);
      }
      return saved;
    },
    [markOnboardingComplete, taste, uid]
  );

  const isInitialOnboarding = Boolean(uid) && !alreadyCompleted;

  const handleClose = useCallback(() => {
    finishRoute();
  }, [finishRoute]);

  if (alreadyCompleted || taste.status === "loading") {
    return (
      <View style={{ flex: 1, alignItems: "center", justifyContent: "center", backgroundColor: Colors.background }}>
        <ActivityIndicator size="small" color={Colors.primary} />
      </View>
    );
  }

  return (
    <MusicTasteSetup
      key={uid ?? "guest"}
      asScreen
      includeCountry
      hideSkip={isInitialOnboarding}
      initial={taste.profile}
      initialCountry={preference || normalizeIsoCountryCode(user?.country) || getActiveContentCountry()}
      signedIn={Boolean(uid)}
      completeTitle="You're all set"
      completeCtaLabel="Start listening"
      renderMavAvatar={(size) => <AiSparkleAvatar size={size} />}
      onSave={handleSave}
      onClose={handleClose}
    />
  );
}
