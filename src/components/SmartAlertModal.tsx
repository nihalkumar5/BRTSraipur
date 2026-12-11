// Trip alarm sheet: pick a reminder before the bus leaves, and a nudge one stop before you get off.
import React, { useState, useEffect } from 'react';
import { View, Text, Modal, StyleSheet, Image, Platform } from 'react-native';
import { BellRing, Check, Vibrate, X } from 'lucide-react-native';
import { SmartTripAlert, triggerTactileVibration } from '../services/notifications';
import { ART, Tap } from './ui';
import { color, radius, routeColor, space, type } from '../theme/tokens';

interface SmartAlertModalProps {
  visible: boolean;
  onClose: () => void;
  routeBadge: string;
  routeName?: string;
  fromStop: string;
  toStop: string;
  departureTime: string;
  arrivalTime: string;
  currentAlert: SmartTripAlert | null;
  onSave: (config: { minutesBeforeDeparture: number | null; wakeUpAlarmEnabled: boolean }) => void;
  onCancelAlert: () => void;
}

const OPTIONS: { label: string; value: number | null }[] = [
  { label: 'Off', value: null },
  { label: '5', value: 5 },
  { label: '10', value: 10 },
  { label: '15', value: 15 },
  { label: '30', value: 30 },
];

export default function SmartAlertModal({
  visible,
  onClose,
  routeBadge,
  fromStop,
  toStop,
  departureTime,
  arrivalTime,
  currentAlert,
  onSave,
  onCancelAlert,
}: SmartAlertModalProps) {
  const [minutesBefore, setMinutesBefore] = useState<number | null>(10);
  const [wakeUpEnabled, setWakeUpEnabled] = useState<boolean>(true);
  const rc = routeColor(routeBadge);

  useEffect(() => {
    if (!visible) return;
    setMinutesBefore(currentAlert ? currentAlert.minutesBeforeDeparture : 10);
    setWakeUpEnabled(currentAlert ? currentAlert.wakeUpAlarmEnabled : true);
  }, [visible, currentAlert]);

  const pick = (v: number | null) => {
    triggerTactileVibration([0, 30]);
    setMinutesBefore(v);
  };
  const toggle = () => {
    triggerTactileVibration([0, 30]);
    setWakeUpEnabled(p => !p);
  };
  const save = () => {
    triggerTactileVibration([0, 50]);
    onSave({ minutesBeforeDeparture: minutesBefore, wakeUpAlarmEnabled: wakeUpEnabled });
    onClose();
  };
  const remove = () => {
    triggerTactileVibration([0, 50]);
    onCancelAlert();
    onClose();
  };

  const nothingOn = minutesBefore === null && !wakeUpEnabled;
  const summary = [
    minutesBefore !== null ? `${minutesBefore} min before ${departureTime}` : null,
    wakeUpEnabled ? `1 stop before ${toStop}` : null,
  ]
    .filter(Boolean)
    .join(' · ');

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View style={s.overlay}>
        <Tap style={StyleSheet.absoluteFill} pressedStyle={null} onPress={onClose} accessibilityLabel="Close" />
        <View style={s.sheet}>
          <View style={s.grab} />

          {/* Header */}
          <View style={s.head}>
            <View style={s.artWrap}>
              <Image source={ART.alarm} style={s.art} accessibilityIgnoresInvertColors />
            </View>
            <View style={{ flex: 1, minWidth: 0 }}>
              <Text style={s.title} accessibilityRole="header">
                Trip alarm
              </Text>
              <Text style={s.sub} numberOfLines={1}>
                We'll nudge you so you never miss it
              </Text>
            </View>
            <Tap style={s.close} onPress={onClose} accessibilityLabel="Close" hitSlop={10}>
              <X size={18} color={color.textSecondary} strokeWidth={2.4} />
            </Tap>
          </View>

          {/* Journey */}
          <View style={s.journey}>
            <View style={[s.routePill, { backgroundColor: rc }]}>
              <Text style={s.routePillText}>{routeBadge}</Text>
            </View>
            <View style={s.legs}>
              <View style={s.rail}>
                <View style={[s.nodeHollow, { borderColor: rc }]} />
                <View style={[s.railLine, { backgroundColor: rc }]} />
                <View style={[s.nodeSolid, { backgroundColor: rc }]} />
              </View>
              <View style={{ flex: 1, gap: space.md }}>
                <View style={s.leg}>
                  <Text style={s.legStop} numberOfLines={1}>
                    {fromStop}
                  </Text>
                  <Text style={s.legTime}>{departureTime}</Text>
                </View>
                <View style={s.leg}>
                  <Text style={s.legStop} numberOfLines={1}>
                    {toStop}
                  </Text>
                  <Text style={s.legTime}>{arrivalTime}</Text>
                </View>
              </View>
            </View>
          </View>

          {/* Departure reminder */}
          <View style={s.block}>
            <View style={s.blockHead}>
              <View style={[s.blockIcon, { backgroundColor: color.primarySoft }]}>
                <BellRing size={16} color={color.primary} strokeWidth={2.4} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={s.blockTitle}>Remind me before it leaves</Text>
                <Text style={s.blockSub}>Minutes before {departureTime}</Text>
              </View>
            </View>
            <View style={s.segment} accessibilityRole="radiogroup">
              {OPTIONS.map(o => {
                const on = minutesBefore === o.value;
                return (
                  <Tap
                    key={o.label}
                    style={[s.segItem, on && s.segItemOn]}
                    pressedStyle={{ opacity: 0.8 }}
                    onPress={() => pick(o.value)}
                    accessibilityRole="radio"
                    accessibilityState={{ checked: on }}
                    accessibilityLabel={o.value === null ? 'No reminder' : `${o.label} minutes before`}
                  >
                    <Text style={[s.segText, on && s.segTextOn]}>{o.label}</Text>
                    {o.value !== null ? <Text style={[s.segUnit, on && s.segTextOn]}>min</Text> : null}
                  </Tap>
                );
              })}
            </View>
          </View>

          {/* Stop alarm */}
          <Tap
            style={s.block}
            pressedStyle={{ backgroundColor: color.surfaceMuted }}
            onPress={toggle}
            accessibilityRole="switch"
            accessibilityState={{ checked: wakeUpEnabled }}
            accessibilityLabel={`Alarm one stop before ${toStop}`}
          >
            <View style={s.blockHead}>
              <View style={[s.blockIcon, { backgroundColor: '#ECFDF3' }]}>
                <Vibrate size={16} color="#067647" strokeWidth={2.4} />
              </View>
              <View style={{ flex: 1, minWidth: 0 }}>
                <Text style={s.blockTitle}>Wake me before my stop</Text>
                <Text style={s.blockSub} numberOfLines={1}>
                  Vibrates 1 stop before {toStop}
                </Text>
              </View>
              <View style={[s.track, wakeUpEnabled ? s.trackOn : s.trackOff]}>
                <View style={[s.thumb, wakeUpEnabled && s.thumbOn]} />
              </View>
            </View>
          </Tap>

          {/* Actions */}
          <Tap
            style={[s.primary, nothingOn && s.primaryDisabled]}
            pressedStyle={{ opacity: 0.9 }}
            onPress={save}
            disabled={nothingOn}
            accessibilityState={{ disabled: nothingOn }}
          >
            <Check size={18} color="#FFFFFF" strokeWidth={2.6} />
            <Text style={s.primaryText}>{currentAlert ? 'Update alarm' : 'Set alarm'}</Text>
          </Tap>
          <Text style={s.summary} numberOfLines={1}>
            {nothingOn ? 'Turn on at least one alarm' : summary}
          </Text>

          {currentAlert ? (
            <Tap style={s.remove} onPress={remove}>
              <Text style={s.removeText}>Remove alarm</Text>
            </Tap>
          ) : null}
        </View>
      </View>
    </Modal>
  );
}

const s = StyleSheet.create({
  overlay: { flex: 1, backgroundColor: 'rgba(15, 23, 42, 0.5)', justifyContent: 'flex-end', alignItems: 'center' },
  sheet: {
    width: '100%',
    maxWidth: 480,
    backgroundColor: color.bg,
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    paddingHorizontal: space.lg,
    paddingTop: space.sm,
    paddingBottom: Platform.OS === 'ios' ? 34 : space.xl,
    gap: space.md,
  },
  grab: { width: 40, height: 5, borderRadius: 3, backgroundColor: color.borderStrong, alignSelf: 'center', marginBottom: space.xs },
  head: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  artWrap: { width: 56, height: 56, borderRadius: 18, backgroundColor: '#FEF3F2', alignItems: 'center', justifyContent: 'center' },
  art: { width: 42, height: 42 },
  title: { ...type.heading, color: color.text },
  sub: { ...type.caption, color: color.textSecondary },
  close: { width: 36, height: 36, borderRadius: 18, backgroundColor: color.surface, alignItems: 'center', justifyContent: 'center' },
  journey: { backgroundColor: color.surface, borderRadius: radius.md, padding: space.lg, gap: space.md },
  routePill: { alignSelf: 'flex-start', borderRadius: radius.pill, paddingHorizontal: space.sm + 2, paddingVertical: 2 },
  routePillText: { ...type.captionStrong, color: '#FFFFFF' },
  legs: { flexDirection: 'row', gap: space.md },
  rail: { width: 14, alignItems: 'center', paddingVertical: 4 },
  nodeHollow: { width: 12, height: 12, borderRadius: 6, borderWidth: 3, backgroundColor: color.surface },
  railLine: { flex: 1, width: 3, borderRadius: 2, marginVertical: 2 },
  nodeSolid: { width: 12, height: 12, borderRadius: 6 },
  leg: { flexDirection: 'row', alignItems: 'center', gap: space.md, minHeight: 22 },
  legStop: { ...type.bodyMedium, color: color.text, flex: 1 },
  legTime: { ...type.bodyMedium, color: color.text, fontVariant: ['tabular-nums'] },
  block: { backgroundColor: color.surface, borderRadius: radius.md, padding: space.lg, gap: space.md },
  blockHead: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  blockIcon: { width: 36, height: 36, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  blockTitle: { ...type.bodyMedium, color: color.text },
  blockSub: { ...type.caption, color: color.textSecondary },
  segment: { flexDirection: 'row', backgroundColor: color.surfaceMuted, borderRadius: 14, padding: 4, gap: 4 },
  segItem: { flex: 1, minHeight: 44, borderRadius: 10, alignItems: 'center', justifyContent: 'center', flexDirection: 'row', gap: 2 },
  segItemOn: {
    backgroundColor: color.surface,
    ...Platform.select({
      web: { boxShadow: '0 1px 3px rgba(16,24,40,0.12)' } as any,
      default: { shadowColor: '#101828', shadowOpacity: 0.12, shadowRadius: 3, shadowOffset: { width: 0, height: 1 }, elevation: 2 },
    }),
  },
  segText: { ...type.bodyMedium, color: color.textSecondary },
  segUnit: { ...type.caption, fontSize: 11, color: color.textTertiary, marginTop: 3 },
  segTextOn: { color: color.primary },
  track: { width: 50, height: 30, borderRadius: 15, padding: 3, justifyContent: 'center' },
  trackOn: { backgroundColor: '#12B76A' },
  trackOff: { backgroundColor: color.borderStrong },
  thumb: { width: 24, height: 24, borderRadius: 12, backgroundColor: '#FFFFFF' },
  thumbOn: { alignSelf: 'flex-end' },
  primary: {
    marginTop: space.xs,
    minHeight: 54,
    borderRadius: radius.pill,
    backgroundColor: color.primary,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: space.sm,
  },
  primaryDisabled: { backgroundColor: color.borderStrong },
  primaryText: { ...type.bodyStrong, color: '#FFFFFF' },
  summary: { ...type.caption, color: color.textTertiary, textAlign: 'center', marginTop: -space.xs },
  remove: { alignSelf: 'center', minHeight: 44, justifyContent: 'center', paddingHorizontal: space.lg },
  removeText: { ...type.bodyMedium, color: color.danger },
});
