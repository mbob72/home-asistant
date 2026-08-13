import { useCallback, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useFocusEffect } from 'expo-router';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { ApiClientError } from '@home/api-client';
import {
  mobileQueryKeys,
  useHomeCatalog,
  useHomeCommand,
  useLiveHome,
  useMobileRuntime,
  usePersistedString,
  useResidentSupport,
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

const identities = [
  ['supervisor', 'user-h01-supervisor'],
  ['adult', 'user-h01-adult'],
  ['child', 'user-h01-child'],
  ['guest', 'user-h01-guest'],
  ['safety H04', 'user-h04-supervisor'],
] as const;

let settingsCommandSequence = 0;

function nextSettingsKey(identity: string, kind: string) {
  settingsCommandSequence += 1;
  return `${identity}-${kind}-${settingsCommandSequence}`;
}

function errorBanner(error: Error | null) {
  if (!error) return null;
  return (
    <DataStateBanner
      kind="error"
      title={error instanceof ApiClientError ? error.code : 'Ошибка'}
      detail={error.message}
    />
  );
}

export default function ResidentSettingsScreen() {
  const runtime = useMobileRuntime();
  const residentHome = useResidentHome();
  const queryClient = useQueryClient();
  const [screenActive, setScreenActive] = useState(false);
  const notifications = usePersistedString('resident-notifications', 'critical');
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
  const support = useResidentSupport({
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
  const isAdult = membership?.role === 'adult' || membership?.role === 'supervisor';
  const snapshot = live.snapshot.data;
  const climateEntities = (catalog.data?.entities ?? []).filter(
    (entity) =>
      entity.capability === 'temperature' &&
      entity.writable &&
      (!scopedAreaIds || (entity.areaId ? scopedAreaIds.includes(entity.areaId) : false)),
  );
  const securityEntities = (catalog.data?.entities ?? []).filter(
    (entity) => entity.capability === 'lock' && entity.writable && isAdult,
  );
  const safetyEntities = (catalog.data?.entities ?? []).filter((entity) =>
    ['leak', 'smoke', 'gas', 'alarm'].includes(entity.capability),
  );
  const stateForCapability = (capability: 'co2' | 'humidity') =>
    snapshot?.states.find(
      (state) =>
        catalog.data?.entities.find((entity) => entity.id === state.entityId)?.capability ===
        capability,
    );
  const co2 = stateForCapability('co2');
  const humidity = stateForCapability('humidity');
  const openWindow = snapshot?.states.some(
    (state) =>
      state.reported.kind === 'boolean' &&
      state.reported.value &&
      catalog.data?.entities.find((entity) => entity.id === state.entityId)?.capability ===
        'contact',
  );
  const power = snapshot?.states
    .filter((state) => state.reported.kind === 'number' && state.reported.unit === 'W')
    .reduce((sum, state) => sum + (state.reported.kind === 'number' ? state.reported.value : 0), 0);
  const energy = snapshot?.states
    .filter((state) => state.reported.kind === 'number' && state.reported.unit === 'kWh')
    .reduce((sum, state) => sum + (state.reported.kind === 'number' ? state.reported.value : 0), 0);
  const incident = snapshot?.incidents[0];
  const evChargers =
    catalog.data?.devices.filter((device) => device.kind === 'ev_charger').length ?? 0;
  const waterValves = catalog.data?.devices.filter((device) => device.kind === 'valve').length ?? 0;

  const refreshSupport = async () => {
    await Promise.all([
      queryClient.invalidateQueries({
        queryKey: mobileQueryKeys.support(runtime.identity, residentHome.homeId),
      }),
      queryClient.invalidateQueries({
        queryKey: mobileQueryKeys.activity(runtime.identity, residentHome.homeId),
      }),
    ]);
  };
  const serviceRequest = useMutation({
    mutationFn: () =>
      runtime.api.createServiceRequest(residentHome.homeId, {
        category: 'other',
        summary: 'Проверить систему дома по обращению жителя',
      }),
    onSuccess: refreshSupport,
  });
  const grant = useMutation({
    mutationFn: () =>
      runtime.api.createServiceGrant(residentHome.homeId, {
        purpose: 'Удалённая диагностика по обращению',
        permissions: ['telemetry.read', 'diagnostics.run'],
        validFrom: '2026-08-13T12:00:00.000+00:00',
        validUntil: '2026-08-14T12:00:00.000+00:00',
      }),
    onSuccess: refreshSupport,
  });
  const revoke = useMutation({
    mutationFn: (grantId: string) => runtime.api.revokeServiceGrant(residentHome.homeId, grantId),
    onSuccess: refreshSupport,
  });
  const acknowledge = useMutation({
    mutationFn: (incidentId: string) =>
      runtime.api.acknowledgeIncident(residentHome.homeId, incidentId),
    onSuccess: async () => {
      await queryClient.invalidateQueries({
        queryKey: mobileQueryKeys.activity(runtime.identity, residentHome.homeId),
      });
    },
  });

  useFocusEffect(
    useCallback(() => {
      setScreenActive(true);
      return () => setScreenActive(false);
    }, []),
  );

  const setMode = (mode: 'home' | 'away' | 'night' | 'vacation') =>
    command.mutate({
      homeId: residentHome.homeId,
      idempotencyKey: nextSettingsKey(runtime.identity, `mode-${mode}`),
      intent: { kind: 'set_home_mode', mode },
    });
  const setTemperature = (entityId: string, value: number) =>
    command.mutate({
      homeId: residentHome.homeId,
      idempotencyKey: nextSettingsKey(runtime.identity, 'temperature'),
      intent: { kind: 'set_entity', entityId, target: { kind: 'number', value, unit: '°C' } },
    });
  const setLock = (entityId: string, locked: boolean) =>
    command.mutate({
      homeId: residentHome.homeId,
      idempotencyKey: nextSettingsKey(runtime.identity, locked ? 'arm' : 'disarm'),
      intent: {
        kind: 'set_entity',
        entityId,
        target: {
          kind: 'enum',
          value: locked ? 'locked' : 'unlocked',
          options: ['locked', 'unlocked', 'jammed'],
        },
      },
    });

  return (
    <Screen>
      <Hero
        eyebrow={`${residentHome.homeId} · ${membership?.role ?? 'resident'}`}
        title="Дом и доступ"
        subtitle="Режимы, климат, безопасность, ресурсы, сервис и privacy-настройки."
      />

      <SectionTitle title="Режим дома" />
      <Card style={styles.card}>
        <View style={styles.actions}>
          {(['home', 'away', 'night', 'vacation'] as const).map((mode) => (
            <ActionButton
              key={mode}
              testID={`home-mode-${mode}`}
              label={{ home: 'Дома', away: 'Ушли', night: 'Ночь', vacation: 'Отпуск' }[mode]}
              variant={snapshot?.mode === mode ? 'primary' : 'secondary'}
              disabled={!isAdult}
              onPress={() => setMode(mode)}
            />
          ))}
        </View>
        <Text style={styles.description}>
          Primary mode: {snapshot?.mode ?? '—'}. Guest/service/cleaning/emergency — независимые
          overlays; активные: {snapshot?.overlays.join(', ') || 'нет'}.
        </Text>
        {!isAdult ? (
          <DataStateBanner kind="stale" title="Основной режим меняют adult/supervisor" />
        ) : null}
      </Card>
      {errorBanner(command.error)}

      <SectionTitle title="Климат и воздух" />
      <View style={styles.metrics}>
        <Metric
          label="CO₂"
          value={co2?.reported.kind === 'number' ? `${co2.reported.value} ppm` : '—'}
          detail="вентиляция и freshness"
        />
        <Metric
          label="Влажность"
          value={humidity?.reported.kind === 'number' ? `${humidity.reported.value}%` : '—'}
          detail="комфорт помещения"
        />
      </View>
      {openWindow ? (
        <DataStateBanner
          kind="stale"
          title="Окно открыто"
          detail="Нагрев ограничен open-window interlock."
        />
      ) : null}
      {climateEntities.slice(0, 3).map((entity) => {
        const state = snapshot?.states.find((item) => item.entityId === entity.id);
        return (
          <Card key={entity.id} style={styles.card}>
            <View style={styles.row}>
              <View style={styles.copy}>
                <Text style={styles.title}>{entity.name}</Text>
                <Text style={styles.description}>
                  actual {state?.reported.kind === 'number' ? `${state.reported.value}°C` : '—'}
                  {state?.desired?.kind === 'number' ? ` · desired ${state.desired.value}°C` : ''}
                </Text>
              </View>
              <StatusPill
                label={state?.quality ?? 'stale'}
                tone={state?.quality === 'good' ? 'normal' : 'warning'}
              />
            </View>
            <View style={styles.actions}>
              {[20, 22, 24].map((value) => (
                <ActionButton
                  key={value}
                  testID={`climate-${entity.id}-${value}`}
                  label={`${value}°`}
                  variant="secondary"
                  onPress={() => setTemperature(entity.id, value)}
                />
              ))}
            </View>
          </Card>
        );
      })}

      <SectionTitle title="Присутствие и privacy" />
      <Card style={styles.card}>
        <Text style={styles.title}>
          {membership?.role === 'adult' || membership?.role === 'supervisor'
            ? 'Доступен агрегированный статус домочадцев'
            : 'Доступен только собственный статус'}
        </Text>
        <Text style={styles.description}>
          История перемещений и camera stream не собираются. Child/guest не видят чужой журнал;
          service получает данные только по активному grant.
        </Text>
      </Card>

      <SectionTitle title="Безопасность" />
      <Card style={styles.card}>
        <View style={styles.row}>
          <View style={styles.copy}>
            <Text style={styles.title}>{incident?.title ?? 'Аварий нет'}</Text>
            <Text style={styles.description}>
              {incident?.residentSummary ?? 'Все контуры в норме.'}
            </Text>
          </View>
          <StatusPill label={incident?.status ?? 'normal'} tone={incident ? 'warning' : 'normal'} />
        </View>
        {incident ? (
          <ActionButton
            label="Я увидел уведомление"
            testID={`incident-acknowledge-${incident.id}`}
            onPress={() => acknowledge.mutate(incident.id)}
          />
        ) : null}
        {acknowledge.data ? (
          <DataStateBanner
            kind="stale"
            title="Получение подтверждено"
            detail={`Incident остался ${acknowledge.data.incidentStatus}: acknowledgement не означает resolution.`}
          />
        ) : null}
        <Text style={styles.description}>
          Safety entities: {safetyEntities.length}. Leak/smoke/gas показываются отдельно от статуса
          incident; сервисное resolution выполняет только техническая служба.
        </Text>
      </Card>
      {errorBanner(acknowledge.error)}
      {securityEntities.slice(0, 2).map((entity) => {
        const state = snapshot?.states.find((item) => item.entityId === entity.id);
        return (
          <Card key={entity.id} style={styles.card}>
            <View style={styles.row}>
              <View style={styles.copy}>
                <Text style={styles.title}>{entity.name}</Text>
                <Text style={styles.description}>
                  Периметр: {state?.reported.kind === 'enum' ? state.reported.value : '—'}
                </Text>
              </View>
              <StatusPill label="Фактическое состояние" tone="info" />
            </View>
            <View style={styles.actions}>
              <ActionButton
                label="На охрану"
                testID={`security-lock-${entity.id}`}
                onPress={() => setLock(entity.id, true)}
              />
              <ActionButton
                label="Снять"
                testID={`security-unlock-${entity.id}`}
                variant="secondary"
                onPress={() => setLock(entity.id, false)}
              />
            </View>
          </Card>
        );
      })}

      <SectionTitle title="Ресурсы" />
      <View style={styles.metrics}>
        <Metric
          label="Мощность"
          value={power === undefined ? '—' : `${Math.round(power)} W`}
          detail="сумма доступных meters"
        />
        <Metric
          label="Энергия"
          value={energy === undefined ? '—' : `${energy.toFixed(1)} kWh`}
          detail="демонстрационный итог"
        />
        <Metric label="EV" value={String(evChargers)} detail="зарядных устройств" />
        <Metric label="Вода" value={String(waterValves)} detail="управляемых клапанов" />
      </View>

      <SectionTitle title="Сервис" />
      <Card style={styles.card}>
        <View style={styles.row}>
          <View style={styles.copy}>
            <Text style={styles.title}>Home Care</Text>
            <Text style={styles.description}>
              Контракт {support.data?.contractActive ? 'активен' : 'неактивен'} · статус{' '}
              {support.data?.serviceStatus ?? 'загрузка'}
            </Text>
          </View>
          <StatusPill label={`${support.data?.requests.length ?? 0} обращений`} tone="info" />
        </View>
        {isAdult ? (
          <ActionButton
            label="Создать обращение"
            testID="service-request-create"
            onPress={() => serviceRequest.mutate()}
          />
        ) : (
          <DataStateBanner kind="stale" title="Обращения создают adult/supervisor" />
        )}
        {serviceRequest.data ? (
          <DataStateBanner
            kind="stale"
            title={`Обращение ${serviceRequest.data.request.status}`}
            detail={serviceRequest.data.request.id}
          />
        ) : null}
      </Card>
      {errorBanner(support.error)}
      {errorBanner(serviceRequest.error)}

      <SectionTitle title="Временный доступ сервиса" />
      {support.data?.grants.map((item) => (
        <Card key={item.id} style={styles.card}>
          <View style={styles.row}>
            <View style={styles.copy}>
              <Text style={styles.title}>{item.purpose}</Text>
              <Text style={styles.description}>{item.permissions.join(' · ')}</Text>
            </View>
            <StatusPill
              label={item.revokedAt ? 'Отозван' : 'Активен'}
              tone={item.revokedAt ? 'offline' : 'normal'}
            />
          </View>
          {membership?.role === 'supervisor' && !item.revokedAt ? (
            <ActionButton
              label="Отозвать доступ"
              testID={`service-grant-revoke-${item.id}`}
              variant="quiet"
              onPress={() => revoke.mutate(item.id)}
            />
          ) : null}
        </Card>
      ))}
      {membership?.role === 'supervisor' ? (
        <ActionButton
          label="Дать доступ на 24 часа"
          testID="service-grant-create"
          onPress={() => grant.mutate()}
        />
      ) : (
        <DataStateBanner kind="stale" title="Grant создаёт только supervisor" />
      )}
      {errorBanner(grant.error ?? revoke.error)}

      <SectionTitle title="Уведомления" />
      <Card style={styles.card}>
        <View style={styles.actions}>
          {(['critical', 'all'] as const).map((value) => (
            <ActionButton
              key={value}
              testID={`notifications-${value}`}
              label={value === 'critical' ? 'Только важные' : 'Все события'}
              variant={notifications.value === value ? 'primary' : 'secondary'}
              onPress={() => notifications.setValue(value)}
            />
          ))}
        </View>
        <Text style={styles.description}>
          Preference локальная; аварийные safety-события отключить нельзя.
        </Text>
      </Card>

      <SectionTitle title="Демонстрационная роль" />
      <Card>
        <View style={styles.roles}>
          {identities.map(([label, candidate]) => (
            <Pressable
              key={candidate}
              testID={`identity-${candidate}`}
              accessibilityRole="button"
              accessibilityState={{ selected: runtime.identity === candidate }}
              onPress={() => void runtime.setIdentity(candidate)}
              style={[styles.role, runtime.identity === candidate && styles.roleSelected]}
            >
              <Text
                style={[styles.roleText, runtime.identity === candidate && styles.roleTextSelected]}
              >
                {label}
              </Text>
            </Pressable>
          ))}
        </View>
        <View style={styles.persisted}>
          <StatusPill
            label={runtime.identityHydrated ? 'Identity в SecureStore' : 'Загрузка identity'}
            tone="info"
          />
        </View>
      </Card>
      <Card>
        <Text style={styles.description}>
          Данные синтетические. API: {runtime.apiBaseUrl}. При смене identity server-state cache
          очищается, а backend повторно проверяет роль и scope.
        </Text>
      </Card>
    </Screen>
  );
}

const styles = StyleSheet.create({
  card: { gap: 12 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  copy: { flex: 1 },
  title: { color: palette.ink, fontWeight: '800', fontSize: 15 },
  description: { color: palette.muted, fontSize: 12, lineHeight: 18 },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  metrics: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  roles: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  role: {
    borderWidth: 1,
    borderColor: palette.line,
    borderRadius: 99,
    paddingVertical: 10,
    paddingHorizontal: 14,
  },
  roleSelected: { backgroundColor: palette.forest, borderColor: palette.forest },
  roleText: { color: palette.muted, fontWeight: '700', textTransform: 'capitalize' },
  roleTextSelected: { color: '#FFFFFF' },
  persisted: { marginTop: 16 },
});
