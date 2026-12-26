import { useOptionalPlayerProgress } from "@/contexts/PlayerContext";
import type { MiniPlayerSecondaryControl } from "@/lib/storage";
import Ionicons from "@expo/vector-icons/Ionicons";
import React, { useRef } from "react";
import {
  Pressable,
  View,
  type ViewInstance,
} from "react-native";
import { useStyles } from "./layoutStyles";

export type MiniPlayerSecondaryControlButtonProps = {
  control: MiniPlayerSecondaryControl;
  size: number;
  radius: number;
  backgroundColor: string;
  borderColor: string;
  iconColor: string;
  shellStyle?: object | object[];
  onQueue: () => void;
  onNext: () => void;
  onPrev: () => void;
  onMore: () => void;
};

export function MiniPlayerSecondaryControlButton({
  control,
  size,
  radius,
  backgroundColor,
  borderColor,
  iconColor,
  shellStyle,
  onQueue,
  onNext,
  onPrev,
  onMore,
}: MiniPlayerSecondaryControlButtonProps) {
  const styles = useStyles();
  const buttonRef = useRef<ViewInstance>(null);
  const action = (() => {
    switch (control) {
      case "next":
        return { icon: "play-skip-forward" as const, onPress: onNext, label: "Next track" };
      case "prev":
        return { icon: "play-skip-back" as const, onPress: onPrev, label: "Previous track" };
      case "more":
        return { icon: "ellipsis-horizontal" as const, onPress: onMore, label: "More options" };
      default:
        return { icon: "list" as const, onPress: onQueue, label: "Open queue" };
    }
  })();

  return (
    <View ref={buttonRef} collapsable={false}>
      <Pressable
        android_disableSound
        onPress={action.onPress}
        hitSlop={14}
        accessibilityRole="button"
        accessibilityLabel={action.label}
        style={({ pressed }) => [
          shellStyle,
          {
            width: size,
            height: size,
            borderRadius: radius,
            backgroundColor,
            borderColor,
          },
          pressed && styles.miniButtonPressed,
        ]}
      >
        <Ionicons
          name={action.icon}
          size={control === "more" ? 18 : 20}
          color={iconColor}
        />
      </Pressable>
    </View>
  );
}

export const MiniPlayerProgressBar = React.memo(function MiniPlayerProgressBar({
  fillColor,
  ios = false,
}: {
  fillColor: string;
  ios?: boolean;
}) {
  const styles = useStyles();
  const playerProgress = useOptionalPlayerProgress();
  const progress = playerProgress?.progress ?? 0;
  const scaleX = Number.isFinite(progress) ? Math.max(0, Math.min(1, progress)) : 0;

  return (
    <View pointerEvents="none" style={ios ? styles.iosMiniPlayerProgressTrack : styles.playerProgressTrack}>
      <View
        style={[
          ios ? styles.iosMiniPlayerProgressFill : styles.playerProgressFill,
          {
            width: "100%",
            transformOrigin: "left center",
            transform: [{ scaleX }],
            backgroundColor: fillColor,
          },
        ]}
      />
    </View>
  );
});
MiniPlayerProgressBar.displayName = "MiniPlayerProgressBar";

export const IOSMiniPlayerProgressBar = React.memo(function IOSMiniPlayerProgressBar({
  fillColor,
}: {
  fillColor: string;
}) {
  return <MiniPlayerProgressBar fillColor={fillColor} ios />;
});
IOSMiniPlayerProgressBar.displayName = "IOSMiniPlayerProgressBar";
