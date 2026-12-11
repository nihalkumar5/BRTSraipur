import React, { useEffect } from 'react';
import { View, Text, StyleSheet, Platform, Pressable, UIManager, BackHandler } from 'react-native';
import { Tabs } from 'expo-router';
import { Home, MapPin, Calendar, IndianRupee } from 'lucide-react-native';
import type { BottomTabBarProps } from '@react-navigation/bottom-tabs';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { color, radius, type } from '../../src/theme/tokens';

const TAB_ICONS: Record<string, typeof Home> = {
  index: Home,
  stops: MapPin,
  timetable: Calendar,
  fares: IndianRupee,
};

if (Platform.OS === 'android' && UIManager.setLayoutAnimationEnabledExperimental) {
  UIManager.setLayoutAnimationEnabledExperimental(true);
}

function CustomTabBar({ state, descriptors, navigation }: BottomTabBarProps) {
  const insets = useSafeAreaInsets();

  useEffect(() => {
    if (typeof window === 'undefined') return;

    (window as any).__handleAppBack = () => {
      if (typeof (window as any).__handleActiveScreenBack === 'function') {
        const handled = (window as any).__handleActiveScreenBack();
        if (handled) return true;
      }
      if (state.index !== 0) {
        navigation.navigate('index');
        return true;
      }
      return false;
    };

    if ((window as any).ReactNativeWebView?.postMessage) {
      try {
        if (state.index !== 0) {
          (window as any).ReactNativeWebView.postMessage(
            JSON.stringify({ type: 'CAN_GO_BACK', canGoBack: true })
          );
        }
      } catch (e) {}
    }
  }, [state.index, navigation]);

  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (typeof window !== 'undefined' && typeof (window as any).__handleActiveScreenBack === 'function') {
        const handled = (window as any).__handleActiveScreenBack();
        if (handled) return true;
      }
      if (state.index !== 0) {
        navigation.navigate('index');
        return true;
      }
      return false;
    });
    return () => sub.remove();
  }, [state.index, navigation]);

  return (
    <View style={[styles.tabBar, { paddingBottom: Math.max(insets.bottom, 8) }]} accessibilityRole="tablist">
      {state.routes.map((route, index) => {
        const isFocused = state.index === index;
        const { options } = descriptors[route.key];
        const label = (options.title as string) || route.name;
        const Icon = TAB_ICONS[route.name] || Home;
        const tint = isFocused ? color.primary : color.textTertiary;

        const onPress = () => {
          const event = navigation.emit({ type: 'tabPress', target: route.key, canPreventDefault: true });
          if (!isFocused && !event.defaultPrevented) navigation.navigate(route.name);
        };

        return (
          <Pressable
            key={route.key}
            onPress={onPress}
            style={styles.tab}
            accessibilityRole="tab"
            accessibilityState={{ selected: isFocused }}
            accessibilityLabel={label}
          >
            <View style={[styles.iconPill, isFocused && styles.iconPillActive]}>
              <Icon size={22} color={tint} strokeWidth={isFocused ? 2.4 : 2} />
            </View>
            <Text style={[styles.label, { color: tint }, isFocused && styles.labelActive]} numberOfLines={1}>
              {label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

export default function TabLayout() {
  return (
    <Tabs
      tabBar={(props) => <CustomTabBar {...props} />}
      screenOptions={{
        headerShown: false,
        sceneStyle: { backgroundColor: color.bg },
      }}
    >
      <Tabs.Screen name="index" options={{ title: 'Home' }} />
      <Tabs.Screen name="stops" options={{ title: 'Stops' }} />
      <Tabs.Screen name="timetable" options={{ title: 'Schedule' }} />
      <Tabs.Screen name="fares" options={{ title: 'Fares' }} />
    </Tabs>
  );
}

const styles = StyleSheet.create({
  tabBar: {
    flexDirection: 'row',
    backgroundColor: color.surface,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: color.borderStrong,
    paddingTop: 6,
  },
  tab: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 56,
    gap: 2,
    ...(Platform.OS === 'web' ? ({ cursor: 'pointer' } as any) : {}),
  },
  iconPill: {
    width: 56,
    height: 30,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconPillActive: { backgroundColor: color.primarySoft },
  label: { ...type.caption, fontSize: 12, lineHeight: 16 },
  labelActive: { ...type.captionStrong, fontSize: 12, lineHeight: 16 },
});
