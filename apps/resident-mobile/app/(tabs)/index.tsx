import { useCallback, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import {
  useHomeCatalog,
  useHomeCommand,
  useLiveHome,
  useMobileRuntime,
} from '@home/mobile-foundation';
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

let homeCommandSequence = 0;

function nextHomeKey(identity: string, kind: string) {
  homeCommandSequence += 1;
  return `${identity}-home-${kind}-${homeCommandSequence}`;
}

export default function ResidentHomeScreen() {
  const router = useRouter();
  const [screenActive, setScreenActive] = useState(false);
  const runtime = useMobileRuntime();
  const residentHome = useResidentHome();
  const live = useLiveHome({
    api: runtime.api,
    identity: runtime.identity,
    homeId: residentHome.homeId,
    active: screenActive && runtime.identityHydrated,
  });
  const catalog = useHomeCatalog({
    api: runtime.api,
    identity: runtime.identity,
    homeId: residentHome.homeId,
    active: screenActive && runtime.identityHydrated,
  });
  const command = useHomeCommand({
    api: runtime.api,
    identity: runtime.identity,
    homeId: residentHome.homeId,
  });
  const snapshot = live.snapshot.data;
  const membership = residentHome.homes.data?.items.find(
    (item) => item.home.id === residentHome.homeId,
  )?.membership;
  const canManageMode = membership?.role === 'adult' || membership?.role === 'supervisor';
  const primaryScene = catalog.data?.scenes[0];
  const kitchenPattern = catalog.data?.cleaningPatterns.find((item) => item.id.includes('kitchen'));
  const temperature = snapshot?.states.find(
    (state) => state.reported.kind === 'number' && state.reported.unit === '°C',
  );
  const lightsOn =
    snapshot?.states.filter((state) => state.reported.kind === 'boolean' && state.reported.value)
      .length ?? 0;
  const incident = snapshot?.incidents[0];
  const submittedCommand = command.data?.command;
  const activeCommand = snapshot?.activeCommands.find((item) => item.id === submittedCommand?.id);
  const quickActions = [
    {
      title: 'Кино',
      subtitle: 'Световая сцена',
      icon: '◐',
      available: Boolean(primaryScene),
      run: () => {
        if (!primaryScene) return;
        command.mutate({
          homeId: residentHome.homeId,
          idempotencyKey: nextHomeKey(runtime.identity, 'cinema'),
          intent: { kind: 'run_scene', sceneId: primaryScene.id, preview: false },
        });
      },
    },
    {
      title: 'Уходим',
      subtitle: 'Режим away',
      icon: '↗',
      available: canManageMode,
      run: () =>
        command.mutate({
          homeId: residentHome.homeId,
          idempotencyKey: nextHomeKey(runtime.identity, 'away'),
          intent: { kind: 'set_home_mode', mode: 'away' },
        }),
    },
    {
      title: 'Убрать кухню',
      subtitle: 'Pet-safe preset',
      icon: '◎',
      available: Boolean(kitchenPattern),
      run: () => {
        if (!kitchenPattern) return;
        command.mutate({
          homeId: residentHome.homeId,
          idempotencyKey: nextHomeKey(runtime.identity, 'kitchen'),
          intent: { kind: 'cleaning_control', action: 'start', patternId: kitchenPattern.id },
        });
      },
    },
  ];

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
              testID={`home-picker-${item.home.id}`}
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
        <StatusPill
          label={
            snapshot
              ? { home: 'Дома', away: 'Ушли', night: 'Ночь', vacation: 'Отпуск' }[snapshot.mode]
              : '—'
          }
          tone="normal"
        />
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

      <SectionTitle
        title="Быстрые сценарии"
        action="Все сценарии"
        onAction={() => router.navigate('/routines')}
      />
      <View style={styles.actions}>
        {quickActions
          .filter((action) => action.available)
          .map((action) => (
            <Pressable
              accessibilityRole="button"
              accessibilityState={{ disabled: command.isPending }}
              key={action.title}
              disabled={command.isPending}
              onPress={action.run}
              style={[styles.actionTile, command.isPending && styles.actionTileDisabled]}
            >
              <Text style={styles.actionIcon}>{action.icon}</Text>
              <Text style={styles.actionTitle}>{action.title}</Text>
              <Text style={styles.actionSubtitle}>{action.subtitle}</Text>
            </Pressable>
          ))}
      </View>
      {command.isPending ? (
        <DataStateBanner kind="loading" title="Отправляем команду дому" />
      ) : submittedCommand ? (
        <DataStateBanner
          kind="loading"
          title={activeCommand ? 'Команда принята' : 'Команда исполнена'}
          detail={
            activeCommand
              ? 'Ожидаем подтверждение фактического состояния через short polling.'
              : 'Дом подтвердил изменение; актуальное состояние показано на экране.'
          }
        />
      ) : null}
      {command.error ? (
        <DataStateBanner
          kind="error"
          title="Быстрый сценарий недоступен"
          detail={command.error.message}
        />
      ) : null}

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
        <ActionButton
          label="Открыть уборку"
          variant="secondary"
          onPress={() => router.navigate('/cleaning')}
        />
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
  actionTileDisabled: { opacity: 0.55 },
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
