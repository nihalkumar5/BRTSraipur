// Stop picker body shared by Home and Fares: quick picks, then every stop drawn on its line like a metro map.
import React, { useMemo } from 'react';
import { SectionList, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Check, GraduationCap, HeartPulse, Repeat, Trees, Trophy, TrainFront, MapPin } from 'lucide-react-native';
import { Stop } from '../types';
import { Tap } from './ui';
import { color, radius, space, type } from '../theme/tokens';

const TYPE_META: Record<string, { label: string; Icon: typeof MapPin; fg: string; bg: string }> = {
  terminal: { label: 'Railway', Icon: TrainFront, fg: '#175CD3', bg: '#EFF8FF' },
  junction: { label: 'Interchange', Icon: Repeat, fg: '#5925DC', bg: '#F4F3FF' },
  hub: { label: 'Interchange', Icon: Repeat, fg: '#5925DC', bg: '#F4F3FF' },
  academic: { label: 'Campus', Icon: GraduationCap, fg: '#B54708', bg: '#FFFAEB' },
  hospital: { label: 'Hospital', Icon: HeartPulse, fg: '#C01048', bg: '#FFF1F3' },
  tourist: { label: 'Tourist', Icon: Trees, fg: '#067647', bg: '#ECFDF3' },
  sports: { label: 'Stadium', Icon: Trophy, fg: '#B93815', bg: '#FEF6EE' },
};

const LINES: { corridor: string; title: string; tint: string }[] = [
  { corridor: 'Corridor 1', title: 'BRTS main line', tint: '#1F4FD8' },
  { corridor: 'Feeder Corridor', title: 'Feeder corridor', tint: '#7A5AF8' },
  { corridor: 'Feeder Loop', title: 'Sector loop', tint: '#0E9F6E' },
];

const QUICK_IDS = ['RRS', 'MHB', 'HNL', 'CBD', 'TEL'];

type Props = {
  stops: Stop[];
  allStops: Stop[];
  searching: boolean;
  selectedName?: string | null;
  otherName?: string | null;
  otherLabel: string;
  onSelect: (s: Stop) => void;
  query: string;
};

export default function StopPickerList({ stops, allStops, searching, selectedName, otherName, otherLabel, onSelect, query }: Props) {
  const sections = useMemo(
    () =>
      searching
        ? [{ key: 'results', title: `${stops.length} result${stops.length === 1 ? '' : 's'}`, tint: color.primary, data: stops }]
        : LINES.map(l => ({ key: l.corridor, title: l.title, tint: l.tint, data: stops.filter(s => s.corridor === l.corridor) })).filter(
            sec => sec.data.length
          ),
    [stops, searching]
  );
  const quick = QUICK_IDS.map(id => allStops.find(s => s.id === id || s.code === id)).filter(Boolean) as Stop[];

  return (
    <SectionList
      sections={sections}
      keyExtractor={item => item.id}
      keyboardShouldPersistTaps="handled"
      stickySectionHeadersEnabled={false}
      contentContainerStyle={{ paddingBottom: space.xxxl }}
      ListHeaderComponent={
        searching ? null : (
          <View>
            <Text style={[st.caption, { paddingHorizontal: space.lg, paddingTop: space.md }]}>Popular stops</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={st.quickRow} keyboardShouldPersistTaps="handled">
              {quick.map(q => {
                const meta = TYPE_META[q.type];
                const Icon = meta?.Icon || MapPin;
                return (
                  <Tap key={q.id} style={st.quick} pressedStyle={{ backgroundColor: color.surfaceMuted }} onPress={() => onSelect(q)} accessibilityLabel={q.name}>
                    <View style={[st.quickIcon, { backgroundColor: meta?.bg || color.primarySoft }]}>
                      <Icon size={16} color={meta?.fg || color.primary} strokeWidth={2.4} />
                    </View>
                    <Text style={st.quickText} numberOfLines={1}>
                      {q.shortName}
                    </Text>
                  </Tap>
                );
              })}
            </ScrollView>
          </View>
        )
      }
      renderSectionHeader={({ section }) => (
        <View style={st.sectionHead}>
          {!searching ? <View style={[st.sectionSwatch, { backgroundColor: section.tint }]} /> : null}
          <Text style={st.caption}>{section.title}</Text>
          {!searching ? <Text style={st.sectionCount}>{section.data.length} stops</Text> : null}
        </View>
      )}
      renderItem={({ item, index, section }) => {
        const selected = item.name === selectedName;
        const isOther = item.name === otherName;
        const meta = TYPE_META[item.type];
        const first = index === 0;
        const last = index === section.data.length - 1;
        const major = item.interchange || item.type === 'terminal';
        return (
          <Tap
            style={[st.row, selected && st.rowSelected]}
            pressedStyle={{ backgroundColor: color.surfaceMuted }}
            onPress={() => onSelect(item)}
            accessibilityLabel={item.name}
            accessibilityState={{ selected }}
          >
            {searching ? (
              <View style={[st.searchIcon, { backgroundColor: meta?.bg || color.surfaceMuted }]}>
                {React.createElement(meta?.Icon || MapPin, { size: 18, color: meta?.fg || color.textSecondary, strokeWidth: 2.2 })}
              </View>
            ) : (
              <View style={st.rail}>
                <View style={[st.railLine, { backgroundColor: section.tint }, first && { top: '50%' }, last && { bottom: '50%' }]} />
                <View
                  style={[
                    major ? st.nodeMajor : st.node,
                    { borderColor: section.tint },
                    selected && { backgroundColor: section.tint },
                  ]}
                />
              </View>
            )}
            <View style={st.body}>
              <View style={st.titleRow}>
                <Text style={[st.name, selected && { color: color.primary }, major && st.nameMajor]} numberOfLines={1}>
                  {highlight(item.name, query)}
                </Text>
                {isOther ? (
                  <View style={st.otherTag}>
                    <Text style={st.otherTagText}>{otherLabel}</Text>
                  </View>
                ) : null}
              </View>
              <View style={st.metaRow}>
                <Text style={st.meta} numberOfLines={1}>
                  {item.hindiName}
                </Text>
                {meta && !searching ? (
                  <View style={[st.typeTag, { backgroundColor: meta.bg }]}>
                    <meta.Icon size={11} color={meta.fg} strokeWidth={2.6} />
                    <Text style={[st.typeTagText, { color: meta.fg }]}>{meta.label}</Text>
                  </View>
                ) : null}
              </View>
            </View>
            {selected ? <Check size={20} color={color.primary} strokeWidth={2.6} /> : <Text style={st.code}>{item.code}</Text>}
          </Tap>
        );
      }}
      ListEmptyComponent={
        <View style={st.empty}>
          <Text style={st.name}>No stop matches "{query}"</Text>
          <Text style={st.meta}>Try a stop name, landmark, code — or "Zora".</Text>
        </View>
      }
    />
  );
}

// Bold the part of the name that matches what was typed.
function highlight(name: string, q: string) {
  const i = q ? name.toLowerCase().indexOf(q.toLowerCase().trim()) : -1;
  if (i < 0 || !q.trim()) return name;
  const n = q.trim().length;
  return (
    <>
      {name.slice(0, i)}
      <Text style={{ color: color.primary }}>{name.slice(i, i + n)}</Text>
      {name.slice(i + n)}
    </>
  );
}

const st = StyleSheet.create({
  caption: { ...type.overline, color: color.textTertiary },
  quickRow: { gap: space.sm, paddingHorizontal: space.lg, paddingTop: space.sm, paddingBottom: space.lg },
  quick: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm,
    paddingLeft: 6,
    paddingRight: space.md,
    minHeight: 44,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: color.border,
    backgroundColor: color.surface,
  },
  quickIcon: { width: 32, height: 32, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
  quickText: { ...type.captionStrong, color: color.text },
  sectionHead: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm,
    paddingHorizontal: space.lg,
    paddingTop: space.md,
    paddingBottom: space.sm,
    backgroundColor: color.surface,
  },
  sectionSwatch: { width: 14, height: 4, borderRadius: 2 },
  sectionCount: { ...type.caption, color: color.textTertiary, marginLeft: 'auto' },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md, minHeight: 60, paddingHorizontal: space.lg },
  rowSelected: { backgroundColor: color.primarySoft },
  rail: { width: 20, alignSelf: 'stretch', alignItems: 'center', justifyContent: 'center' },
  railLine: { position: 'absolute', top: 0, bottom: 0, width: 4, borderRadius: 2 },
  node: { width: 12, height: 12, borderRadius: 6, borderWidth: 3, backgroundColor: color.surface },
  nodeMajor: { width: 18, height: 18, borderRadius: 9, borderWidth: 4, backgroundColor: color.surface },
  searchIcon: { width: 40, height: 40, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  body: { flex: 1, minWidth: 0, paddingVertical: space.sm, gap: 2 },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  name: { ...type.bodyMedium, color: color.text, flexShrink: 1 },
  nameMajor: { ...type.bodyStrong },
  metaRow: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  meta: { ...type.caption, color: color.textTertiary, flexShrink: 1 },
  typeTag: { flexDirection: 'row', alignItems: 'center', gap: 3, paddingHorizontal: 6, paddingVertical: 1, borderRadius: radius.pill },
  typeTagText: { fontSize: 11, lineHeight: 15, fontFamily: type.captionStrong.fontFamily, fontWeight: type.captionStrong.fontWeight },
  otherTag: { backgroundColor: color.surfaceMuted, borderRadius: radius.pill, paddingHorizontal: 6, paddingVertical: 1 },
  otherTagText: { fontSize: 11, lineHeight: 15, color: color.textSecondary, fontFamily: type.captionStrong.fontFamily },
  code: { ...type.caption, color: color.textTertiary, fontVariant: ['tabular-nums'] },
  empty: { padding: space.xxl, alignItems: 'center', gap: space.xs },
});
