import React, { useState, useMemo, useRef, useEffect, useCallback } from 'react';
import { View, Text, StyleSheet, FlatList, ScrollView, Animated, Easing, Platform, BackHandler } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Bus, ArrowLeftRight, Clock, ChevronDown, ChevronUp } from 'lucide-react-native';
import { schedules, getCurrentMinutesOfDay } from '../../src/services/tracker';
import { Trip } from '../../src/types';
import RouteBadge, { LADIES_COLOR } from '../../src/components/RouteBadge';
import { Tap, IconButton, Chip, EmptyState, Card, PageHeader, Gradient, ART } from '../../src/components/ui';
import { color, radius, routeColor, shadow, space, type } from '../../src/theme/tokens';
import { PulseDot, Rise } from '../../src/components/Motion';

export default function TimetableScreen() {
  const [dayType, setDayType] = useState<'weekday' | 'weekend'>('weekday');
  const [direction, setDirection] = useState<'up' | 'down'>('up');
  const [selectedRoute, setSelectedRoute] = useState<string>('all');
  const [expandedTripId, setExpandedTripId] = useState<string | null>(null);
  const [showEarlier, setShowEarlier] = useState(false);

  const handleBack = useCallback(() => {
    if (expandedTripId) {
      setExpandedTripId(null);
      return true;
    }
    return false;
  }, [expandedTripId]);

  useEffect(() => {
    if (typeof window !== 'undefined') {
      (window as any).__handleActiveScreenBack = handleBack;
      if ((window as any).ReactNativeWebView?.postMessage) {
        try {
          (window as any).ReactNativeWebView.postMessage(
            JSON.stringify({ type: 'CAN_GO_BACK', canGoBack: !!expandedTripId })
          );
        } catch (e) {}
      }
    }
  }, [handleBack, expandedTripId]);

  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      return handleBack();
    });
    return () => sub.remove();
  }, [handleBack]);

  useEffect(() => {
    return () => {
      if (typeof window !== 'undefined' && (window as any).__handleActiveScreenBack === handleBack) {
        (window as any).__handleActiveScreenBack = null;
      }
    };
  }, [handleBack]);

  const swapSpinAnim = useRef(new Animated.Value(0)).current;

  const spinInterpolate = swapSpinAnim.interpolate({
    inputRange: [0, 1],
    outputRange: ['0deg', '180deg'],
  });

  const toggleDirection = () => {
    Animated.sequence([
      Animated.timing(swapSpinAnim, {
        toValue: 1,
        duration: 260,
        easing: Easing.out(Easing.ease),
        useNativeDriver: Platform.OS !== 'web',
      }),
      Animated.timing(swapSpinAnim, {
        toValue: 0,
        duration: 0,
        useNativeDriver: Platform.OS !== 'web',
      }),
    ]).start();
    setDirection(prev => (prev === 'up' ? 'down' : 'up'));
  };

  // Extract all available routes in the selected day & direction
  const availableRoutes = useMemo(() => {
    const list = schedules
      .filter(s => s.serviceDay === dayType && s.direction === direction)
      .map(s => s.route);
    return ['all', ...Array.from(new Set(list))];
  }, [dayType, direction]);

  // Filtered trips sorted by departure minutes
  const filteredTrips = useMemo(() => {
    const trips = schedules.filter(s => {
      if (s.serviceDay !== dayType) return false;
      if (s.direction !== direction) return false;
      if (selectedRoute !== 'all' && s.route !== selectedRoute) return false;
      return true;
    });
    return trips.sort((a, b) => a.departureMins - b.departureMins);
  }, [dayType, direction, selectedRoute]);

  // Compute Next Departure based on current real time
  const nowMins = getCurrentMinutesOfDay();
  const isActualWeekend = new Date().getDay() === 0 || new Date().getDay() === 6;
  const isViewingCurrentDay =
    (isActualWeekend && dayType === 'weekend') || (!isActualWeekend && dayType === 'weekday');

  // Upcoming buses first; buses that already left today go in a collapsed "Earlier today" group.
  const { nextTrip, upcomingDiff, laterTrips, earlierTrips } = useMemo(() => {
    if (!isViewingCurrentDay) {
      return { nextTrip: null, upcomingDiff: null, laterTrips: filteredTrips, earlierTrips: [] as Trip[] };
    }
    const upcoming = filteredTrips.filter(t => t.departureMins >= nowMins);
    const earlier = filteredTrips.filter(t => t.departureMins < nowMins);
    const next = upcoming[0] || null;
    return {
      nextTrip: next,
      upcomingDiff: next ? next.departureMins - nowMins : null,
      laterTrips: upcoming.slice(1),
      earlierTrips: earlier,
    };
  }, [filteredTrips, isViewingCurrentDay, nowMins]);

  const toggleExpand = (id: string) => {
    setExpandedTripId(prev => (prev === id ? null : id));
  };

  const originStation = direction === 'up' ? 'HNLU' : 'Railway Station';
  const destStation = direction === 'up' ? 'Railway Station' : 'HNLU / Loop';
  const durationOf = (t: Trip) => (t.arrivalMins >= t.departureMins ? t.arrivalMins - t.departureMins : t.arrivalMins + 1440 - t.departureMins);
  const countdown = (diff: number) => (diff === 0 ? 'Now' : diff < 60 ? `${diff} min` : `${Math.floor(diff / 60)}h ${diff % 60}m`);

  type Row = { kind: 'trip'; trip: Trip; past?: boolean } | { kind: 'header'; title: string } | { kind: 'toggle' };
  const rows: Row[] = useMemo(() => {
    const out: Row[] = [];
    if (laterTrips.length) {
      out.push({ kind: 'header', title: nextTrip ? `Later today · ${laterTrips.length}` : `All departures · ${laterTrips.length}` });
      laterTrips.forEach(trip => out.push({ kind: 'trip', trip }));
    }
    if (earlierTrips.length) {
      out.push({ kind: 'toggle' });
      if (showEarlier) earlierTrips.forEach(trip => out.push({ kind: 'trip', trip, past: true }));
    }
    return out;
  }, [laterTrips, earlierTrips, showEarlier, nextTrip]);

  const renderStops = (item: Trip) => {
    const rc = routeColor(item.route);
    return (
      <View style={st.timeline}>
        {item.stops.map((stp, i) => {
          const first = i === 0;
          const last = i === item.stops.length - 1;
          return (
            <View key={`${stp.stop}_${i}`} style={st.tlRow}>
              <View style={st.tlRail}>
                {!first ? <View style={[st.tlLineTop, { backgroundColor: rc }]} /> : null}
                {!last ? <View style={[st.tlLineBottom, { backgroundColor: rc }]} /> : null}
                <View style={[st.tlDot, { borderColor: rc }, (first || last) && { backgroundColor: rc }]} />
              </View>
              <Text style={[st.tlName, (first || last) && st.tlNameStrong]} numberOfLines={1}>
                {stp.stop}
              </Text>
              <Text style={st.meta}>{stp.time}</Text>
            </View>
          );
        })}
      </View>
    );
  };

  const isEdge = (idx: number, dir: -1 | 1) => {
    const n = rows[idx + dir];
    return !n || n.kind !== 'trip';
  };

  return (
    <SafeAreaView style={st.safeArea} edges={[]}>
      <PageHeader art={ART.calendar} title="Schedule" subtitle="Official timetable for every BRTS route" style={{ paddingBottom: space.xxxl + space.lg }}>
        <View style={st.segment} accessibilityRole="tablist">
          {(['weekday', 'weekend'] as const).map(d => {
            const active = dayType === d;
            return (
              <Tap
                key={d}
                style={[st.segmentBtn, active && st.segmentBtnActive]}
                onPress={() => setDayType(d)}
                accessibilityRole="tab"
                accessibilityState={{ selected: active }}
                accessibilityLabel={d === 'weekday' ? 'Weekdays' : 'Weekends'}
              >
                <Text style={[st.segmentText, active && st.segmentTextActive]}>{d === 'weekday' ? 'Mon – Fri' : 'Sat – Sun'}</Text>
              </Tap>
            );
          })}
        </View>
      </PageHeader>
      <View style={st.header}>
        <Card style={st.dirCard}>
          <View style={{ flex: 1, minWidth: 0 }}>
            <Text style={st.meta}>Direction</Text>
            <Text style={st.dirText} numberOfLines={1}>
              {originStation} <Text style={{ color: color.textTertiary }}>→</Text> {destStation}
            </Text>
          </View>
          <IconButton
            onPress={toggleDirection}
            label="Reverse direction"
            style={st.swapBtn}
            icon={
              <Animated.View style={{ transform: [{ rotate: spinInterpolate }] }}>
                <ArrowLeftRight size={18} color={color.text} strokeWidth={2.2} />
              </Animated.View>
            }
          />
        </Card>

        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={st.chipRow}>
          {availableRoutes.map(r => (
            <Chip key={r} label={r === 'all' ? 'All routes' : r} selected={selectedRoute === r} onPress={() => setSelectedRoute(r)} />
          ))}
        </ScrollView>
      </View>

      <FlatList
        data={rows}
        keyExtractor={(row, i) => (row.kind === 'trip' ? row.trip.id : `${row.kind}_${i}`)}
        contentContainerStyle={st.listContent}
        showsVerticalScrollIndicator={false}
        ListHeaderComponent={
          nextTrip ? (
            <Rise key={nextTrip.id}>
            <Tap
              style={st.hero}
              pressedStyle={st.heroPressed}
              onPress={() => toggleExpand(nextTrip.id)}
              accessibilityLabel={`Next bus ${nextTrip.route} at ${nextTrip.departureTime}. ${expandedTripId === nextTrip.id ? 'Hide' : 'Show'} stops`}
            >
              <View style={[st.band, { backgroundColor: routeColor(nextTrip.route) }]}>
                <Gradient from="#FFFFFF" to="#000000" fromOpacity={0.12} toOpacity={0.22} />
                <View style={st.bandRing} />
                <View style={st.heroTop}>
                  <View style={st.bandPill}>
                    <Bus size={14} color={routeColor(nextTrip.route)} strokeWidth={2.6} />
                    <Text style={[st.bandPillText, { color: routeColor(nextTrip.route) }]}>{nextTrip.route}</Text>
                    {nextTrip.ladiesOnly ? <Text style={[st.bandPillText, { color: LADIES_COLOR }]}> · Ladies</Text> : null}
                  </View>
                  <View style={[st.pill, { backgroundColor: 'rgba(255,255,255,0.18)' }]}>
                    <Clock size={12} color="#FFFFFF" strokeWidth={2.4} />
                    <Text style={st.bandMeta}>Scheduled</Text>
                  </View>
                </View>
                <View style={[st.inline, { marginTop: space.lg, gap: 2 }]}>
                  <PulseDot color="#FFFFFF" size={6} />
                  <Text style={st.bandMeta}>Next bus leaves in</Text>
                </View>
                <Text style={st.bandCount}>{countdown(upcomingDiff ?? 0)}</Text>
              </View>
              <View style={[st.tripRow, { marginTop: 0 }]}>
                <View style={{ flex: 1, minWidth: 0 }}>
                  <Text style={st.time}>{nextTrip.departureTime}</Text>
                  <Text style={st.meta} numberOfLines={1}>
                    {nextTrip.origin}
                  </Text>
                </View>
                <View style={st.mid}>
                  <View style={[st.midLine, { backgroundColor: routeColor(nextTrip.route) }]} />
                  <Text style={st.meta}>{durationOf(nextTrip)} min</Text>
                </View>
                <View style={{ flex: 1, minWidth: 0, alignItems: 'flex-end' }}>
                  <Text style={st.time}>{nextTrip.arrivalTime}</Text>
                  <Text style={[st.meta, { textAlign: 'right' }]} numberOfLines={1}>
                    {nextTrip.destination}
                  </Text>
                </View>
              </View>
              <View style={st.heroFooter}>
                <Text style={st.meta}>{nextTrip.stops.length} stops</Text>
                <View style={st.inline}>
                  <Text style={st.link}>{expandedTripId === nextTrip.id ? 'Hide stops' : 'Show stops'}</Text>
                  {expandedTripId === nextTrip.id ? (
                    <ChevronUp size={16} color={color.primary} />
                  ) : (
                    <ChevronDown size={16} color={color.primary} />
                  )}
                </View>
              </View>
              {expandedTripId === nextTrip.id ? renderStops(nextTrip) : null}
            </Tap>
            </Rise>
          ) : isViewingCurrentDay && filteredTrips.length > 0 ? (
            <View style={st.endNote}>
              <Text style={st.rowTitle}>No more buses today</Text>
              <Text style={st.meta}>The first bus tomorrow is at {filteredTrips[0].departureTime}.</Text>
            </View>
          ) : null
        }
        renderItem={({ item: row, index }) => {
          if (row.kind === 'header') return <Text style={st.section}>{row.title}</Text>;
          if (row.kind === 'toggle')
            return (
              <Tap
                style={st.toggle}
                onPress={() => setShowEarlier(v => !v)}
                accessibilityLabel={showEarlier ? 'Hide earlier buses' : 'Show earlier buses'}
              >
                <Text style={[st.section, { marginTop: 0, marginBottom: 0 }]}>Earlier today · {earlierTrips.length}</Text>
                <View style={st.inline}>
                  <Text style={st.link}>{showEarlier ? 'Hide' : 'Show'}</Text>
                  {showEarlier ? <ChevronUp size={16} color={color.primary} /> : <ChevronDown size={16} color={color.primary} />}
                </View>
              </Tap>
            );

          const t = row.trip;
          const open = expandedTripId === t.id;
          const first = isEdge(index, -1);
          const last = isEdge(index, 1);
          return (
            <Rise delay={index < 10 ? 120 + index * 40 : 0}>
            <Tap
              style={[st.row, first && st.rowFirst, last && st.rowLast, !last && st.rowDivider]}
              pressedStyle={st.rowPressed}
              onPress={() => toggleExpand(t.id)}
              accessibilityLabel={`${t.route} ${t.departureTime} from ${t.origin}, arrives ${t.arrivalTime}. ${open ? 'Hide' : 'Show'} stops`}
            >
              <View style={st.tripRow}>
                <View style={{ flex: 1, minWidth: 0 }}>
                  <Text style={[st.time, row.past && st.past]}>{t.departureTime}</Text>
                  <Text style={st.meta} numberOfLines={1}>
                    {t.origin}
                  </Text>
                </View>
                <View style={{ flex: 1, minWidth: 0, alignItems: 'flex-end' }}>
                  <Text style={[st.time, row.past && st.past]}>{t.arrivalTime}</Text>
                  <Text style={[st.meta, { textAlign: 'right' }]} numberOfLines={1}>
                    {t.destination}
                  </Text>
                </View>
              </View>
              <View style={st.rowMeta}>
                <RouteBadge route={t.route} size="sm" tripId={t.id} />
                <Text style={[st.meta, { flex: 1 }]}>
                  {t.stops.length} stops · {durationOf(t)} min
                </Text>
                {open ? <ChevronUp size={18} color={color.textTertiary} /> : <ChevronDown size={18} color={color.textTertiary} />}
              </View>
              {open ? renderStops(t) : null}
            </Tap>
            </Rise>
          );
        }}
        ListEmptyComponent={
          nextTrip ? null : (
            <EmptyState
              icon={<Bus size={24} color={color.textSecondary} />}
              title="No buses on this route"
              body="Try the other day type or another route."
            />
          )
        }
      />
    </SafeAreaView>
  );
}

const st = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: color.bg },
  header: { paddingHorizontal: space.lg, marginTop: -(space.xxxl + space.sm), paddingBottom: space.sm, gap: space.md },
  segment: { flexDirection: 'row', backgroundColor: 'rgba(255,255,255,0.16)', borderRadius: radius.sm + 2, padding: 4, marginTop: space.lg },
  segmentBtn: { flex: 1, minHeight: 40, alignItems: 'center', justifyContent: 'center', borderRadius: radius.sm - 2 },
  segmentBtnActive: { backgroundColor: color.surface, ...shadow },
  segmentText: { ...type.caption, color: 'rgba(255,255,255,0.9)' },
  segmentTextActive: { ...type.captionStrong, color: color.primaryDeep },
  dirCard: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingLeft: space.lg, paddingRight: space.sm, paddingVertical: space.sm },
  dirText: { ...type.bodyStrong, color: color.text },
  swapBtn: { backgroundColor: color.surfaceMuted, borderWidth: 0 },
  chipRow: { gap: space.sm },
  listContent: { paddingHorizontal: space.lg, paddingBottom: space.xxxl, paddingTop: space.sm },
  hero: {
    backgroundColor: color.surface,
    borderRadius: radius.lg,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: color.border,
    padding: space.xl,
    overflow: 'hidden',
    ...shadow,
  },
  band: { margin: -space.xl, marginBottom: space.lg, padding: space.xl, overflow: 'hidden' },
  bandRing: {
    position: 'absolute',
    right: -60,
    top: -70,
    width: 220,
    height: 220,
    borderRadius: 110,
    borderWidth: 28,
    borderColor: 'rgba(255,255,255,0.1)',
  },
  bandGlyph: { position: 'absolute', right: 8, bottom: -16 },
  bandPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: color.surface,
    borderRadius: radius.pill,
    paddingHorizontal: space.sm,
    paddingVertical: 4,
  },
  bandPillText: { ...type.captionStrong },
  bandMeta: { ...type.caption, color: 'rgba(255,255,255,0.9)' },
  bandCount: { ...type.display, color: '#FFFFFF' },
  heroPressed: { backgroundColor: color.surfaceMuted },
  heroTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: space.sm,
    paddingVertical: 4,
    borderRadius: radius.pill,
    backgroundColor: color.surfaceMuted,
  },
  heroCount: { ...type.display, color: color.text },
  heroFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: space.lg,
    paddingTop: space.md,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: color.border,
  },
  inline: { flexDirection: 'row', alignItems: 'center', gap: 2 },
  link: { ...type.bodyMedium, color: color.primary },
  tripRow: { flexDirection: 'row', alignItems: 'center', gap: space.md, marginTop: space.md },
  mid: { width: 72, alignItems: 'center', gap: 4 },
  midLine: { height: 3, borderRadius: 2, alignSelf: 'stretch' },
  time: { ...type.bodyStrong, color: color.text },
  past: { color: color.textTertiary },
  meta: { ...type.caption, color: color.textSecondary },
  rowTitle: { ...type.bodyMedium, color: color.text },
  section: { ...type.bodyStrong, color: color.text, marginTop: space.xxl, marginBottom: space.sm },
  toggle: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: 44, marginTop: space.xl, marginBottom: space.sm },
  endNote: { backgroundColor: color.surface, borderRadius: radius.md, padding: space.lg, gap: space.xs },
  row: {
    backgroundColor: color.surface,
    paddingHorizontal: space.lg,
    paddingBottom: space.md,
    borderLeftWidth: StyleSheet.hairlineWidth,
    borderRightWidth: StyleSheet.hairlineWidth,
    borderColor: color.border,
  },
  rowFirst: { borderTopLeftRadius: radius.md, borderTopRightRadius: radius.md, borderTopWidth: StyleSheet.hairlineWidth },
  rowLast: { borderBottomLeftRadius: radius.md, borderBottomRightRadius: radius.md, borderBottomWidth: StyleSheet.hairlineWidth },
  rowDivider: { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: color.border },
  rowPressed: { backgroundColor: color.surfaceMuted },
  rowMeta: { flexDirection: 'row', alignItems: 'center', gap: space.sm, marginTop: space.sm },
  timeline: { marginTop: space.md, paddingTop: space.sm, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: color.border },
  tlRow: { flexDirection: 'row', alignItems: 'center', minHeight: 40, gap: space.md },
  tlRail: { width: 14, alignSelf: 'stretch', alignItems: 'center', justifyContent: 'center' },
  tlLineTop: { position: 'absolute', top: 0, bottom: '50%', width: 3 },
  tlLineBottom: { position: 'absolute', top: '50%', bottom: 0, width: 3 },
  tlDot: { width: 12, height: 12, borderRadius: 6, borderWidth: 3, backgroundColor: color.surface },
  tlName: { ...type.body, color: color.text, flex: 1 },
  tlNameStrong: { ...type.bodyMedium },
});
