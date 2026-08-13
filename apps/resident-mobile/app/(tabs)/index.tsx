import { useCallback, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useFocusEffect } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import { shortPollingQueryOptions } from '@home/mobile-foundation';
import {
  ActionButton,
  Card,
  Hero,
  Metric,
  Screen,
  SectionTitle,
  StatusPill,
  palette,
} from '@home/ui-kit';

type HomePulse = { revision: number; observedAt: string };

export default function ResidentHomeScreen() {
  const [screenActive, setScreenActive] = useState(false);
  const revision = useRef(17);
  const pulse = useQuery({
    queryKey: ['resident', 'home-pulse'],
    queryFn: async ({ signal }): Promise<HomePulse> => {
      if (signal.aborted) throw new Error('Resident pulse request aborted');
      revision.current += 1;
      return { revision: revision.current, observedAt: new Date().toLocaleTimeString('ru-RU') };
    },
    enabled: screenActive,
    ...shortPollingQueryOptions(5_000),
  });

  useFocusEffect(
    useCallback(() => {
      setScreenActive(true);
      return () => setScreenActive(false);
    }, []),
  );

  return (
    <Screen>
      <Hero
        eyebrow="Четверг · 13 августа"
        title="Добрый вечер"
        subtitle="North House работает спокойно. Есть две небольшие задачи, которые можно решить позже."
      />

      <View style={styles.modeRow}>
        <StatusPill label="Дома" tone="normal" />
        <Text style={styles.freshness} testID="resident-polling-state">
          {!screenActive
            ? 'Обновление приостановлено'
            : pulse.isError
              ? 'Ошибка обновления'
              : `Данные ${pulse.data?.observedAt ?? 'обновляются'}`}
        </Text>
      </View>

      <Card style={styles.climateHero}>
        <View style={styles.climateCopy}>
          <Text style={styles.cardEyebrow}>В ДОМЕ</Text>
          <Text style={styles.temperature}>22°</Text>
          <Text style={styles.comfort}>Комфортно · CO₂ 612 ppm</Text>
        </View>
        <View style={styles.weatherOrb}>
          <Text style={styles.weatherIcon}>☀</Text>
          <Text style={styles.weatherValue}>18°</Text>
          <Text style={styles.weatherLabel}>снаружи</Text>
        </View>
      </Card>

      <View style={styles.metrics}>
        <Metric label="Свет" value="7" detail="групп включено" />
        <Metric label="Энергия" value="3,8 кВт" detail="сейчас" />
      </View>

      <SectionTitle title="Быстрые сценарии" action="Все сценарии" />
      <View style={styles.actions}>
        {[
          ['Кино', 'Мягкий свет и шторы', '◐'],
          ['Уходим', 'Проверить дом', '↗'],
          ['Убрать кухню', '12 минут', '◎'],
        ].map(([title, subtitle, icon]) => (
          <Pressable accessibilityRole="button" key={title} style={styles.actionTile}>
            <Text style={styles.actionIcon}>{icon}</Text>
            <Text style={styles.actionTitle}>{title}</Text>
            <Text style={styles.actionSubtitle}>{subtitle}</Text>
          </Pressable>
        ))}
      </View>

      <SectionTitle title="Требует внимания" />
      <Card style={styles.attentionCard}>
        <View style={styles.attentionIcon}>
          <Text style={styles.attentionSymbol}>≋</Text>
        </View>
        <View style={styles.attentionCopy}>
          <Text style={styles.attentionTitle}>Фильтр вентиляции</Text>
          <Text style={styles.attentionText}>Осталось около 12%. Замена не срочная.</Text>
        </View>
        <Text style={styles.chevron}>›</Text>
      </Card>

      <Card style={styles.cleaningCard}>
        <View>
          <Text style={styles.cardEyebrow}>ПОСЛЕДНЯЯ УБОРКА</Text>
          <Text style={styles.cleaningTitle}>Первый этаж · 42 м²</Text>
          <Text style={styles.attentionText}>Кабинет пропущен: дверь была закрыта</Text>
        </View>
        <ActionButton label="Повторить комнату" variant="secondary" />
      </Card>
    </Screen>
  );
}

const styles = StyleSheet.create({
  modeRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  freshness: { color: palette.muted, fontSize: 11, fontWeight: '600' },
  climateHero: {
    minHeight: 190,
    backgroundColor: palette.forest,
    borderColor: palette.forest,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    overflow: 'hidden',
  },
  climateCopy: { gap: 3 },
  cardEyebrow: { color: '#789289', fontSize: 11, fontWeight: '800', letterSpacing: 1.2 },
  temperature: { color: '#FFFFFF', fontSize: 66, fontWeight: '300', letterSpacing: -4 },
  comfort: { color: '#D4E4DC', fontSize: 13, fontWeight: '600' },
  weatherOrb: {
    width: 115,
    height: 115,
    borderRadius: 58,
    backgroundColor: '#2B6A57',
    alignItems: 'center',
    justifyContent: 'center',
  },
  weatherIcon: { color: palette.lime, fontSize: 27 },
  weatherValue: { color: '#FFFFFF', fontSize: 24, fontWeight: '800' },
  weatherLabel: { color: '#BFD3CA', fontSize: 11 },
  metrics: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  actions: { flexDirection: 'row', gap: 10 },
  actionTile: {
    flex: 1,
    minHeight: 128,
    padding: 13,
    borderRadius: 20,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: palette.line,
    justifyContent: 'flex-end',
  },
  actionIcon: { color: palette.forest, fontSize: 24, marginBottom: 'auto' },
  actionTitle: { color: palette.ink, fontWeight: '800', fontSize: 14 },
  actionSubtitle: { color: palette.muted, fontSize: 10, marginTop: 3 },
  attentionCard: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  attentionIcon: {
    width: 44,
    height: 44,
    borderRadius: 14,
    backgroundColor: '#FFF0D8',
    alignItems: 'center',
    justifyContent: 'center',
  },
  attentionSymbol: { color: '#A96B14', fontSize: 24, fontWeight: '800' },
  attentionCopy: { flex: 1, gap: 3 },
  attentionTitle: { color: palette.ink, fontWeight: '800', fontSize: 14 },
  attentionText: { color: palette.muted, fontSize: 12, lineHeight: 17 },
  chevron: { color: palette.muted, fontSize: 28 },
  cleaningCard: { gap: 16 },
  cleaningTitle: {
    color: palette.ink,
    fontSize: 17,
    fontWeight: '800',
    marginTop: 5,
    marginBottom: 3,
  },
});
