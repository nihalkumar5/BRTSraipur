import React, { useState, useMemo, useEffect, useCallback } from 'react';
import { View, Text, StyleSheet, FlatList, TextInput, ScrollView, Platform, Modal, Linking, BackHandler } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { Search, X, MapPin, Navigation, ChevronRight, Check } from 'lucide-react-native';
import {
  stops,
  getStationDepartures,
  getRoutesServingStation,
  getCurrentMinutesOfDay,
  getNearbyStations,
  StationDeparture,
} from '../../src/services/tracker';
import { Stop } from '../../src/types';
import RouteBadge, { isLadiesTrip, LadiesTag } from '../../src/components/RouteBadge';
import { Tap, Card, IconButton, Button, Chip, SectionHeader, PageHeader, ART } from '../../src/components/ui';
import { color, radius, routeColor, space, type } from '../../src/theme/tokens';
import { Rise } from '../../src/components/Motion';

const FILTERS: { id: 'all' | 'hub' | 'hospital' | 'campus'; label: string }[] = [
  { id: 'all', label: 'All' },
  { id: 'hub', label: 'Interchanges' },
  { id: 'hospital', label: 'Hospitals' },
  { id: 'campus', label: 'Campuses' },
];

export default function AllStopsScreen() {
  const router = useRouter();
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<'all' | 'hub' | 'hospital' | 'campus'>('all');
  const [isFocused, setIsFocused] = useState(false);
  const [selectedStop, setSelectedStop] = useState<Stop | null>(null);

  const handleBack = useCallback(() => {
    if (selectedStop) {
      setSelectedStop(null);
      return true;
    }
    return false;
  }, [selectedStop]);

  useEffect(() => {
    if (typeof window !== 'undefined') {
      (window as any).__handleActiveScreenBack = handleBack;
      if ((window as any).ReactNativeWebView?.postMessage) {
        try {
          (window as any).ReactNativeWebView.postMessage(
            JSON.stringify({ type: 'CAN_GO_BACK', canGoBack: !!selectedStop })
          );
        } catch (e) {}
      }
    }
  }, [handleBack, selectedStop]);

  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      return handleBack();
    });
    return () => sub.remove();
  }, [handleBack]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    if (selectedStop) {
      if (!window.history.state || !window.history.state.tatparStopModal) {
        window.history.pushState({ tatparStopModal: true }, '');
      }
    }
    const onPopState = () => {
      if (selectedStop) {
        setSelectedStop(null);
      }
    };
    window.addEventListener('popstate', onPopState);
    return () => {
      window.removeEventListener('popstate', onPopState);
      if (typeof window !== 'undefined' && (window as any).__handleActiveScreenBack === handleBack) {
        (window as any).__handleActiveScreenBack = null;
      }
    };
  }, [selectedStop, handleBack]);

  const nowMins = getCurrentMinutesOfDay();

  // Categorize stops cleanly
  const matchesFilter = (stop: Stop, selectedFilter: 'all' | 'hub' | 'hospital' | 'campus'): boolean => {
    if (selectedFilter === 'all') return true;
    const nameLower = stop.name.toLowerCase();
    const lmarkLower = stop.landmark.toLowerCase();

    if (selectedFilter === 'hub') {
      return stop.interchange || stop.id === 'NBK' || stop.id === 'CBD' || stop.id === 'RRS' || stop.id === 'TEL';
    }
    if (selectedFilter === 'hospital') {
      return nameLower.includes('hospital') || lmarkLower.includes('hospital') || stop.id === 'BMC';
    }
    if (selectedFilter === 'campus') {
      return (
        nameLower.includes('iim') ||
        nameLower.includes('iiit') ||
        nameLower.includes('iit') ||
        nameLower.includes('college') ||
        nameLower.includes('university') ||
        nameLower.includes('hnlu')
      );
    }
    return true;
  };

  const filtered = useMemo(() => {
    return stops.filter(s => {
      const matchSearch =
        !search ||
        s.name.toLowerCase().includes(search.toLowerCase()) ||
        s.shortName.toLowerCase().includes(search.toLowerCase()) ||
        s.code.toLowerCase().includes(search.toLowerCase()) ||
        s.hindiName.includes(search) ||
        s.landmark.toLowerCase().includes(search.toLowerCase());

      if (!matchSearch) return false;
      return matchesFilter(s, filter);
    });
  }, [search, filter]);

  // Departures for the selected stop modal
  const selectedStopDepartures = useMemo(() => {
    if (!selectedStop) return [];
    return getStationDepartures(selectedStop.name, nowMins);
  }, [selectedStop, nowMins]);

  // Routes for selected stop
  const selectedStopRoutes = useMemo(() => {
    if (!selectedStop) return [];
    return getRoutesServingStation(selectedStop.name);
  }, [selectedStop]);

  // Open external navigation in Google / Apple maps
  const openNavigation = (stop: Stop) => {
    const lat = stop.coordinates.latitude;
    const lng = stop.coordinates.longitude;
    const label = encodeURIComponent(`BRTS Shelter: ${stop.name}`);
    const url =
      Platform.OS === 'ios'
        ? `maps:0,0?q=${lat},${lng}`
        : `https://www.google.com/maps/search/?api=1&query=${lat},${lng}&query_place_id=${label}`;
    Linking.openURL(url).catch(() => {});
  };

  // Plan journey from here
  const planFromHere = (stopName: string) => {
    setSelectedStop(null);
    router.navigate({ pathname: '/', params: { from: stopName } });
  };

  // Plan journey to here
  const planToHere = (stopName: string) => {
    setSelectedStop(null);
    router.navigate({ pathname: '/', params: { to: stopName } });
  };

  // Format clean human ETA string
  const formatEta = (diffMins: number): string => {
    if (diffMins === 0) return 'Now';
    if (diffMins > 60) {
      const hrs = Math.floor(diffMins / 60);
      const rem = diffMins % 60;
      return rem > 0 ? `${hrs}h ${rem}m` : `${hrs}h`;
    }
    return `${diffMins} min`;
  };

  return (
    <SafeAreaView style={st.safeArea} edges={[]}>
      <PageHeader art={ART.pin} title="Stops" subtitle={`${stops.length} BRTS shelters · tap one for departures`}>
        <View style={[st.searchBox, isFocused && st.searchBoxFocused]}>
          <Search size={18} color={color.textTertiary} strokeWidth={2.2} />
          <TextInput
            style={[st.searchInput, Platform.OS === 'web' ? ({ outlineStyle: 'none' } as any) : null]}
            placeholder="Search stop, landmark or code"
            placeholderTextColor={color.textTertiary}
            value={search}
            onChangeText={setSearch}
            onFocus={() => setIsFocused(true)}
            onBlur={() => setIsFocused(false)}
            accessibilityLabel="Search stops"
          />
          {search ? (
            <Tap onPress={() => setSearch('')} hitSlop={10} accessibilityLabel="Clear search">
              <X size={18} color={color.textTertiary} />
            </Tap>
          ) : null}
        </View>
      </PageHeader>
      <View style={st.header}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={st.chipRow}>
          {FILTERS.map(f => (
            <Chip key={f.id} label={f.label} selected={filter === f.id} onPress={() => setFilter(f.id)} />
          ))}
        </ScrollView>
      </View>

      <FlatList
        data={filtered}
        keyExtractor={item => item.id}
        contentContainerStyle={st.listContent}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        ListEmptyComponent={
          <View style={st.empty}>
            <Text style={st.rowTitle}>No stops match "{search}"</Text>
            <Text style={st.meta}>Try another name, landmark or code.</Text>
          </View>
        }
        renderItem={({ item, index }) => {
          const nextBus = getStationDepartures(item.name, nowMins)[0];
          const first = index === 0;
          const last = index === filtered.length - 1;
          return (
            <Rise delay={index < 10 ? index * 45 : 0}>
            <Tap
              style={[st.row, first && st.rowFirst, last && st.rowLast, !last && st.rowDivider]}
              pressedStyle={st.rowPressed}
              onPress={() => setSelectedStop(item)}
              accessibilityLabel={`${item.name}${nextBus ? `, next bus ${nextBus.route} ${formatEta(nextBus.diffMins)}` : ''}`}
            >
              <View style={[st.codeAvatar, nextBus && { backgroundColor: routeColor(nextBus.route) + '14' }]}>
                <Text style={[st.codeAvatarText, nextBus && { color: routeColor(nextBus.route) }]}>{item.code}</Text>
              </View>
              <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
                <Text style={st.rowTitle} numberOfLines={1}>
                  {item.name}
                </Text>
                {nextBus ? (
                  <View style={st.nextRow}>
                    <View style={[st.dot, { backgroundColor: routeColor(nextBus.route) }]} />
                    <Text style={st.meta} numberOfLines={1}>
                      {nextBus.route} → {nextBus.destination}
                    </Text>
                    {isLadiesTrip(nextBus.tripId) ? <LadiesTag /> : null}
                  </View>
                ) : (
                  <Text style={st.meta}>No more buses today</Text>
                )}
              </View>
              {nextBus ? (
                <View style={st.etaCol}>
                  <Text style={st.eta}>{nextBus.isNextDay ? 'Tmrw' : formatEta(nextBus.diffMins)}</Text>
                  <Text style={st.etaTime}>{nextBus.departureTime}</Text>
                </View>
              ) : null}
            </Tap>
            </Rise>
          );
        }}
      />

      <Modal visible={!!selectedStop} animationType="slide" transparent onRequestClose={() => setSelectedStop(null)}>
        <View style={st.overlay}>
          <Tap style={StyleSheet.absoluteFill} pressedStyle={null} onPress={() => setSelectedStop(null)} accessibilityLabel="Close" />
          {selectedStop ? (
            <View style={st.sheet}>
              <View style={st.handle} />
              <View style={st.sheetHeader}>
                <View style={{ flex: 1, minWidth: 0 }}>
                  <Text style={st.sheetTitle}>{selectedStop.name}</Text>
                  <Text style={st.meta}>
                    {selectedStop.hindiName} · {selectedStop.code}
                  </Text>
                  <Text style={st.meta}>{selectedStop.landmark}</Text>
                </View>
                <IconButton icon={<X size={20} color={color.textSecondary} />} onPress={() => setSelectedStop(null)} label="Close" />
              </View>

              <View style={st.actions}>
                <Button label="Board here" onPress={() => planFromHere(selectedStop.name)} style={{ flex: 1 }} />
                <Button variant="secondary" label="Go here" onPress={() => planToHere(selectedStop.name)} style={{ flex: 1 }} />
                <IconButton
                  icon={<Navigation size={20} color={color.text} strokeWidth={2.2} />}
                  onPress={() => openNavigation(selectedStop)}
                  label="Directions in maps"
                  style={st.mapsBtn}
                />
              </View>

              <ScrollView contentContainerStyle={st.sheetBody} showsVerticalScrollIndicator={false}>
                <SectionHeader title="Departures" />
                <Card>
                  {selectedStopDepartures.length > 0 ? (
                    selectedStopDepartures.map((dep, idx) => (
                      <View
                        key={`${dep.tripId}_${idx}`}
                        style={[st.depRow, idx < selectedStopDepartures.length - 1 && st.rowDivider]}
                      >
                        <RouteBadge route={dep.route} size="sm" tripId={dep.tripId} />
                        <View style={{ flex: 1, minWidth: 0 }}>
                          <Text style={st.rowTitle} numberOfLines={1}>
                            to {dep.destination}
                          </Text>
                          <Text style={st.meta}>{dep.departureTime}</Text>
                        </View>
                        <Text style={st.eta}>{dep.isNextDay ? 'Tomorrow' : formatEta(dep.diffMins)}</Text>
                      </View>
                    ))
                  ) : (
                    <View style={st.empty}>
                      <Text style={st.rowTitle}>No more buses today</Text>
                      <Text style={st.meta}>Morning services start again tomorrow.</Text>
                    </View>
                  )}
                </Card>
                <Text style={[st.meta, { marginTop: space.sm }]}>Times are from the official timetable.</Text>

                {selectedStopRoutes.length > 0 ? (
                  <>
                    <SectionHeader title="Routes stopping here" />
                    <View style={st.wrap}>
                      {selectedStopRoutes.map(r => (
                        <RouteBadge key={r} route={r} />
                      ))}
                    </View>
                  </>
                ) : null}

                {selectedStop.facilities?.length ? (
                  <>
                    <SectionHeader title="At this shelter" />
                    <View style={st.wrap}>
                      {selectedStop.facilities.map(fac => (
                        <View key={fac} style={st.facility}>
                          <Check size={14} color={color.success} strokeWidth={2.6} />
                          <Text style={st.facilityText}>{fac}</Text>
                        </View>
                      ))}
                    </View>
                  </>
                ) : null}

                {(() => {
                  const nearby = getNearbyStations(selectedStop.name, 3.0).slice(0, 5);
                  if (!nearby.length) return null;
                  return (
                    <>
                      <SectionHeader title="Nearby stops" />
                      <Card>
                        {nearby.map((ns, idx) => (
                          <Tap
                            key={ns.stop.id}
                            style={[st.depRow, idx < nearby.length - 1 && st.rowDivider]}
                            onPress={() => setSelectedStop(ns.stop)}
                            accessibilityLabel={`Open ${ns.stop.name}`}
                          >
                            <MapPin size={18} color={color.textSecondary} strokeWidth={2.2} />
                            <Text style={[st.rowTitle, { flex: 1 }]} numberOfLines={1}>
                              {ns.stop.shortName}
                            </Text>
                            <Text style={st.meta}>
                              {ns.routeTimeMins ? `${ns.routeTimeMins} min by bus` : `${ns.walkingMins} min walk`}
                            </Text>
                            <ChevronRight size={18} color={color.borderStrong} />
                          </Tap>
                        ))}
                      </Card>
                    </>
                  );
                })()}
              </ScrollView>
            </View>
          ) : null}
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const st = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: color.bg },
  header: { paddingHorizontal: space.lg, paddingTop: space.md, paddingBottom: space.sm },
  searchBox: {
    marginTop: space.lg,
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm,
    minHeight: 48,
    borderRadius: radius.sm + 2,
    backgroundColor: color.surface,
    paddingHorizontal: space.md,
    borderWidth: 1,
    borderColor: 'transparent',
  },
  searchBoxFocused: { borderColor: color.primary, borderWidth: 2, paddingHorizontal: space.md - 1 },
  searchInput: { flex: 1, ...type.body, color: color.text, paddingVertical: space.sm },
  chipRow: { gap: space.sm },
  listContent: { paddingHorizontal: space.lg, paddingBottom: space.xxxl },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    paddingHorizontal: space.lg,
    paddingVertical: space.md,
    backgroundColor: color.surface,
    borderLeftWidth: StyleSheet.hairlineWidth,
    borderRightWidth: StyleSheet.hairlineWidth,
    borderColor: color.border,
  },
  rowFirst: { borderTopLeftRadius: radius.md, borderTopRightRadius: radius.md, borderTopWidth: StyleSheet.hairlineWidth },
  rowLast: { borderBottomLeftRadius: radius.md, borderBottomRightRadius: radius.md, borderBottomWidth: StyleSheet.hairlineWidth },
  rowDivider: { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: color.border },
  rowPressed: { backgroundColor: color.surfaceMuted },
  codeAvatar: {
    width: 44,
    height: 44,
    borderRadius: radius.sm,
    backgroundColor: color.surfaceMuted,
    alignItems: 'center',
    justifyContent: 'center',
  },
  codeAvatarText: { ...type.captionStrong, color: color.textSecondary },
  rowTitle: { ...type.bodyMedium, color: color.text },
  meta: { ...type.caption, color: color.textSecondary },
  nextRow: { flexDirection: 'row', alignItems: 'center', gap: 6, flexShrink: 1 },
  dot: { width: 8, height: 8, borderRadius: 4 },
  etaCol: { alignItems: 'flex-end' },
  eta: { ...type.bodyStrong, color: color.text },
  etaTime: { ...type.caption, color: color.textTertiary },
  empty: { padding: space.xxl, alignItems: 'center', gap: space.xs },
  overlay: { flex: 1, backgroundColor: color.scrim, justifyContent: 'flex-end' },
  sheet: {
    backgroundColor: color.bg,
    borderTopLeftRadius: radius.lg,
    borderTopRightRadius: radius.lg,
    maxHeight: '90%',
    width: '100%',
    maxWidth: 480,
    alignSelf: 'center',
  },
  handle: { width: 36, height: 4, borderRadius: 2, backgroundColor: color.borderStrong, alignSelf: 'center', marginTop: space.sm },
  sheetHeader: { flexDirection: 'row', gap: space.md, paddingHorizontal: space.lg, paddingTop: space.md },
  sheetTitle: { ...type.heading, color: color.text },
  actions: { flexDirection: 'row', gap: space.sm, paddingHorizontal: space.lg, paddingTop: space.lg },
  mapsBtn: { width: 48, height: 48, borderRadius: radius.sm + 2 },
  sheetBody: { paddingHorizontal: space.lg, paddingBottom: space.xxxl },
  depRow: { flexDirection: 'row', alignItems: 'center', gap: space.md, minHeight: 56, paddingHorizontal: space.lg, paddingVertical: space.sm },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  facility: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.xs,
    paddingHorizontal: space.md,
    minHeight: 32,
    borderRadius: radius.pill,
    backgroundColor: color.surface,
    borderWidth: 1,
    borderColor: color.border,
  },
  facilityText: { ...type.caption, color: color.text },
});
