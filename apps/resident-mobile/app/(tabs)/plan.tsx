import { useCallback, useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useFocusEffect } from 'expo-router';
import { ApiClientError } from '@home/api-client';
import { InteractiveFloorPlan, type FloorDevice, type FloorRoom } from '@home/floor-plan';
import {
  useHomeCatalog,
  useHomeCommand,
  useHomePlan,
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

function stateLabel(value: unknown): string {
  if (!value || typeof value !== 'object' || !('kind' in value)) return 'нет данных';
  const state = value as { kind: string; value: string | number | boolean; unit?: string };
  if (state.kind === 'boolean') return state.value ? 'Включено' : 'Выключено';
  return `${state.value}${state.unit ? ` ${state.unit}` : ''}`;
}

let planCommandSequence = 0;

function nextPlanCommandKey(identity: string, entityId: string) {
  planCommandSequence += 1;
  return `${identity}-${entityId}-${planCommandSequence}`;
}

export default function ResidentPlanScreen() {
  const runtime = useMobileRuntime();
  const residentHome = useResidentHome();
  const [screenActive, setScreenActive] = useState(false);
  const [requestedFloorId, setRequestedFloorId] = useState('');
  const [requestedAreaId, setRequestedAreaId] = useState('');
  const catalog = useHomeCatalog({
    api: runtime.api,
    identity: runtime.identity,
    homeId: residentHome.homeId,
    active: screenActive,
  });
  const floorId = catalog.data?.floors.some((floor) => floor.id === requestedFloorId)
    ? requestedFloorId
    : (catalog.data?.floors[0]?.id ?? '');
  const plan = useHomePlan({
    api: runtime.api,
    identity: runtime.identity,
    homeId: residentHome.homeId,
    floorId,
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
  const scopedAreaIds = membership?.scope.areaIds;
  const visiblePlanAreas = (plan.data?.plan.areas ?? []).filter(
    (area) => !scopedAreaIds || scopedAreaIds.includes(area.areaId),
  );

  useFocusEffect(
    useCallback(() => {
      setScreenActive(true);
      return () => setScreenActive(false);
    }, []),
  );

  const selectedAreaId = visiblePlanAreas.some((area) => area.areaId === requestedAreaId)
    ? requestedAreaId
    : (visiblePlanAreas[0]?.areaId ?? '');

  const rooms = useMemo<FloorRoom[]>(
    () =>
      visiblePlanAreas.map((area) => {
        const metadata = catalog.data?.areas.find((candidate) => candidate.id === area.areaId);
        const [first, ...rest] = area.polygon;
        const path = first
          ? `M${first.x} ${first.y} ${rest.map((point) => `L${point.x} ${point.y}`).join(' ')} Z`
          : '';
        return {
          id: area.areaId,
          name: metadata?.name ?? area.areaId,
          path,
          labelX: area.labelPoint.x,
          labelY: area.labelPoint.y,
        };
      }),
    [catalog.data?.areas, visiblePlanAreas],
  );
  const devices = useMemo<FloorDevice[]>(
    () =>
      (plan.data?.plan.devicePlacements ?? [])
        .filter(
          (placement) =>
            placement.areaId && (!scopedAreaIds || scopedAreaIds.includes(placement.areaId)),
        )
        .map((placement) => {
          const metadata = catalog.data?.devices.find((device) => device.id === placement.deviceId);
          const kind: FloorDevice['kind'] =
            metadata?.kind === 'cleaning_robot'
              ? 'cleaning'
              : metadata?.kind === 'climate' || metadata?.kind === 'sensor'
                ? 'climate'
                : metadata?.kind === 'safety'
                  ? 'incident'
                  : 'light';
          return {
            id: placement.deviceId,
            roomId: placement.areaId!,
            kind,
            x: placement.point.x,
            y: placement.point.y,
          };
        }),
    [catalog.data?.devices, plan.data?.plan.devicePlacements, scopedAreaIds],
  );
  const selectedArea = catalog.data?.areas.find((area) => area.id === selectedAreaId);
  const writableEntities = (catalog.data?.entities ?? []).filter(
    (entity) =>
      entity.areaId === selectedAreaId &&
      entity.writable &&
      ['switch', 'brightness', 'color_temperature', 'position'].includes(entity.capability),
  );

  const send = (
    entityId: string,
    target: { kind: 'boolean'; value: boolean } | { kind: 'number'; value: number; unit?: string },
  ) => {
    command.mutate({
      homeId: residentHome.homeId,
      idempotencyKey: nextPlanCommandKey(runtime.identity, entityId),
      intent: { kind: 'set_entity', entityId, target },
    });
  };

  const commandError = command.error instanceof ApiClientError ? command.error : undefined;

  return (
    <Screen>
      <Hero
        eyebrow={residentHome.homeId}
        title="Помещения"
        subtitle="План и список используют один selected area; команды подтверждаются actual telemetry."
      />
      <View accessibilityLabel="Выбор этажа" style={styles.chips}>
        {catalog.data?.floors.map((floor) => (
          <Pressable
            accessibilityRole="button"
            accessibilityState={{ selected: floor.id === floorId }}
            key={floor.id}
            onPress={() => setRequestedFloorId(floor.id)}
            style={[styles.chip, floor.id === floorId && styles.chipSelected]}
          >
            <Text style={floor.id === floorId ? styles.chipTextSelected : styles.chipText}>
              {floor.name}
            </Text>
          </Pressable>
        ))}
      </View>
      {catalog.isError || plan.isError ? (
        <DataStateBanner kind="error" title="Не удалось загрузить catalog/plan" />
      ) : !plan.data ? (
        <DataStateBanner kind="loading" title="Готовим план" />
      ) : (
        <InteractiveFloorPlan
          devices={devices}
          floorLabel={catalog.data?.floors.find((floor) => floor.id === floorId)?.name}
          rooms={rooms}
          selectedRoomId={selectedAreaId}
          onSelectRoom={setRequestedAreaId}
        />
      )}

      <Card style={styles.roomCard}>
        <View>
          <Text style={styles.roomName}>{selectedArea?.name ?? 'Помещение'}</Text>
          <Text style={styles.roomDetails}>
            {writableEntities.length} доступных управляющих entities
          </Text>
        </View>
        <StatusPill
          label={live.snapshot.data ? `revision ${live.snapshot.data.revision}` : 'Нет snapshot'}
          tone={live.changes.isError ? 'warning' : 'normal'}
        />
      </Card>

      <SectionTitle title="Устройства помещения" />
      {writableEntities.length === 0 ? (
        <DataStateBanner kind="empty" title="Нет управляемых устройств" />
      ) : (
        <View style={styles.entityList}>
          {writableEntities.slice(0, 8).map((entity) => {
            const state = live.snapshot.data?.states.find((item) => item.entityId === entity.id);
            return (
              <Card key={entity.id} style={styles.entityCard}>
                <View style={styles.entityHeader}>
                  <View style={styles.entityCopy}>
                    <Text style={styles.entityTitle}>{entity.name}</Text>
                    <Text style={styles.entityDetail}>
                      actual: {stateLabel(state?.reported)}
                      {state?.desired ? ` · desired: ${stateLabel(state.desired)}` : ''}
                    </Text>
                  </View>
                  <StatusPill
                    label={state?.quality ?? 'stale'}
                    tone={state?.quality === 'good' ? 'normal' : 'warning'}
                  />
                </View>
                <View style={styles.controls}>
                  {entity.capability === 'switch' ? (
                    <>
                      <ActionButton
                        label="Включить"
                        onPress={() => send(entity.id, { kind: 'boolean', value: true })}
                      />
                      <ActionButton
                        label="Выключить"
                        variant="secondary"
                        onPress={() => send(entity.id, { kind: 'boolean', value: false })}
                      />
                    </>
                  ) : entity.capability === 'brightness' ? (
                    <>
                      <ActionButton
                        label="40%"
                        onPress={() => send(entity.id, { kind: 'number', value: 40, unit: '%' })}
                      />
                      <ActionButton
                        label="80%"
                        variant="secondary"
                        onPress={() => send(entity.id, { kind: 'number', value: 80, unit: '%' })}
                      />
                    </>
                  ) : entity.capability === 'color_temperature' ? (
                    <>
                      <ActionButton
                        label="Тёплый"
                        onPress={() => send(entity.id, { kind: 'number', value: 2700, unit: 'K' })}
                      />
                      <ActionButton
                        label="Рабочий"
                        variant="secondary"
                        onPress={() => send(entity.id, { kind: 'number', value: 4500, unit: 'K' })}
                      />
                    </>
                  ) : (
                    <>
                      <ActionButton
                        label="Открыть"
                        onPress={() => send(entity.id, { kind: 'number', value: 100, unit: '%' })}
                      />
                      <ActionButton
                        label="Закрыть"
                        variant="secondary"
                        onPress={() => send(entity.id, { kind: 'number', value: 0, unit: '%' })}
                      />
                    </>
                  )}
                </View>
              </Card>
            );
          })}
        </View>
      )}
      {command.isPending ? <DataStateBanner kind="loading" title="Отправляем команду" /> : null}
      {command.data ? (
        <DataStateBanner
          kind="stale"
          title={`Команда ${command.data.command.status}`}
          detail="Ожидаем actual state через short polling."
        />
      ) : null}
      {commandError ? (
        <DataStateBanner kind="error" title={commandError.code} detail={commandError.message} />
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: { borderWidth: 1, borderColor: palette.line, borderRadius: 99, padding: 10 },
  chipSelected: { backgroundColor: palette.forest, borderColor: palette.forest },
  chipText: { color: palette.muted, fontWeight: '700' },
  chipTextSelected: { color: '#FFFFFF', fontWeight: '700' },
  roomCard: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  roomName: { color: palette.ink, fontSize: 18, fontWeight: '800' },
  roomDetails: { color: palette.muted, fontSize: 12, marginTop: 4 },
  entityList: { gap: 10 },
  entityCard: { gap: 14 },
  entityHeader: { flexDirection: 'row', gap: 8, alignItems: 'center' },
  entityCopy: { flex: 1 },
  entityTitle: { color: palette.ink, fontWeight: '800' },
  entityDetail: { color: palette.muted, marginTop: 4, fontSize: 11 },
  controls: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
});
