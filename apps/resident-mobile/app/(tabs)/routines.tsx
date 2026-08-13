import { useCallback, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useFocusEffect } from 'expo-router';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { ApiClientError } from '@home/api-client';
import {
  mobileQueryKeys,
  useHomeCatalog,
  useHomeCommand,
  useLiveHome,
  useMobileRuntime,
  useResidentActivity,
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

let sceneCommandSequence = 0;

function nextSceneCommandKey(identity: string, sceneId: string, preview: boolean) {
  sceneCommandSequence += 1;
  return `${identity}-${sceneId}-${preview ? 'preview' : 'run'}-${sceneCommandSequence}`;
}

export default function ResidentRoutinesScreen() {
  const runtime = useMobileRuntime();
  const residentHome = useResidentHome();
  const queryClient = useQueryClient();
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
  const activity = useResidentActivity({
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
  const userSceneId = `scene-${residentHome.homeId.replace('home-', '')}-reading-user`;
  const membership = residentHome.homes.data?.items.find(
    (item) => item.home.id === residentHome.homeId,
  )?.membership;
  const canManage = membership?.role === 'adult' || membership?.role === 'supervisor';
  const visibleScenes = (catalog.data?.scenes ?? []).filter((scene) =>
    membership ? scene.publishedForRoles.includes(membership.role) : false,
  );
  const userScene = catalog.data?.scenes.find((scene) => scene.id === userSceneId);
  const userAutomationId = `automation-${residentHome.homeId.replace('home-', '')}-return-user`;
  const userAutomation = catalog.data?.automations.find(
    (automation) => automation.id === userAutomationId,
  );
  const saveScene = useMutation({
    mutationFn: async () => {
      const entities = (catalog.data?.entities ?? [])
        .filter((entity) => entity.writable && entity.capability === 'switch')
        .slice(0, 2);
      if (entities.length === 0) throw new Error('Нет доступных групп света');
      return runtime.api.upsertScene(residentHome.homeId, userSceneId, {
        expectedVersion: userScene?.version ?? 0,
        name: userScene ? 'Чтение · обновлено' : 'Чтение',
        steps: entities.map((entity) => ({
          entityId: entity.id,
          target: { kind: 'boolean' as const, value: true },
        })),
        publishedForRoles: ['adult', 'supervisor'],
        kind: 'lighting',
        previewSeconds: 15,
      });
    },
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({
          queryKey: mobileQueryKeys.catalog(runtime.identity, residentHome.homeId),
        }),
        queryClient.invalidateQueries({
          queryKey: mobileQueryKeys.activity(runtime.identity, residentHome.homeId),
        }),
      ]);
    },
  });
  const automation = useMutation({
    mutationFn: async (action: 'save' | 'toggle' | 'delete') => {
      if (action === 'delete') {
        if (!userAutomation) throw new Error('Автоматизация уже удалена');
        return runtime.api.deleteAutomation(
          residentHome.homeId,
          userAutomation.id,
          userAutomation.version,
        );
      }
      const entity = catalog.data?.entities.find(
        (candidate) => candidate.writable && candidate.capability === 'switch',
      );
      if (!entity) throw new Error('Нет доступной группы света');
      return runtime.api.upsertAutomation(residentHome.homeId, userAutomationId, {
        expectedVersion: userAutomation?.version ?? 0,
        name: 'Возвращение домой',
        enabled: action === 'toggle' ? !userAutomation?.enabled : (userAutomation?.enabled ?? true),
        trigger: { kind: 'mode', mode: 'home' },
        conditions: [],
        actions: [{ entityId: entity.id, target: { kind: 'boolean', value: true } }],
        priority: 80,
        summary: 'Когда дом переходит в режим «Дома», включает входной свет.',
      });
    },
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({
          queryKey: mobileQueryKeys.catalog(runtime.identity, residentHome.homeId),
        }),
        queryClient.invalidateQueries({
          queryKey: mobileQueryKeys.activity(runtime.identity, residentHome.homeId),
        }),
      ]);
    },
  });

  useFocusEffect(
    useCallback(() => {
      setScreenActive(true);
      return () => setScreenActive(false);
    }, []),
  );

  const runScene = (sceneId: string, preview: boolean) => {
    command.mutate({
      homeId: residentHome.homeId,
      idempotencyKey: nextSceneCommandKey(runtime.identity, sceneId, preview),
      intent: { kind: 'run_scene', sceneId, preview },
    });
  };
  const error =
    saveScene.error instanceof ApiClientError
      ? saveScene.error
      : command.error instanceof ApiClientError
        ? command.error
        : automation.error instanceof ApiClientError
          ? automation.error
          : undefined;

  return (
    <Screen>
      <Hero
        eyebrow={`${residentHome.homeId} · сцены`}
        title="Световые паттерны"
        subtitle="Preview не меняет actual state; запуск подтверждается телеметрией и попадает в журнал."
      />
      <ActionButton
        label={userScene ? 'Обновить паттерн «Чтение»' : 'Создать паттерн «Чтение»'}
        disabled={saveScene.isPending || !canManage}
        onPress={() => saveScene.mutate()}
      />
      {!canManage ? (
        <DataStateBanner
          kind="stale"
          title="Редактирование недоступно"
          detail="Child/guest запускают только опубликованные для них паттерны."
        />
      ) : null}
      {error ? <DataStateBanner kind="error" title={error.code} detail={error.message} /> : null}
      {saveScene.error && !error ? (
        <DataStateBanner
          kind="error"
          title="Не удалось сохранить"
          detail={saveScene.error.message}
        />
      ) : null}
      {saveScene.data ? (
        <DataStateBanner
          kind="stale"
          title={`Сохранена версия ${saveScene.data.scene.version}`}
          detail="Повтор с устаревшим expectedVersion вернёт VERSION_CONFLICT."
        />
      ) : null}

      <SectionTitle title="Доступные паттерны" />
      {catalog.isPending ? (
        <DataStateBanner kind="loading" title="Загружаем сцены" />
      ) : visibleScenes.length === 0 ? (
        <DataStateBanner kind="empty" title="Паттернов пока нет" />
      ) : (
        <View style={styles.list}>
          {visibleScenes.map((scene) => (
            <Card key={scene.id} style={styles.sceneCard}>
              <View style={styles.row}>
                <View style={styles.symbol}>
                  <Text style={styles.symbolText}>✦</Text>
                </View>
                <View style={styles.copy}>
                  <Text style={styles.title}>{scene.name}</Text>
                  <Text style={styles.detail}>
                    {scene.steps.length} действий · v{scene.version} · preview{' '}
                    {scene.previewSeconds}с
                  </Text>
                </View>
                <StatusPill label="Готов" tone="normal" />
              </View>
              <View style={styles.actions}>
                <ActionButton
                  label="Preview"
                  variant="secondary"
                  onPress={() => runScene(scene.id, true)}
                />
                <ActionButton label="Запустить" onPress={() => runScene(scene.id, false)} />
              </View>
            </Card>
          ))}
        </View>
      )}

      <SectionTitle title="Автоматизации" />
      <Card style={styles.sceneCard}>
        <View style={styles.row}>
          <View style={styles.symbol}>
            <Text style={styles.symbolText}>↯</Text>
          </View>
          <View style={styles.copy}>
            <Text style={styles.title}>{userAutomation?.name ?? 'Возвращение домой'}</Text>
            <Text style={styles.detail}>
              {userAutomation?.summary ?? 'Mode Дома → входной свет'} · priority{' '}
              {userAutomation?.priority ?? 80}
            </Text>
          </View>
          <StatusPill
            label={userAutomation?.enabled ? 'Включена' : userAutomation ? 'Выключена' : 'Новая'}
            tone={userAutomation?.enabled ? 'normal' : 'warning'}
          />
        </View>
        <DataStateBanner
          kind="stale"
          title="Конфликт разрешается приоритетом"
          detail="Если несколько правил меняют один свет, priority 80 побеждает «Ночной маршрут» priority 50; объяснение остаётся в журнале."
        />
        <View style={styles.actions}>
          <ActionButton
            label={userAutomation ? 'Сохранить новую версию' : 'Создать правило'}
            disabled={automation.isPending || !canManage}
            onPress={() => automation.mutate('save')}
          />
          {userAutomation && canManage ? (
            <>
              <ActionButton
                label={userAutomation.enabled ? 'Выключить' : 'Включить'}
                variant="secondary"
                onPress={() => automation.mutate('toggle')}
              />
              <ActionButton
                label="Удалить"
                variant="quiet"
                onPress={() => automation.mutate('delete')}
              />
            </>
          ) : null}
        </View>
      </Card>
      {automation.error && !error ? (
        <DataStateBanner
          kind="error"
          title="Автоматизация не сохранена"
          detail={automation.error.message}
        />
      ) : null}
      <View style={styles.list}>
        {catalog.data?.automations
          .filter((item) => item.id !== userAutomationId)
          .map((item) => (
            <Card key={item.id} style={styles.journalRow}>
              <View style={styles.copy}>
                <Text style={styles.title}>{item.name}</Text>
                <Text style={styles.detail}>
                  {item.summary} · priority {item.priority}
                </Text>
              </View>
              <StatusPill
                label={item.enabled ? 'Включена' : 'Выключена'}
                tone={item.enabled ? 'normal' : 'warning'}
              />
            </Card>
          ))}
      </View>

      <SectionTitle title="Состояние команд" />
      {command.isPending ? <DataStateBanner kind="loading" title="Sending…" /> : null}
      {command.data ? (
        <DataStateBanner
          kind="stale"
          title={`${command.data.command.status}: ${command.data.command.intent.kind}`}
          detail="accepted ещё не означает confirmed; actual state приходит polling."
        />
      ) : null}
      {live.snapshot.data?.activeCommands.map((item) => (
        <Card key={item.id}>
          <Text style={styles.title}>{item.intent.kind}</Text>
          <Text style={styles.detail}>
            {item.status} · revision {item.revision}
          </Text>
        </Card>
      ))}

      <SectionTitle title="Журнал дома" />
      {activity.data?.items.length ? (
        <View style={styles.list}>
          {[...activity.data.items]
            .reverse()
            .slice(0, 12)
            .map((item) => (
              <Card key={item.id} style={styles.journalRow}>
                <View style={styles.copy}>
                  <Text style={styles.title}>{item.action}</Text>
                  <Text style={styles.detail}>
                    {item.actor === 'you' ? 'Вы' : 'Домочадец'} ·{' '}
                    {new Date(item.occurredAt).toLocaleTimeString('ru-RU')}
                  </Text>
                </View>
                <StatusPill
                  label={item.outcome}
                  tone={
                    item.outcome === 'allowed'
                      ? 'normal'
                      : item.outcome === 'partial'
                        ? 'warning'
                        : 'critical'
                  }
                />
              </Card>
            ))}
        </View>
      ) : (
        <DataStateBanner kind="empty" title="Действий в этой сессии ещё нет" />
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  list: { gap: 10 },
  sceneCard: { gap: 14 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  symbol: {
    width: 44,
    height: 44,
    borderRadius: 15,
    backgroundColor: palette.mint,
    alignItems: 'center',
    justifyContent: 'center',
  },
  symbolText: { color: palette.forest, fontSize: 20 },
  copy: { flex: 1 },
  title: { color: palette.ink, fontSize: 16, fontWeight: '800' },
  detail: { color: palette.muted, fontSize: 12, marginTop: 3 },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  journalRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
});
