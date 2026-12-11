import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { color, radius, routeColor, type } from '../theme/tokens';
import { schedules } from '../services/tracker';

const LADIES = new Set(schedules.filter(t => t.ladiesOnly).map(t => t.id));
export const isLadiesTrip = (tripId?: string | null) => !!tripId && LADIES.has(tripId);
export const LADIES_COLOR = '#C11574';

// "BRT 201" / "Feeder 401A" / "201" → solid pill in the route's family colour.
// Pass tripId and a pink "Ladies" tag is added when that trip is a ladies-only bus.
export default function RouteBadge({ route, size = 'md', tripId }: { route?: string | null; size?: 'sm' | 'md'; tripId?: string | null }) {
  const label = (route || '').trim() || 'BRT';
  const badge = (
    <View style={[styles.badge, size === 'sm' && styles.badgeSm, { backgroundColor: routeColor(label) }]}>
      <Text style={styles.text} numberOfLines={1}>
        {label}
      </Text>
    </View>
  );
  if (!isLadiesTrip(tripId)) return badge;
  return (
    <View style={styles.row} accessibilityLabel={`${label}, ladies only bus`}>
      {badge}
      <LadiesTag />
    </View>
  );
}

export function LadiesTag() {
  return (
    <View style={styles.ladies}>
      <Text style={styles.ladiesText}>Ladies</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  badge: {
    minWidth: 64,
    alignItems: 'center',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: radius.sm - 4,
  },
  badgeSm: { minWidth: 60, paddingHorizontal: 8, paddingVertical: 2 },
  text: { ...type.captionStrong, color: color.textOnPrimary },
  ladies: { backgroundColor: '#FDF2FA', borderColor: '#FCCEEE', borderWidth: 1, borderRadius: radius.sm - 4, paddingHorizontal: 6, paddingVertical: 1 },
  ladiesText: { ...type.captionStrong, color: LADIES_COLOR },
});
