import { PlayerSlider } from "@/components/PlayerSlider";
import { IS_WEB } from "@/constants/platform";
import { triggerImpact } from "@/lib/haptics";
import { formatDuration,type Song } from "@/lib/musicData";
import Ionicons from "@expo/vector-icons/Ionicons";
import * as Haptics from "expo-haptics";
import { Image } from "expo-image";
import { LinearGradient } from "expo-linear-gradient";
import { memo,useCallback,useEffect,useMemo,useState } from "react";
import {
ActivityIndicator,
Modal,
Pressable,
Text,
View,
useWindowDimensions,
StyleSheet,
} from "react-native";
import { Gesture, GestureHandlerRootView } from "react-native-gesture-handler";
import Reanimated,{
useAnimatedStyle,
useSharedValue,
withSpring,
} from "react-native-reanimated";
import { scheduleOnRN } from "react-native-worklets";
import { YumaKaraokeView } from "./yumaLyrics/YumaKaraokeView";
import { toYumaDocument } from "./yumaLyrics/lyricsDocument";
import { useSongLyrics } from "./yumaLyrics/useSongLyrics";
import { getSpotifyLyricsBg } from "./karaokeLyricsUtils";
import { styles } from "./styles/karaokeLyricsStyles";
import { LyricsTrackHeader } from "./yumaLyrics/LyricsTrackHeader";
import { usePlaybackTransportActive } from "@/services/audio/PlaybackEngine";

// ─── Fullscreen Modal Subcomponents ──────────────────────────────────────────

const SpotifyModalBottomBar = memo(function SpotifyModalBottomBar({
  currentPositionSeconds,
  durationSeconds,
  isPlaying,
  onTogglePlay,
  onSeek,
}: {
  currentPositionSeconds: number;
  durationSeconds: number;
  isPlaying?: boolean;
  onTogglePlay?: () => void;
  onSeek: (seconds: number) => void;
}) {
  const totalDuration = durationSeconds > 0 ? durationSeconds : 180;
  const [seekingSeconds, setSeekingSeconds] = useState<number | null>(null);

  const displaySeconds = seekingSeconds !== null ? seekingSeconds : currentPositionSeconds;

  const handleSlidingStart = useCallback(() => {
    setSeekingSeconds(currentPositionSeconds);
  }, [currentPositionSeconds]);

  const handleValueChange = useCallback((val: number) => {
    setSeekingSeconds(val);
  }, []);

  const handleSlidingComplete = useCallback(
    (val: number) => {
      setSeekingSeconds(null);
      if (!IS_WEB) {
        void triggerImpact(Haptics.ImpactFeedbackStyle.Medium);
      }
      onSeek(val);
    },
    [onSeek]
  );

  const handleSlidingCancel = useCallback(() => {
    setSeekingSeconds(null);
  }, []);

  return (
    <View style={styles.spotifyBottomBar}>
      {/* Left: Play/Pause button */}
      {onTogglePlay ? (
        <Pressable
          android_disableSound
          onPress={onTogglePlay}
          accessibilityRole="button"
          accessibilityLabel={isPlaying ? "Pause" : "Play"}
          style={({ pressed }) => [
            styles.spotifyBottomPlayBtn,
            pressed && styles.spotifyBottomPlayBtnPressed,
          ]}
        >
          <Ionicons
            name={isPlaying ? "pause" : "play"}
            size={18}
            color="#FFFFFF"
            style={!isPlaying ? { marginLeft: 2 } : undefined}
          />
        </Pressable>
      ) : null}

      {/* Middle: Progress Scrubber Slider */}
      <View style={styles.spotifyBottomSliderWrap}>
        <PlayerSlider
          onDarkBackground
          value={displaySeconds}
          minimumValue={0}
          maximumValue={totalDuration}
          onSlidingStart={handleSlidingStart}
          onValueChange={handleValueChange}
          onSlidingComplete={handleSlidingComplete}
          onSlidingCancel={handleSlidingCancel}
        />
      </View>

      {/* Right: Time string e.g. 0:02 / 0:20 */}
      <Text style={styles.spotifyBottomTimeText}>
        {formatDuration(Math.floor(displaySeconds))} / {formatDuration(Math.floor(totalDuration))}
      </Text>
    </View>
  );
});

/**
 * Full-screen lyrics, queue gestures, and playback controls.
 */
export const FullscreenKaraokeModal = memo(function FullscreenKaraokeModal({
  visible,
  song,
  currentPositionSeconds,
  durationSeconds = 0,
  isPlaying = false,
  onTogglePlay,
  onSeek,
  accentColor,
  onClose,
  onSkip,
}: {
  visible: boolean;
  song: Song | null;
  currentPositionSeconds: number;
  durationSeconds?: number;
  isPlaying?: boolean;
  onTogglePlay?: () => void;
  onSeek: (seconds: number) => void;
  accentColor?: string;
  onClose: () => void;
  onSkip?: (direction: "next" | "prev") => void;
}) {
  const { height: screenHeight, width: screenWidth } = useWindowDimensions();
  const transportActive = usePlaybackTransportActive();
  const { lyricsData, loading } = useSongLyrics(song, visible);
  const document = useMemo(() => lyricsData ? toYumaDocument(lyricsData) : null, [lyricsData]);
  const translateY = useSharedValue(0);
  const songSeed = song?.title || song?.id;
  const screenBgColor = useMemo(
    () => getSpotifyLyricsBg(accentColor, songSeed),
    [accentColor, songSeed]
  );

  const handleDismiss = useCallback(() => {
    translateY.value = withSpring(screenHeight, { damping: 20, stiffness: 220, mass: 0.8 }, (finished) => {
      if (finished) {
        scheduleOnRN(onClose);
      }
    });
  }, [screenHeight, onClose, translateY]);

  useEffect(() => {
    if (visible) {
      translateY.value = 0;
    }
  }, [visible, translateY]);

  const sheetAnimatedStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: translateY.value }],
  }));

  const dismissPanGesture = useMemo(
    () =>
      Gesture.Pan()
        .activeOffsetY(12)
        .failOffsetX([-14, 14])
        .runOnJS(true)
        .onUpdate((e) => {
          if (e.translationY > 0) {
            translateY.value = e.translationY;
          }
        })
        .onEnd((e) => {
          if (e.translationY > 120 || e.velocityY > 700) {
            handleDismiss();
          } else {
            translateY.value = withSpring(0, { damping: 24, stiffness: 260, mass: 0.7 });
          }
        }),
    [handleDismiss, translateY]
  );

  if (!visible || !song) return null;

  const totalDuration = durationSeconds > 0 ? durationSeconds : song.duration || 180;

  return (
    <Modal
      visible={visible}
      animationType="slide"
      transparent={false}
      supportedOrientations={["portrait", "landscape-left", "landscape-right"]}
      onRequestClose={onClose}
    >
      <GestureHandlerRootView style={styles.spotifyModalRoot}>
      <Reanimated.View
        style={[styles.spotifyModalRoot, { backgroundColor: '#10090c' }, sheetAnimatedStyle]}
        renderToHardwareTextureAndroid={true}
        needsOffscreenAlphaCompositing={true}
      >
        <LinearGradient pointerEvents="none" colors={['#10090c', screenBgColor]} style={StyleSheet.absoluteFill} />
        <LyricsTrackHeader song={song} dismissGesture={dismissPanGesture} onClose={onClose} onSkip={onSkip} />
        <View style={{ flex: 1, flexDirection: screenWidth >= 900 ? 'row' : 'column' }}>
          {screenWidth >= 900 && <View style={{ width: '42%', padding: 36, justifyContent: 'center' }}>
            <Image source={{ uri: song.coverUrl }} contentFit="cover"
              style={{ width: '100%', maxWidth: 375, aspectRatio: 1, borderRadius: 28, alignSelf: 'center' }} />
            <Text style={{ color: '#f4f4f5', fontFamily: 'Inter_700Bold', fontSize: 28, marginTop: 28 }}>{song.title}</Text>
            <Text style={{ color: '#a1a1aa', fontFamily: 'Inter_500Medium', fontSize: 17, marginTop: 6 }}>{song.artist}</Text>
            <SpotifyModalBottomBar currentPositionSeconds={currentPositionSeconds} durationSeconds={totalDuration}
              isPlaying={transportActive} onTogglePlay={onTogglePlay} onSeek={onSeek} />
          </View>}
          <View style={{ flex: 1, minHeight: 0, paddingTop: 12, paddingHorizontal: screenWidth >= 900 ? 28 : 8 }}>
            {loading ? <View style={styles.spotifyModalCenterState}>
              <ActivityIndicator color="#FFFFFF" /><Text style={styles.spotifyModalLoadingText}>Loading lyrics...</Text>
            </View> : document && document.lines.length ?
              <YumaKaraokeView document={document} sessionKey={song.id} currentPositionSeconds={currentPositionSeconds}
                isPlaying={isPlaying} onSeek={onSeek} accentColor="#ff8aaf" /> :
              <View style={styles.spotifyModalCenterState}>
                <Ionicons name="musical-notes-outline" size={38} color="rgba(255,255,255,0.3)" />
                <Text style={styles.spotifyModalEmptyTitle}>No Romanized lyrics available for this song</Text>
              </View>}
          </View>
        </View>
        {screenWidth < 900 &&
        <SpotifyModalBottomBar
          currentPositionSeconds={currentPositionSeconds}
          durationSeconds={totalDuration}
          isPlaying={transportActive}
          onTogglePlay={onTogglePlay}
          onSeek={onSeek}
        />}
      </Reanimated.View>
      </GestureHandlerRootView>
    </Modal>
  );
});
