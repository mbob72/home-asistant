import { StyleSheet, Text, View } from 'react-native';
import { ActionButton, Card, Hero, Screen, SectionTitle, StatusPill, palette } from '@home/ui-kit';

const incidents = [
  {
    id: 'INC-H04-WATER-001',
    site: 'Garden House',
    title: 'Протечка в технической зоне',
    detail: 'Клапан подтверждён закрытым · SLA 00:18',
    tone: 'critical' as const,
  },
  {
    id: 'INC-H02-HEAT-001',
    site: 'Pine House',
    title: 'Контур отопления не достигает режима',
    detail: 'Triaged · наружная температура −8°',
    tone: 'major' as const,
  },
  {
    id: 'INC-H07-CONN-001',
    site: 'Smart Cottage',
    title: 'Мост беспроводных датчиков offline',
    detail: '28 устройств · одна общая причина',
    tone: 'major' as const,
  },
];

export default function IncidentsScreen() {
  return (
    <Screen>
      <Hero
        eyebrow="Operational queue"
        title="Инциденты"
        subtitle="Acknowledge подтверждает получение, но не означает устранение проблемы."
      />
      <SectionTitle title="Активные · 6" action="По SLA" />
      <View style={styles.list}>
        {incidents.map((incident, index) => (
          <Card key={incident.id} style={styles.incident}>
            <View style={styles.header}>
              <StatusPill
                label={incident.tone === 'critical' ? 'Critical' : 'Major'}
                tone={incident.tone}
              />
              <Text style={styles.id}>{incident.id}</Text>
            </View>
            <Text style={styles.site}>{incident.site}</Text>
            <Text style={styles.title}>{incident.title}</Text>
            <Text style={styles.detail}>{incident.detail}</Text>
            {index === 0 ? <ActionButton label="Открыть и подтвердить" /> : null}
          </Card>
        ))}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  list: { gap: 12 },
  incident: { gap: 8 },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  id: { color: palette.muted, fontSize: 10, fontWeight: '700' },
  site: { color: palette.forest, fontSize: 12, fontWeight: '800', marginTop: 4 },
  title: { color: palette.ink, fontSize: 18, fontWeight: '800', lineHeight: 23 },
  detail: { color: palette.muted, fontSize: 12, lineHeight: 18, marginBottom: 4 },
});
