import { useCallback, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useFocusEffect } from 'expo-router';
import { ApiClientError } from '@home/api-client';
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
  Screen,
  SectionTitle,
  StatusPill,
  palette,
} from '@home/ui-kit';
import { useResidentHome } from '../../src/features/home/runtime';

let cleaningCommandSequence = 0;

function nextCleaningKey(identity: string, action: string) {
  cleaningCommandSequence += 1;
  return `${identity}-cleaning-${action}-${cleaningCommandSequence}`;
}

function robotCountLabel(count: number) {
  const lastTwo = count % 100;
  const last = count % 10;
  const noun =
    lastTwo >= 11 && lastTwo <= 14
      ? 'роботов'
      : last === 1
        ? 'робот'
        : last >= 2 && last <= 4
          ? 'робота'
          : 'роботов';
  return `${count} ${noun}`;
}

const statusLabel: Record<string, string> = {
  queued: 'В очереди',
  running: 'Убирает',
  paused: 'Пауза',
  blocked: 'Заблокирован',
  returning: 'Возвращается',
  completed: 'Завершена',
  cancelled: 'Отменена',
  failed: 'Ошибка',
};

const commandStatusLabel: Record<string, string> = {
  pending: 'создаётся',
  accepted: 'принята',
  executing: 'выполняется',
  unknown: 'уточняется',
};

export default function ResidentCleaningScreen() {
  const runtime = useMobileRuntime();
  const residentHome = useResidentHome();
  const [screenActive, setScreenActive] = useState(false);
  const catalog = useHomeCatalog({
    api: runtime.api,
    identity: runtime.identity,
    homeId: residentHome.homeId,
    active: screenActive,
  });
  const live = useLiveHome({
    api: runtime.api,
    identity: runtime.identity,
    homeId: residentHome.homeId,
    active: screenActive,
  });
  const command = useHomeCommand({
    api: runtime.api,
    identity: runtime.identity,
    homeId: residentHome.homeId,
  });
  const membership = residentHome.homes.data?.items.find(
    (item) => item.home.id === residentHome.homeId,
  )?.membership;
  const patterns = (catalog.data?.cleaningPatterns ?? []).filter((pattern) =>
    membership
      ? pattern.publishedForRoles.includes(membership.role) &&
        (!membership.scope.areaIds ||
          pattern.areaIds.every((areaId) => membership.scope.areaIds?.includes(areaId)))
      : false,
  );
  const robots = catalog.data?.devices.filter((device) => device.kind === 'cleaning_robot') ?? [];
  const runs = live.snapshot.data?.cleaningRuns ?? [];
  const submittedCommand = command.data?.command;
  const activeCommand = live.snapshot.data?.activeCommands.find(
    (item) => item.id === submittedCommand?.id,
  );

  useFocusEffect(
    useCallback(() => {
      setScreenActive(true);
      return () => setScreenActive(false);
    }, []),
  );

  const send = (intent: {
    kind: 'cleaning_control';
    action: 'start' | 'pause' | 'resume' | 'skip' | 'return' | 'cancel';
    patternId?: string;
    runId?: string;
  }) => {
    command.mutate({
      homeId: residentHome.homeId,
      idempotencyKey: nextCleaningKey(runtime.identity, intent.action),
      intent,
    });
  };
  const error = command.error instanceof ApiClientError ? command.error : undefined;

  return (
    <Screen>
      <Hero
        eyebrow={`${residentHome.homeId} · ${robotCountLabel(robots.length)}`}
        title="Уборка"
        subtitle="Комнатные и этажные паттерны, ограничения, два параллельных робота H01 и blocked-вариация H06."
      />
      {error ? <DataStateBanner kind="error" title={error.code} detail={error.message} /> : null}
      {command.isPending ? (
        <DataStateBanner kind="loading" title="Отправляем команду роботу" />
      ) : submittedCommand ? (
        <DataStateBanner
          kind="loading"
          title={
            activeCommand
              ? `Команда ${commandStatusLabel[activeCommand.status] ?? activeCommand.status}`
              : 'Команда завершена'
          }
          detail={
            activeCommand
              ? 'Ожидаем подтверждение робота через short polling.'
              : 'Фактический статус запуска обновлён в разделе «Запуски и роботы».'
          }
        />
      ) : null}

      <SectionTitle title="Запустить паттерн" />
      {patterns.length === 0 ? (
        <DataStateBanner
          kind="empty"
          title="Для этой роли нет опубликованных паттернов"
          detail="Guest не запускает уборку; child видит только безопасные presets."
        />
      ) : (
        <View style={styles.list}>
          {patterns.map((pattern) => (
            <Card key={pattern.id} style={styles.card}>
              <View style={styles.header}>
                <View style={styles.copy}>
                  <Text style={styles.title}>{pattern.name}</Text>
                  <Text style={styles.detail}>
                    {pattern.areaIds.length} зон · {pattern.mode.replaceAll('_', ' + ')}
                  </Text>
                </View>
                <StatusPill label={pattern.quiet ? 'Тихо' : 'Обычно'} tone="normal" />
              </View>
              <Text style={styles.constraints}>
                {pattern.petSafe ? 'Pet-safe' : 'Без животных'} · no-go зон:{' '}
                {pattern.noGoAreaIds.length}
                {pattern.mode.includes('wet') ? ' · влажная уборка без запретных зон' : ''}
              </Text>
              <ActionButton
                label="Запустить"
                testID={`cleaning-start-${pattern.id}`}
                disabled={command.isPending}
                onPress={() =>
                  send({ kind: 'cleaning_control', action: 'start', patternId: pattern.id })
                }
              />
            </Card>
          ))}
        </View>
      )}

      <SectionTitle title="Запуски и роботы" />
      {runs.length === 0 ? (
        <DataStateBanner kind="empty" title="Запусков пока нет" />
      ) : (
        <View style={styles.list}>
          {[...runs].reverse().map((run) => {
            const pattern = catalog.data?.cleaningPatterns.find(
              (item) => item.id === run.patternId,
            );
            const robot = robots.find((item) => item.id === run.robotDeviceId);
            const area = catalog.data?.areas.find((item) => item.id === run.currentAreaId);
            const active = ['running', 'paused', 'blocked', 'returning', 'queued'].includes(
              run.status,
            );
            return (
              <Card key={run.id} style={styles.card}>
                <View style={styles.header}>
                  <View style={styles.copy}>
                    <Text style={styles.title}>{pattern?.name ?? run.patternId}</Text>
                    <Text style={styles.detail}>{robot?.name ?? run.robotDeviceId}</Text>
                  </View>
                  <StatusPill
                    label={statusLabel[run.status] ?? run.status}
                    tone={
                      run.status === 'blocked' || run.status === 'failed'
                        ? 'critical'
                        : run.status === 'paused'
                          ? 'warning'
                          : 'normal'
                    }
                  />
                </View>
                <Text style={styles.constraints}>
                  Сейчас: {area?.name ?? 'док'} · завершено {run.completedAreaIds.length} ·
                  пропущено {run.skippedAreaIds.length}
                </Text>
                {run.blockedReason ? (
                  <DataStateBanner
                    kind="error"
                    title={`Причина: ${run.blockedReason}`}
                    detail="Closed door можно пропустить; maintenance требует сервиса."
                  />
                ) : null}
                {active ? (
                  <View style={styles.actions}>
                    {run.status === 'running' ? (
                      <ActionButton
                        label="Пауза"
                        testID={`cleaning-pause-${run.id}`}
                        variant="secondary"
                        onPress={() =>
                          send({ kind: 'cleaning_control', action: 'pause', runId: run.id })
                        }
                      />
                    ) : run.status === 'paused' ||
                      (run.status === 'blocked' && run.blockedReason !== 'maintenance') ? (
                      <ActionButton
                        label="Продолжить"
                        testID={`cleaning-resume-${run.id}`}
                        onPress={() =>
                          send({ kind: 'cleaning_control', action: 'resume', runId: run.id })
                        }
                      />
                    ) : null}
                    {run.status !== 'returning' && run.blockedReason !== 'maintenance' ? (
                      <ActionButton
                        label="Пропустить"
                        testID={`cleaning-skip-${run.id}`}
                        variant="quiet"
                        onPress={() =>
                          send({ kind: 'cleaning_control', action: 'skip', runId: run.id })
                        }
                      />
                    ) : null}
                    {run.status !== 'returning' ? (
                      <ActionButton
                        label="На базу"
                        testID={`cleaning-return-${run.id}`}
                        variant="secondary"
                        onPress={() =>
                          send({ kind: 'cleaning_control', action: 'return', runId: run.id })
                        }
                      />
                    ) : null}
                    <ActionButton
                      label="Отменить"
                      testID={`cleaning-cancel-${run.id}`}
                      variant="quiet"
                      onPress={() =>
                        send({ kind: 'cleaning_control', action: 'cancel', runId: run.id })
                      }
                    />
                  </View>
                ) : null}
              </Card>
            );
          })}
        </View>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  list: { gap: 10 },
  card: { gap: 12 },
  header: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  copy: { flex: 1 },
  title: { color: palette.ink, fontWeight: '800', fontSize: 16 },
  detail: { color: palette.muted, fontSize: 12, marginTop: 3 },
  constraints: { color: palette.muted, fontSize: 12, lineHeight: 18 },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
});
