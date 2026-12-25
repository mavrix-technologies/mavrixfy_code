import { createThemedStyles, useAppColors } from "@/contexts/AppearanceContext";
import { requiresAdPrivacyOptions, showAdPrivacyOptions } from "@/lib/googleMobileAds";
import { useEffect, useState } from "react";
import { openPrivacyPolicy,openTermsOfService } from "@/lib/legal";
import { markRatingCompleted, openPlayStoreForRating } from "@/services/rating/ratingPromptService";
import { showGlobalToast } from "@/utils/globalToast";
import { ActivityIndicator,StyleSheet,Text,View } from "react-native";
import { SimpleRow } from "./SettingsUIComponents";

export interface ProfileAboutSectionProps {
  appVersion: string;
  buildNumber: string;
  checkingStoreUpdate: boolean;
  onCheckStoreUpdate: () => void;
}

export function ProfileAboutSection({
  appVersion,
  buildNumber,
  checkingStoreUpdate,
  onCheckStoreUpdate,
}: ProfileAboutSectionProps) {
  const Colors = useAppColors();
  const styles = useStyles();
  const [showPrivacyOptions, setShowPrivacyOptions] = useState(false);

  useEffect(() => {
    let active = true;
    void requiresAdPrivacyOptions().then((required) => {
      if (active) setShowPrivacyOptions(required);
    });
    return () => { active = false; };
  }, []);

  return (
    <>
      <View style={styles.sectionGroup}>
        <SimpleRow
          icon="information-circle-outline"
          title="Version"
          value={`v${appVersion} (${buildNumber})`}
        />
        <SimpleRow
          icon="arrow-up-circle-outline"
          title="Check for Updates"
          onPress={onCheckStoreUpdate}
          trailing={
            checkingStoreUpdate ? (
              <ActivityIndicator size="small" color={Colors.primary} />
            ) : undefined
          }
        />
        <SimpleRow
          icon="star-outline"
          title="Rate Mavrixfy"
          onPress={() => {
            void openPlayStoreForRating().then((opened) => {
              if (opened) {
                void markRatingCompleted();
              } else {
                showGlobalToast("Could not open the store right now.");
              }
            });
          }}
        />
        <SimpleRow
          icon="shield-checkmark-outline"
          title="Privacy Policy"
          onPress={() => void openPrivacyPolicy()}
        />
        {showPrivacyOptions && (
          <SimpleRow
            icon="shield-outline"
            title="Ad Privacy Choices"
            onPress={() => void showAdPrivacyOptions().catch(() => {
              showGlobalToast("Could not open ad privacy choices.");
            })}
          />
        )}
        <SimpleRow
          icon="document-text-outline"
          title="Terms of Service"
          onPress={() => void openTermsOfService()}
          isLast
        />
      </View>

      <View style={styles.footerCredits}>
        <Text style={styles.footerCreditsLabel}>DEVELOPED BY</Text>
        <Text style={styles.footerCreditsName}>Satvik Patel</Text>
      </View>
    </>
  );
}

const useStyles = createThemedStyles(Colors => StyleSheet.create({
  sectionGroup: {
    borderRadius: 16,
    backgroundColor: Colors.darkMode ? "rgba(255, 255, 255, 0.04)" : Colors.surfaceLight,
    overflow: "hidden",
  },
  footerCredits: {
    alignItems: "center",
    justifyContent: "center",
    marginTop: 36,
    marginBottom: 16,
    gap: 3,
  },
  footerCreditsLabel: {
    color: Colors.darkMode ? "rgba(255, 255, 255, 0.35)" : Colors.subtext,
    fontSize: 10.5,
    fontFamily: "Inter_600SemiBold",
    letterSpacing: 2,
    textTransform: "uppercase",
  },
  footerCreditsName: {
    color: Colors.darkMode ? "rgba(255, 255, 255, 0.8)" : Colors.text,
    fontSize: 13,
    fontFamily: "Inter_700Bold",
    letterSpacing: 0.6,
  },
}));
