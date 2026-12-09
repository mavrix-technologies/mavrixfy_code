import React from "react";
import { View } from "react-native";

import AdMobBanner from "@/components/AdMobBanner";
import { KaraokeLyricsView } from "@/components/KaraokeLyricsView";
import type { Song } from "@/lib/musicData";
import { usePlaybackProgressStore } from "@/services/audio/playbackProgressStore";
import { AboutArtistCard,RelatedSongsSection } from "./PlayerDiscoverySections";

export interface PlayerBottomDetailsSectionProps {
  screenSong: Song;
  playbackActive: boolean;
  accentColor: string;
  darkBackdrop?: boolean;
  onTogglePlay: () => void;
  onLyricSeek: (seconds: number) => void;
  onToggleFullScreenLyrics: () => void;
  artistDetails: any;
  artistLoading: boolean;
  onViewArtistProfile: () => void;
  relatedSongs: Song[];
  onPlayRelatedSong: (song: Song) => void;
}

export const PlayerBottomDetailsSection = React.memo(function PlayerBottomDetailsSection({
  screenSong,
  playbackActive,
  accentColor,
  darkBackdrop = false,
  onTogglePlay,
  onLyricSeek,
  onToggleFullScreenLyrics,
  artistDetails,
  artistLoading,
  onViewArtistProfile,
  relatedSongs,
  onPlayRelatedSong,
}: PlayerBottomDetailsSectionProps) {
  return (
    <View>
      <LiveKaraokeLyrics
        song={screenSong}
        isPlaying={playbackActive}
        accentColor={accentColor}
        onTogglePlay={onTogglePlay}
        onSeek={onLyricSeek}
        onToggleFullScreen={onToggleFullScreenLyrics}
      />

      <AdMobBanner loadDelayMs={1200} />

      <AboutArtistCard
        artistDetails={artistDetails}
        loading={artistLoading}
        darkBackdrop={darkBackdrop}
        onPress={onViewArtistProfile}
      />

      <RelatedSongsSection
        songs={relatedSongs}
        darkBackdrop={darkBackdrop}
        onSongPress={onPlayRelatedSong}
      />
    </View>
  );
});

PlayerBottomDetailsSection.displayName = "PlayerBottomDetailsSection";

const LiveKaraokeLyrics = React.memo(function LiveKaraokeLyrics(
  props: Omit<React.ComponentProps<typeof KaraokeLyricsView>, "currentPositionSeconds">
) {
  const { positionMillis } = usePlaybackProgressStore();
  return <KaraokeLyricsView {...props} currentPositionSeconds={positionMillis / 1000} />;
});
