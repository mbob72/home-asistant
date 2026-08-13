import { useCallback, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useFocusEffect } from 'expo-router';
import { useLiveHome, useMobileRuntime } from '@home/mobile-foundation';
import {
  ActionButton,
  Card,
  DataStateBanner,
  Hero,
  Metric,
  Screen,
  SectionTitle,
  StatusPill,
  palette,
} from '@home/ui-kit';
import { useResidentHome } from '../../src/features/home/runtime';

export default function ResidentHomeScreen() {
  const [screenActive, setScreenActive] = useState(false);
  const runtime = useMobileRuntime();
  const residentHome = useResidentHome();
  const live = useLiveHome({
    api: runtime.api,
    identity: runtime.identity,
    homeId: residentHome.homeId,
    active: screenActive && runtime.identityHydrated,
  });
  const snapshot = live.snapshot.data;
  const temperature = snapshot?.states.find(
    (state) => state.reported.kind === 'number' && state.reported.unit === '°C',
  );
  const lightsOn =
    snapshot?.states.filter((state) => state.reported.kind === 'boolean' && state.reported.value)
      .length ?? 0;
  const incident = snapshot?.incidents[0];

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
        subtitle={`${residentHome.homes.data?.items.find((item) => item.home.id === residentHome.homeId)?.home.name ?? 'Дом'} · authoritative snapshot и команды.`}
      />

      {(residentHome.homes.data?.items.length ?? 0) > 1 ? (
        <View accessibilityLabel="Выбор дома" style={styles.homePicker}>
          {residentHome.homes.data?.items.map((item) => (
            <Pressable
              accessibilityRole="button"
              accessibilityState={{ selected: residentHome.homeId === item.home.id }}
              key={item.home.id}
              onPress={() => residentHome.setHomeId(item.home.id)}
              style={[
                styles.homeChip,
                residentHome.homeId === item.home.id && styles.homeChipSelected,
              ]}
            >
              <Text
                style={
                  residentHome.homeId === item.home.id
                    ? styles.homeChipTextSelected
                    : styles.homeChipText
                }
              >
                {item.home.name}
              </Text>
            </Pressable>
          ))}
        </View>
      ) : null}

      <View style={styles.modeRow}>
        <StatusPill label={snapshot?.mode === 'night' ? 'Ночь' : 'Дома'} tone="normal" />
        <Text style={styles.freshness} testID="resident-polling-state">
          {!screenActive
            ? 'Обновление приостановлено'
            : !runtime.online
              ? 'Офлайн · сохранённые данные'
              : live.snapshot.isError || live.changes.isError
                ? 'Backend недоступен'
                : snapshot
                  ? `rev ${snapshot.revision} · ${new Date(snapshot.generatedAt).toLocaleTimeString('ru-RU')}`
                  : 'Подключение к дому…'}
        </Text>
      </View>

      {!runtime.online ? (
        <DataStateBanner
          kind="offline"
          title="Нет сети"
          detail="Команды недоступны, показан последний snapshot из памяти приложения."
        />
      ) : live.snapshot.isError && !snapshot ? (
        <DataStateBanner
          kind="error"
          title="Не удалось подключиться к дому"
          detail={`Проверьте API ${runtime.apiBaseUrl}`}
        />
      ) : !snapshot ? (
        <DataStateBanner kind="loading" title="Загружаем состояние дома" />
      ) : live.changes.isError ? (
        <DataStateBanner
          kind="stale"
          title="Не удаётся обновить данные"
          detail={`Показан snapshot revision ${snapshot.revision}`}
        />
      ) : live.snapshot.isStale ? (
        <DataStateBanner kind="stale" title="Данные требуют обновления" />
      ) : null}

      <Card style={styles.climateHero}>
        <View style={styles.climateCopy}>
          <Text style={styles.cardEyebrow}>В ДОМЕ</Text>
          <Text style={styles.temperature}>
            {temperature?.reported.kind === 'number'
              ? `${temperature.reported.value.toFixed(1)}°`
              : '—'}
          </Text>
          <Text style={styles.comfort}>Комфортно · CO₂ 612 ppm</Text>
        </View>
        <View style={styles.weatherOrb}>
          <Text style={styles.weatherIcon}>☀</Text>
          <Text style={styles.weatherValue}>18°</Text>
          <Text style={styles.weatherLabel}>снаружи</Text>
        </View>
      </Card>

      <View style={styles.metrics}>
        <Metric label="Свет" value={String(lightsOn)} detail="активных boolean entities" />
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
          <Text style={styles.attentionTitle}>{incident?.title ?? 'Системы в норме'}</Text>
          <Text style={styles.attentionText}>
            {incident?.residentSummary ?? 'Новых предупреждений нет.'}
          </Text>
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
  homePicker: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  homeChip: { borderWidth: 1, borderColor: palette.line, borderRadius: 99, padding: 10 },
  homeChipSelected: { backgroundColor: palette.forest, borderColor: palette.forest },
  homeChipText: { color: palette.muted, fontWeight: '700' },
  homeChipTextSelected: { color: '#FFFFFF', fontWeight: '700' },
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
