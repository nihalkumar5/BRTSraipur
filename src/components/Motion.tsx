// Small motion pieces. Each one stays still when the user has asked the OS to reduce motion.
import React, { useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, Animated, Easing, Platform, StyleProp, StyleSheet, View, ViewStyle } from 'react-native';
import { Bus } from 'lucide-react-native';

const native = Platform.OS !== 'web';

function useReduceMotion() {
  const [reduce, setReduce] = useState(false);
  useEffect(() => {
    AccessibilityInfo.isReduceMotionEnabled().then(setReduce).catch(() => {});
    const sub = AccessibilityInfo.addEventListener('reduceMotionChanged', setReduce);
    return () => sub.remove();
  }, []);
  return reduce;
}

/** Fades and lifts its children in, `delay` ms after mount. */
export function Rise({ delay = 0, children, style }: { delay?: number; children: React.ReactNode; style?: StyleProp<ViewStyle> }) {
  const reduce = useReduceMotion();
  const v = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (reduce) {
      v.setValue(1);
      return;
    }
    Animated.timing(v, { toValue: 1, duration: 420, delay, easing: Easing.out(Easing.cubic), useNativeDriver: native }).start();
  }, [reduce]);
  return (
    <Animated.View style={[style, { opacity: v, transform: [{ translateY: v.interpolate({ inputRange: [0, 1], outputRange: [14, 0] }) }] }]}>
      {children}
    </Animated.View>
  );
}

/** Slow up-and-down bob, for illustrations. */
export function Float({ children, style, distance = 5 }: { children: React.ReactNode; style?: StyleProp<ViewStyle>; distance?: number }) {
  const reduce = useReduceMotion();
  const v = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (reduce) return;
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(v, { toValue: 1, duration: 1800, easing: Easing.inOut(Easing.sin), useNativeDriver: native }),
        Animated.timing(v, { toValue: 0, duration: 1800, easing: Easing.inOut(Easing.sin), useNativeDriver: native }),
      ])
    );
    loop.start();
    return () => loop.stop();
  }, [reduce]);
  return (
    <Animated.View style={[style, { transform: [{ translateY: v.interpolate({ inputRange: [0, 1], outputRange: [0, -distance] }) }] }]}>
      {children}
    </Animated.View>
  );
}

/** A soft "live-ish" heartbeat dot: a solid core with a ring that breathes out. */
export function PulseDot({ color, size = 8 }: { color: string; size?: number }) {
  const reduce = useReduceMotion();
  const v = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (reduce) return;
    const loop = Animated.loop(Animated.timing(v, { toValue: 1, duration: 1600, easing: Easing.out(Easing.ease), useNativeDriver: native }));
    loop.start();
    return () => loop.stop();
  }, [reduce]);
  return (
    <View style={{ width: size * 2.5, height: size * 2.5, alignItems: 'center', justifyContent: 'center' }}>
      {!reduce ? (
        <Animated.View
          style={{
            position: 'absolute',
            width: size * 2.5,
            height: size * 2.5,
            borderRadius: size * 1.25,
            backgroundColor: color,
            opacity: v.interpolate({ inputRange: [0, 1], outputRange: [0.45, 0] }),
            transform: [{ scale: v.interpolate({ inputRange: [0, 1], outputRange: [0.4, 1] }) }],
          }}
        />
      ) : null}
      <View style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: color }} />
    </View>
  );
}

/** Dashed track between two stops with a bus that rides along it on a loop. */
export function RideTrack({ tint }: { tint: string }) {
  const reduce = useReduceMotion();
  const [w, setW] = useState(0);
  const v = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (reduce || !w) return;
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(v, { toValue: 1, duration: 2600, easing: Easing.inOut(Easing.cubic), useNativeDriver: native }),
        Animated.delay(500),
        Animated.timing(v, { toValue: 0, duration: 0, useNativeDriver: native }),
      ])
    );
    loop.start();
    return () => loop.stop();
  }, [reduce, w]);
  const BUS = 26;
  const x = v.interpolate({ inputRange: [0, 1], outputRange: [0, Math.max(0, w - BUS)] });
  return (
    <View style={st.track} onLayout={e => setW(e.nativeEvent.layout.width)}>
      <View style={[st.dash, { borderColor: tint }]} />
      <Animated.View style={[st.bus, { backgroundColor: tint, transform: [{ translateX: reduce ? Math.max(0, w / 2 - BUS / 2) : x }] }]}>
        <Bus size={14} color="#FFFFFF" strokeWidth={2.6} />
      </Animated.View>
    </View>
  );
}

const st = StyleSheet.create({
  track: { height: 26, justifyContent: 'center' },
  dash: { height: 0, borderTopWidth: 2, borderStyle: 'dashed', opacity: 0.5 },
  bus: { position: 'absolute', left: 0, width: 26, height: 26, borderRadius: 13, alignItems: 'center', justifyContent: 'center' },
});
