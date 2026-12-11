import React, { useState, useMemo, useRef, useEffect, useCallback } from 'react';
import { View, Text, StyleSheet, ScrollView, Modal, FlatList, TextInput, Platform, Animated, Easing, BackHandler, Linking } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { ArrowUpDown, ArrowLeft, Search, X, Check, MapPin, QrCode, CreditCard, Banknote, Phone, ChevronDown, ChevronUp } from 'lucide-react-native';
import { stops, getFare } from '../../src/services/tracker';
import StopPickerList from '../../src/components/StopPickerList';
import { Stop } from '../../src/types';
import { Tap, Card, IconButton, Button, SectionHeader, PageHeader, Gradient, ART } from '../../src/components/ui';
import { color, radius, space, type } from '../../src/theme/tokens';
import { Rise } from '../../src/components/Motion';

export default function FaresScreen() {
  const insets = useSafeAreaInsets();
  const [fromStop, setFromStop] = useState<string>('Raipur Railway Station');
  const [toStop, setToStop] = useState<string>('HNLU');
  const [showFullPolicy, setShowFullPolicy] = useState(false);

  // Modal station picker
  const [modalVisible, setModalVisible] = useState(false);
  const [activePicker, setActivePicker] = useState<'from' | 'to'>('from');
  const [searchQuery, setSearchQuery] = useState('');
  const [isSearchFocused, setIsSearchFocused] = useState(false);

  // Animations
  const swapSpinAnim = useRef(new Animated.Value(0)).current;
  const fareScaleAnim = useRef(new Animated.Value(1)).current;

  const fare = getFare(fromStop, toStop);

  const triggerFareBounce = () => {
    fareScaleAnim.setValue(0.94);
    Animated.spring(fareScaleAnim, {
      toValue: 1,
      friction: 5,
      tension: 100,
      useNativeDriver: Platform.OS !== 'web',
    }).start();
  };

  const spinInterpolate = swapSpinAnim.interpolate({
    inputRange: [0, 1],
    outputRange: ['0deg', '180deg'],
  });

  const drawerSlideAnim = useRef(new Animated.Value(420)).current;

  const swap = () => {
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

    const temp = fromStop;
    setFromStop(toStop);
    setToStop(temp);
    triggerFareBounce();
  };

  const openPicker = (type: 'from' | 'to') => {
    setActivePicker(type);
    setSearchQuery('');
    setModalVisible(true);
    drawerSlideAnim.setValue(800);
    Animated.timing(drawerSlideAnim, {
      toValue: 0,
      duration: 250,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: Platform.OS !== 'web',
    }).start();
  };

  const closePicker = () => {
    Animated.timing(drawerSlideAnim, {
      toValue: 800,
      duration: 200,
      easing: Easing.in(Easing.cubic),
      useNativeDriver: Platform.OS !== 'web',
    }).start(() => {
      setModalVisible(false);
    });
  };

  const handleBack = useCallback(() => {
    if (modalVisible) {
      closePicker();
      return true;
    }
    return false;
  }, [modalVisible]);

  useEffect(() => {
    if (typeof window !== 'undefined') {
      (window as any).__handleActiveScreenBack = handleBack;
      if ((window as any).ReactNativeWebView?.postMessage) {
        try {
          (window as any).ReactNativeWebView.postMessage(
            JSON.stringify({ type: 'CAN_GO_BACK', canGoBack: modalVisible })
          );
        } catch (e) {}
      }
    }
  }, [handleBack, modalVisible]);

  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      return handleBack();
    });
    return () => sub.remove();
  }, [handleBack]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    if (modalVisible) {
      if (!window.history.state || !window.history.state.tatparFaresModal) {
        window.history.pushState({ tatparFaresModal: true }, '');
      }
    }
    const onPopState = () => {
      if (modalVisible) {
        closePicker();
      }
    };
    window.addEventListener('popstate', onPopState);
    return () => {
      window.removeEventListener('popstate', onPopState);
      if (typeof window !== 'undefined' && (window as any).__handleActiveScreenBack === handleBack) {
        (window as any).__handleActiveScreenBack = null;
      }
    };
  }, [modalVisible, handleBack]);

  const selectStation = (station: Stop) => {
    if (activePicker === 'from') {
      setFromStop(station.name);
    } else {
      setToStop(station.name);
    }
    closePicker();
    triggerFareBounce();
  };

  const filteredStops = useMemo(() => {
    if (!searchQuery.trim()) return stops;
    const q = searchQuery.toLowerCase();
    return stops.filter(
      s =>
        s.name.toLowerCase().includes(q) ||
        s.shortName.toLowerCase().includes(q) ||
        s.code.toLowerCase().includes(q) ||
        s.hindiName.includes(q) ||
        (s.landmark && s.landmark.toLowerCase().includes(q))
    );
  }, [searchQuery]);

  const fromDisplay = stops.find(s => s.name === fromStop)?.shortName || fromStop.split('(')[0].trim();
  const toDisplay = stops.find(s => s.name === toStop)?.shortName || toStop.split('(')[0].trim();

  // Official distance slabs
  const distanceSlabs = [
    { range: '0 – 3 km', fare: '₹5', note: 'Local feeder & sector loops', example: 'Sector 24 → CBD' },
    { range: '3 – 8 km', fare: '₹10', note: 'Within Nava Raipur zone', example: 'Indravati → HNLU' },
    { range: '8 – 15 km', fare: '₹20', note: 'City connector corridors', example: 'Telibandha → Serikhedi' },
    { range: '15 – 25 km', fare: '₹30', note: 'Major express journeys', example: 'Railway Stn → Mantralaya' },
    { range: '25+ km', fare: '₹40', note: 'Full end-to-end corridor', example: 'Railway Stn → HNLU / Muktangan' },
  ];

  const handleCallHelpline = () => {
    Linking.openURL('tel:18002330405').catch(() => {});
  };

  const payments = [
    { icon: <QrCode size={20} color={color.primary} strokeWidth={2.2} />, title: 'UPI / QR', body: 'PhonePe, GPay or Paytm on the conductor’s machine' },
    { icon: <CreditCard size={20} color={color.success} strokeWidth={2.2} />, title: 'Smart card', body: 'Tap and go, with 10% off every ride' },
    { icon: <Banknote size={20} color={color.warning} strokeWidth={2.2} />, title: 'Cash', body: 'Keep exact change — ₹5, ₹10 or ₹20' },
  ];
  const rules = [
    { title: 'Children under 5', body: 'Travel free on all services.' },
    { title: 'Luggage', body: 'Up to 15 kg per passenger.' },
    { title: 'Senior citizens & Divyangjan', body: 'Concession fare as per Chhattisgarh Govt. rules.' },
    { title: 'Ticket validity', body: 'A single-journey ticket is valid for 2 hours on its route.' },
    { title: 'Buses', body: 'Low-floor AC buses with reserved priority seats.' },
  ];
  const visibleRules = showFullPolicy ? rules : rules.slice(0, 3);

  const renderField = (kind: 'from' | 'to') => (
    <Tap style={st.field} onPress={() => openPicker(kind)} accessibilityLabel={`${kind === 'from' ? 'From' : 'To'} ${kind === 'from' ? fromDisplay : toDisplay}. Change`}>
      <Text style={st.meta}>{kind === 'from' ? 'From' : 'To'}</Text>
      <Text style={st.fieldValue} numberOfLines={1}>
        {kind === 'from' ? fromDisplay : toDisplay}
      </Text>
    </Tap>
  );

  return (
    <SafeAreaView style={st.safeArea} edges={[]}>
      <ScrollView contentContainerStyle={st.content} showsVerticalScrollIndicator={false}>
        <PageHeader art={ART.ticket} title="Fares" subtitle="Official Tatpar BRTS ticket prices" style={st.header} />

        <Rise>
        <Card style={st.calc}>
          <View style={st.calcTop}>
            <View style={st.rails}>
              <View style={st.railOrigin} />
              <View style={st.railLine} />
              <View style={st.railDest} />
            </View>
            <View style={{ flex: 1 }}>
              {renderField('from')}
              <View style={st.hairline} />
              {renderField('to')}
            </View>
            <IconButton
              style={st.swapBtn}
              onPress={swap}
              label="Swap from and to"
              icon={
                <Animated.View style={{ transform: [{ rotate: spinInterpolate }] }}>
                  <ArrowUpDown size={18} color={color.text} strokeWidth={2.2} />
                </Animated.View>
              }
            />
          </View>
          <Animated.View style={[st.result, { transform: [{ scale: fareScaleAnim }] }]} accessibilityLiveRegion="polite">
            <Gradient from={color.primary} to={color.primaryDeep} horizontal />
            <View style={st.ring} />
            <Text style={st.resultLabel}>One-way ticket, per person</Text>
            <Text style={st.fare}>{fare ? `₹${fare}` : '—'}</Text>
            <Text style={st.resultLabel} numberOfLines={1}>
              {fromDisplay} → {toDisplay}
            </Text>
          </Animated.View>
        </Card>
        </Rise>

        <Rise delay={120}>
        <SectionHeader title="Ways to pay" />
        <Card>
          {payments.map((p, i) => (
            <View key={p.title} style={[st.row, i < payments.length - 1 && st.divider]}>
              <View style={st.icon}>{p.icon}</View>
              <View style={{ flex: 1 }}>
                <Text style={st.rowTitle}>{p.title}</Text>
                <Text style={st.meta}>{p.body}</Text>
              </View>
            </View>
          ))}
        </Card>
        </Rise>

        <Rise delay={220}>
        <SectionHeader title="Fare by distance" />
        <Card>
          {distanceSlabs.map((slab, i) => (
            <View key={slab.range} style={[st.row, i < distanceSlabs.length - 1 && st.divider]}>
              <View style={{ flex: 1 }}>
                <Text style={st.rowTitle}>{slab.range}</Text>
                <Text style={st.meta}>
                  {slab.note} · e.g. {slab.example}
                </Text>
              </View>
              <Text style={st.slabFare}>{slab.fare}</Text>
            </View>
          ))}
        </Card>
        </Rise>

        <SectionHeader title="Travel rules" />
        <Card>
          {visibleRules.map((r, i) => (
            <View key={r.title} style={[st.row, st.divider]}>
              <View style={{ flex: 1 }}>
                <Text style={st.rowTitle}>{r.title}</Text>
                <Text style={st.meta}>{r.body}</Text>
              </View>
            </View>
          ))}
          <Tap style={st.more} onPress={() => setShowFullPolicy(v => !v)} accessibilityLabel={showFullPolicy ? 'Show fewer rules' : 'Show all rules'}>
            <Text style={st.link}>{showFullPolicy ? 'Show less' : `Show all ${rules.length} rules`}</Text>
            {showFullPolicy ? <ChevronUp size={16} color={color.primary} /> : <ChevronDown size={16} color={color.primary} />}
          </Tap>
        </Card>

        <Button
          variant="secondary"
          label="Call helpline · 1800-233-0405"
          icon={<Phone size={18} color={color.text} strokeWidth={2.2} />}
          onPress={handleCallHelpline}
          style={{ marginTop: space.xxl }}
        />
        <Text style={[st.meta, { textAlign: 'center', marginTop: space.sm }]}>Toll-free</Text>
      </ScrollView>

      <Modal visible={modalVisible} animationType="none" transparent onRequestClose={closePicker}>
        <View style={st.overlay}>
          <Animated.View style={[st.sheet, { transform: [{ translateY: drawerSlideAnim }] }]}>
            <View style={[st.searchHeader, { paddingTop: Math.max(insets.top, space.md) }]}>
              <IconButton icon={<ArrowLeft size={20} color={color.text} strokeWidth={2.2} />} onPress={closePicker} label="Back" />
              <View style={[st.searchBox, isSearchFocused && st.searchBoxFocused]}>
                <Search size={18} color={color.textTertiary} strokeWidth={2.2} />
                <TextInput
                  style={[st.searchInput, Platform.OS === 'web' ? ({ outlineStyle: 'none' } as any) : null]}
                  placeholder={activePicker === 'from' ? 'Search boarding stop' : 'Search destination'}
                  placeholderTextColor={color.textTertiary}
                  value={searchQuery}
                  onChangeText={setSearchQuery}
                  onFocus={() => setIsSearchFocused(true)}
                  onBlur={() => setIsSearchFocused(false)}
                  autoFocus
                  accessibilityLabel="Search stops"
                />
                {searchQuery ? (
                  <Tap onPress={() => setSearchQuery('')} hitSlop={10} accessibilityLabel="Clear search">
                    <X size={18} color={color.textTertiary} />
                  </Tap>
                ) : null}
              </View>
            </View>
            <StopPickerList
              stops={filteredStops}
              allStops={stops}
              searching={!!searchQuery.trim()}
              query={searchQuery}
              selectedName={activePicker === 'from' ? fromStop : toStop}
              otherName={activePicker === 'from' ? toStop : fromStop}
              otherLabel={activePicker === 'from' ? 'To' : 'From'}
              onSelect={selectStation}
            />
          </Animated.View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const st = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: color.bg },
  content: { paddingHorizontal: space.lg, paddingBottom: space.xxxl },
  header: { marginHorizontal: -space.lg, paddingBottom: space.xxxl + space.xxl },
  calc: { overflow: 'hidden', marginTop: -(space.xxxl + space.md) },
  calcTop: { flexDirection: 'row', alignItems: 'center', paddingLeft: space.lg, paddingRight: space.md },
  rails: { alignItems: 'center', marginRight: space.md, paddingVertical: space.xl },
  railOrigin: { width: 12, height: 12, borderRadius: 6, borderWidth: 3, borderColor: color.text, backgroundColor: color.surface },
  railLine: { width: 2, height: 36, backgroundColor: color.border, marginVertical: space.xs },
  railDest: { width: 12, height: 12, borderRadius: 3, backgroundColor: color.primary },
  field: { minHeight: 64, justifyContent: 'center', paddingVertical: space.sm },
  fieldValue: { ...type.bodyStrong, color: color.text },
  hairline: { height: StyleSheet.hairlineWidth, backgroundColor: color.border },
  swapBtn: { marginLeft: space.sm, backgroundColor: color.surfaceMuted, borderWidth: 0 },
  result: {
    paddingVertical: space.xl,
    paddingHorizontal: space.xl,
    overflow: 'hidden',
    backgroundColor: color.primary,
  },
  resultLabel: { ...type.caption, color: 'rgba(255,255,255,0.85)', maxWidth: '60%' },
  fare: { ...type.display, fontSize: 52, lineHeight: 60, color: color.textOnPrimary, marginVertical: space.xs },
  ring: {
    position: 'absolute',
    right: -50,
    top: -60,
    width: 200,
    height: 200,
    borderRadius: 100,
    borderWidth: 26,
    borderColor: 'rgba(255,255,255,0.1)',
  },
  glyph: { position: 'absolute', right: 6, bottom: -14, transform: [{ rotate: '-12deg' }] },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md, minHeight: 64, paddingHorizontal: space.lg, paddingVertical: space.md },
  divider: { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: color.border },
  icon: {
    width: 40,
    height: 40,
    borderRadius: radius.pill,
    backgroundColor: color.surfaceMuted,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rowTitle: { ...type.bodyMedium, color: color.text },
  meta: { ...type.caption, color: color.textSecondary },
  slabFare: { ...type.bodyStrong, color: color.text },
  more: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 2, minHeight: 52 },
  link: { ...type.bodyMedium, color: color.primary },
  overlay: { flex: 1, backgroundColor: color.scrim },
  sheet: { flex: 1, backgroundColor: color.surface },
  searchHeader: { flexDirection: 'row', alignItems: 'center', gap: space.sm, paddingHorizontal: space.md, paddingBottom: space.md },
  searchBox: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm,
    minHeight: 48,
    borderRadius: radius.sm + 2,
    backgroundColor: color.surfaceMuted,
    paddingHorizontal: space.md,
    borderWidth: 2,
    borderColor: 'transparent',
  },
  searchBoxFocused: { borderColor: color.primary, backgroundColor: color.surface },
  searchInput: { flex: 1, ...type.body, color: color.text, paddingVertical: space.sm },
  sheetSection: { ...type.overline, color: color.textTertiary, paddingHorizontal: space.lg, paddingTop: space.lg, paddingBottom: space.sm },
  pickRow: { flexDirection: 'row', alignItems: 'center', gap: space.md, minHeight: 64, paddingHorizontal: space.lg, paddingVertical: space.sm },
  code: {
    ...type.captionStrong,
    color: color.textSecondary,
    backgroundColor: color.surfaceMuted,
    paddingHorizontal: space.sm,
    paddingVertical: 2,
    borderRadius: 6,
    overflow: 'hidden',
  },
  empty: { padding: space.xxl, alignItems: 'center', gap: space.xs },
});
