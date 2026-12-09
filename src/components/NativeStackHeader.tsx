import { AppTopHeaderIconButton } from "@/components/AppTopHeader";
import { useAppColors } from "@/contexts/AppearanceContext";
import { safeGoBack } from "@/utils/navigation";
import { Stack } from "expo-router";
import type { ComponentProps, ReactNode } from "react";
import { useMemo } from "react";
import { Platform } from "react-native";

type StackScreenOptions = NonNullable<ComponentProps<typeof Stack.Screen>["options"]>;

export interface NativeStackHeaderProps {
  title: string;
  onBack?: () => void;
  backLabel?: string;
  iosRightItems?: () => NonNullable<StackScreenOptions extends { unstable_headerRightItems?: infer R } ? (R extends (...args: never[]) => infer Res ? Res : never) : never>;
  androidRight?: () => ReactNode;
}

export function NativeStackHeader({
  title,
  onBack = safeGoBack,
  backLabel = "Back",
  iosRightItems,
  androidRight,
}: NativeStackHeaderProps) {
  const Colors = useAppColors();

  const options = useMemo<StackScreenOptions>(
    () => ({
      title,
      headerShown: true,
      headerTransparent: false,
      headerTitleAlign: "center",
      headerBackButtonDisplayMode: "minimal",
      ...(Platform.OS === "ios"
        ? iosRightItems
          ? { unstable_headerRightItems: iosRightItems }
          : {}
        : {
            headerBackVisible: false,
            headerLeft: () => (
              <AppTopHeaderIconButton onPress={onBack} accessibilityLabel={backLabel} />
            ),
            ...(androidRight ? { headerRight: androidRight } : {}),
          }),
      headerShadowVisible: false,
      headerStyle: { backgroundColor: Colors.background },
      headerTintColor: Colors.text,
    }),
    [Colors.background, Colors.text, androidRight, backLabel, iosRightItems, onBack, title]
  );

  return <Stack.Screen options={options} />;
}

export default NativeStackHeader;
