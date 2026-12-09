import SongRowSkeleton from "@/components/SongRowSkeleton";
import { createThemedStyles } from "@/contexts/AppearanceContext";
import React from "react";
import { StyleSheet,Text,View } from "react-native";

interface PlaylistTrackListEmptyProps {
  loading: boolean;
  collectionKind: string;
  loadError: string;
}

export const PlaylistTrackListEmpty: React.FC<PlaylistTrackListEmptyProps> = ({
  loading,
  collectionKind,
  loadError,
}) => {
  const styles = useStyles();
  if (loading) {
    return <SongRowSkeleton count={6} />;
  }

  return (
    <View style={styles.inlineWrap}>
      <Text style={styles.inlineText}>
        {loadError || `No tracks available in this ${collectionKind.toLowerCase()}.`}
      </Text>
    </View>
  );
};

const useStyles = createThemedStyles(Colors => StyleSheet.create({
  inlineWrap: {
    paddingVertical: 40,
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
  },
  inlineText: {
    color: Colors.subtext,
    fontSize: 14,
    fontFamily: "Inter_500Medium",
    textAlign: "center",
    paddingHorizontal: 32,
  },
}));
