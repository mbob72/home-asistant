import { useCallback, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useFocusEffect } from 'expo-router';
import { statusPriority, type OperationalStatus } from '@home/domain';
import { useMobileRuntime, useServicePortfolio } from '@home/mobile-foundation';
import {
  Card,
  DataStateBanner,
  Hero,
  Metric,
  Screen,
  SectionTitle,
  StatusPill,
  palette,
} from '@home/ui-kit';

const statusLabel: Record<OperationalStatus, string> = {
  normal: 'Штатно',
  warning: 'Внимание',
  major: 'Серьёзно',
  critical: 'Критично',
  offline: 'Нет связи',
};

export default function PortfolioScreen() {
  const [screenActive, setScreenActive] = useState(false);
  const runtime = useMobileRuntime();
  const portfolio = useServicePortfolio({
    api: runtime.api,
    identity: runtime.identity,
    active: screenActive && runtime.identityHydrated,
  });
  const sites = [...(portfolio.data?.sites ?? [])].sort(
    (left, right) => statusPriority[left.status] - statusPriority[right.status],
  );

  useFocusEffect(
    useCallback(() => {
      setScreenActive(true);
      return () => setScreenActive(false);
    }, []),
  );

  return (
    <Screen>
      <Hero
        eyebrow="Смена · Центральная служба"
        title={`${sites.length || '—'} объектов`}
        subtitle="Критические события и риск нарушения SLA подняты выше обычных предупреждений."
      />
      <View style={styles.freshRow}>
        <StatusPill label="На смене" tone="normal" />
        <Text style={styles.freshText} testID="technician-polling-state">
          {!screenActive
            ? 'Polling paused'
            : !runtime.online
              ? 'Офлайн · сохранённый portfolio'
              : portfolio.isError
                ? 'Backend недоступен'
                : portfolio.dataUpdatedAt
                  ? `Обновлено ${new Date(portfolio.dataUpdatedAt).toLocaleTimeString('ru-RU')}`
                  : 'Подключение…'}
        </Text>
      </View>
      {!runtime.online ? (
        <DataStateBanner
          kind="offline"
          title="Нет сети"
          detail="Portfolio polling приостановлен."
        />
      ) : portfolio.isError ? (
        <DataStateBanner kind="error" title="Backend недоступен" detail={runtime.apiBaseUrl} />
      ) : portfolio.isPending ? (
        <DataStateBanner kind="loading" title="Загружаем портфель" />
      ) : sites.length === 0 ? (
        <DataStateBanner kind="empty" title="Нет назначенных объектов" />
      ) : portfolio.isStale ? (
        <DataStateBanner kind="stale" title="Portfolio устарел" />
      ) : null}
      <View style={styles.metrics}>
        <Metric
          label="Критично"
          value={String(
            portfolio.data?.incidents.filter((item) => item.severity === 'critical').length ?? 0,
          )}
          detail="активные detections"
        />
        <Metric
          label="Работы"
          value={String(portfolio.data?.workOrders.length ?? 0)}
          detail="в портфеле"
        />
      </View>
      <View style={styles.identityRow}>
        {(
          [
            ['Диспетчер', 'user-service-dispatcher'],
            ['Инженер', 'user-service-engineer'],
            ['Выезд', 'user-service-field'],
          ] as const
        ).map(([label, identity]) => (
          <Pressable
            accessibilityRole="button"
            accessibilityState={{ selected: runtime.identity === identity }}
            key={identity}
            onPress={() => void runtime.setIdentity(identity)}
            style={[styles.identity, runtime.identity === identity && styles.identitySelected]}
          >
            <Text
              style={
                runtime.identity === identity ? styles.identityTextSelected : styles.identityText
              }
            >
              {label}
            </Text>
          </Pressable>
        ))}
      </View>
      <SectionTitle title="Требуют внимания" action="Фильтры" />
      <View style={styles.list}>
        {sites.map((site) => (
          <Pressable accessibilityRole="button" key={site.id}>
            <Card style={styles.siteCard}>
              <View style={[styles.siteMark, styles[`mark_${site.status}`]]} />
              <View style={styles.siteCopy}>
                <View style={styles.siteHeader}>
                  <Text style={styles.siteName}>{site.name}</Text>
                  <Text style={styles.siteTime}>{site.timezone}</Text>
                </View>
                <Text style={styles.siteRegion}>{site.location.precision} location</Text>
                <Text style={styles.siteSummary}>
                  {portfolio.data?.incidents.find((incident) => incident.siteId === site.id)
                    ?.serviceSummary ?? 'Системы работают штатно'}
                </Text>
                <View style={styles.siteFooter}>
                  <StatusPill label={statusLabel[site.status]} tone={site.status} />
                  {(portfolio.data?.incidents.filter((incident) => incident.siteId === site.id)
                    .length ?? 0) > 0 ? (
                    <Text style={styles.incidentCount}>
                      {
                        portfolio.data?.incidents.filter((incident) => incident.siteId === site.id)
                          .length
                      }{' '}
                      инцидент
                    </Text>
                  ) : null}
                </View>
              </View>
              <Text style={styles.chevron}>›</Text>
            </Card>
          </Pressable>
        ))}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  freshRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  freshText: { color: palette.muted, fontSize: 11, fontWeight: '600' },
  metrics: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  identityRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  identity: { borderWidth: 1, borderColor: palette.line, borderRadius: 99, padding: 10 },
  identitySelected: { backgroundColor: palette.forest, borderColor: palette.forest },
  identityText: { color: palette.muted, fontWeight: '700' },
  identityTextSelected: { color: '#FFFFFF', fontWeight: '700' },
  list: { gap: 10 },
  siteCard: { flexDirection: 'row', gap: 12, padding: 14, alignItems: 'stretch' },
  siteMark: { width: 5, borderRadius: 4 },
  mark_normal: { backgroundColor: palette.forest },
  mark_warning: { backgroundColor: palette.amber },
  mark_major: { backgroundColor: '#D2762D' },
  mark_critical: { backgroundColor: palette.red },
  mark_offline: { backgroundColor: '#83918C' },
  siteCopy: { flex: 1, gap: 3 },
  siteHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  siteName: { color: palette.ink, fontSize: 17, fontWeight: '800' },
  siteTime: { color: palette.muted, fontSize: 10 },
  siteRegion: { color: palette.muted, fontSize: 11 },
  siteSummary: { color: palette.graphite, fontSize: 13, lineHeight: 18, marginVertical: 4 },
  siteFooter: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  incidentCount: { color: palette.muted, fontSize: 11, fontWeight: '700' },
  chevron: { color: palette.muted, alignSelf: 'center', fontSize: 28 },
});
