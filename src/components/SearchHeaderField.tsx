import { createThemedStyles, useAppAppearance, useAppColors } from "@/contexts/AppearanceContext";
import Ionicons from "@expo/vector-icons/Ionicons";
import { forwardRef, memo, useImperativeHandle, useRef } from "react";
import {
  Platform,
  Pressable,
  StyleSheet,
  TextInput,
  type TextInputInstance,
  type StyleProp,
  type ViewStyle,
} from "react-native";

import { LiquidGlassView } from "./LiquidGlassView";

export type SearchHeaderFieldProps = {
  value: string;
  onChangeText: (text: string) => void;
  onSubmit?: () => void;
  onClear: () => void;
  onFocus?: () => void;
  onBlur?: () => void;
  placeholder?: string;
  accessibilityLabel?: string;
  autoFocus?: boolean;
  theme?: "light" | "dark";
  style?: StyleProp<ViewStyle>;
};

export const SearchHeaderField = memo(
  forwardRef<TextInputInstance, SearchHeaderFieldProps>(function SearchHeaderField(
    {
      value,
      onChangeText,
      onSubmit,
      onClear,
      onFocus,
      onBlur,
      placeholder = "Search songs, albums, artists, playlists",
      accessibilityLabel = "Search songs, artists, albums, or playlists",
      autoFocus = false,
      theme = "dark",
      style,
    },
    ref
  ) {
    const Colors = useAppColors();
    const { scheme } = useAppAppearance();
  const styles = useStyles();
    const isDark = theme === "dark";
    const innerInputRef = useRef<TextInputInstance>(null);

    useImperativeHandle(ref, () => innerInputRef.current as TextInputInstance);

    const handleContainerTouch = () => {
      if (!innerInputRef.current?.isFocused()) {
        innerInputRef.current?.focus();
      }
    };

    return (
      <Pressable
        onPress={handleContainerTouch}
        style={styles.pressableContainer}
        accessible={false}
      >
        <LiquidGlassView
          borderRadius={19}
          style={[styles.field, isDark ? styles.fieldDark : styles.fieldLight, style]}
        >
          <Ionicons
            name="search"
            size={17}
            color={Colors.subtext}
            style={styles.searchIcon}
          />
          <TextInput
            ref={innerInputRef}
            style={[styles.input, isDark ? styles.inputDark : styles.inputLight]}
            placeholder={placeholder}
            placeholderTextColor={Colors.subtext}
            value={value}
            onChangeText={onChangeText}
            onSubmitEditing={onSubmit}
            onFocus={onFocus}
            onBlur={onBlur}
            autoFocus={autoFocus}
            inputMode="search"
            returnKeyType="search"
            autoCorrect={false}
            autoCapitalize="none"
            clearButtonMode={Platform.OS === "ios" ? "while-editing" : "never"}
            keyboardAppearance={scheme}
            selectionColor={Colors.primary}
            accessibilityLabel={accessibilityLabel}
            accessibilityHint="Enter a search query"
          />
          {Platform.OS !== "ios" && value.length > 0 ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Clear search"
              onPress={onClear}
              hitSlop={8}
              style={({ pressed }) => [styles.clearButton, pressed && styles.clearButtonPressed]}
            >
              <Ionicons
                name="close-circle"
                size={18}
                color={Colors.subtext}
              />
            </Pressable>
          ) : null}
        </LiquidGlassView>
      </Pressable>
    );
  })
);

export default SearchHeaderField;

const useStyles = createThemedStyles(Colors => StyleSheet.create({
  pressableContainer: {
    width: "100%",
  },
  field: {
    width: "100%",
    flexDirection: "row",
    alignItems: "center",
    overflow: "hidden",
  },
  fieldLight: {
    height: 38,
    borderRadius: 19,
    paddingHorizontal: 12,
    gap: 8,
  },
  fieldDark: {
    height: 38,
    borderRadius: 19,
    paddingHorizontal: 12,
    gap: 8,
  },
  searchIcon: {
    marginLeft: 2,
  },
  input: {
    flex: 1,
    minWidth: 0,
    height: "100%",
    paddingVertical: 0,
  },
  inputLight: {
    color: Colors.darkMode ? "#0F172A" : Colors.text,
    fontSize: 15,
    fontFamily: "Inter_500Medium",
  },
  inputDark: {
    color: Colors.text,
    fontSize: 15,
    fontFamily: "Inter_400Regular",
  },
  clearButton: {
    width: 24,
    height: 24,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
  },
  clearButtonPressed: {
    opacity: 0.72,
  },
}));
