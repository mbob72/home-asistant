import { useCallback, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useFocusEffect } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import { serviceSites, sortSitesByAttention, type OperationalStatus } from '@home/domain';
import { shortPollingQueryOptions } from '@home/mobile-foundation';
import { Card, Hero, Metric, Screen, SectionTitle, StatusPill, palette } from '@home/ui-kit';

const statusLabel: Record<OperationalStatus, string> = {
  normal: 'Штатно',
  warning: 'Внимание',
  major: 'Серьёзно',
  critical: 'Критично',
  offline: 'Нет связи',
};

export default function PortfolioScreen() {
  const [screenActive, setScreenActive] = useState(false);
  const revision = useRef(92);
  const pulse = useQuery({
    queryKey: ['technician', 'portfolio-pulse'],
    queryFn: async ({ signal }) => {
      if (signal.aborted) throw new Error('Portfolio pulse request aborted');
      revision.current += 1;
      return { revision: revision.current, observedAt: new Date().toLocaleTimeString('ru-RU') };
    },
    enabled: screenActive,
    ...shortPollingQueryOptions(15_000),
  });
  const sites = sortSitesByAttention(serviceSites);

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
        title="8 объектов"
        subtitle="Критические события и риск нарушения SLA подняты выше обычных предупреждений."
      />
      <View style={styles.freshRow}>
        <StatusPill label="На смене" tone="normal" />
        <Text style={styles.freshText} testID="technician-polling-state">
          {!screenActive
            ? 'Polling paused'
            : pulse.isError
              ? 'Ошибка обновления'
              : `Обновлено ${pulse.data?.observedAt ?? 'сейчас'}`}
        </Text>
      </View>
      <View style={styles.metrics}>
        <Metric label="Критично" value="1" detail="H04 · протечка" />
        <Metric label="SLA риск" value="2" detail="реакция до 18 мин" />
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
                  <Text style={styles.siteTime}>{site.lastUpdatedLabel}</Text>
                </View>
                <Text style={styles.siteRegion}>{site.region}</Text>
                <Text style={styles.siteSummary}>{site.summary}</Text>
                <View style={styles.siteFooter}>
                  <StatusPill label={statusLabel[site.status]} tone={site.status} />
                  {site.activeIncidents > 0 ? (
                    <Text style={styles.incidentCount}>{site.activeIncidents} инцидент</Text>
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
