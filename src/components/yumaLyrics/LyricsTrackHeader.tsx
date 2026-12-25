import type { Song } from '@/lib/musicData';
import { triggerImpact } from '@/lib/haptics';
import { IS_WEB } from '@/constants/platform';
import Ionicons from '@expo/vector-icons/Ionicons';
import * as Haptics from 'expo-haptics';
import { Image } from 'expo-image';
import { memo, useCallback, useMemo } from 'react';
import { Pressable, Text, View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import { styles } from '../styles/karaokeLyricsStyles';

interface LyricsTrackHeaderProps {
  song: Song;
  dismissGesture: ReturnType<typeof Gesture.Pan>;
  onSkip?: (direction: 'next' | 'prev') => void;
  onClose: () => void;
}

const SNAP_BACK = { damping: 24, stiffness: 260, mass: 0.7 };

export const LyricsTrackHeader = memo(function LyricsTrackHeader({ song, dismissGesture, onSkip, onClose }: LyricsTrackHeaderProps) {
  const offsetX = useSharedValue(0);
  const skip = useCallback((direction: 'next' | 'prev') => {
    if (!IS_WEB) void triggerImpact(Haptics.ImpactFeedbackStyle.Light);
    onSkip?.(direction);
  }, [onSkip]);
  const gesture = useMemo(() => {
    const swipe = Gesture.Pan()
      .enabled(Boolean(onSkip))
      .activeOffsetX([-14, 14])
      .failOffsetY([-12, 12])
      .onUpdate(event => {
        offsetX.value = Math.max(-72, Math.min(72, event.translationX * 0.5));
      })
      .onEnd(event => {
        const distance = Math.abs(event.translationX);
        const fling = distance >= 16 && Math.abs(event.velocityX) >= 600 && Math.sign(event.velocityX) === Math.sign(event.translationX);
        const deliberate = distance >= 52 || fling;
        if (deliberate && distance > Math.abs(event.translationY)) {
          scheduleOnRN(skip, event.translationX < 0 ? 'next' : 'prev');
        }
      })
      .onFinalize(() => { offsetX.value = withSpring(0, SNAP_BACK); });
    return Gesture.Race(swipe, dismissGesture);
  }, [dismissGesture, offsetX, onSkip, skip]);
  const trackStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: offsetX.value }],
    opacity: 1 - Math.min(0.3, Math.abs(offsetX.value) / 180),
  }));

  return <View style={styles.spotifyModalHeader}>
    <GestureDetector gesture={gesture}>
      <Animated.View collapsable={false} style={[styles.lyricsHeaderTrack, trackStyle]}
        accessible accessibilityRole={onSkip ? 'adjustable' : 'text'}
        accessibilityLabel={`${song.title}, ${song.artist}`}
        accessibilityHint={onSkip ? 'Swipe left for the next song, or right for the previous song' : undefined}
        accessibilityActions={onSkip ? [{ name: 'increment', label: 'Next song' }, { name: 'decrement', label: 'Previous song' }] : undefined}
        onAccessibilityAction={event => {
          if (event.nativeEvent.actionName === 'increment') skip('next');
          if (event.nativeEvent.actionName === 'decrement') skip('prev');
        }}>
        {song.coverUrl ? <Image source={{ uri: song.coverUrl }} style={styles.spotifyHeaderArtwork} contentFit="cover" transition={200} /> :
          <View style={[styles.spotifyHeaderArtwork, styles.spotifyHeaderArtworkFallback]}>
            <Ionicons name="musical-notes" size={20} color="rgba(255,255,255,0.7)" />
          </View>}
        <View style={styles.spotifyHeaderSongInfo}>
          <Text style={styles.spotifyHeaderTitle}>{song.title}</Text>
          <Text style={styles.spotifyHeaderArtist}>{song.artist}</Text>
        </View>
      </Animated.View>
    </GestureDetector>
    <Pressable onPress={onClose} hitSlop={12} style={styles.spotifyHeaderCloseBtn}
      accessibilityRole="button" accessibilityLabel="Close lyrics">
      <Ionicons name="close" size={16} color="#FFFFFF" />
    </Pressable>
  </View>;
});
