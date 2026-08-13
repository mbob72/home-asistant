import { StyleSheet, Text, View } from 'react-native';
import { Card, Hero, Screen, SectionTitle, StatusPill, palette } from '@home/ui-kit';

export default function WorkScreen() {
  return (
    <Screen>
      <Hero
        eyebrow="Field service"
        title="Работы"
        subtitle="Назначенные выезды, удалённая диагностика и плановое обслуживание."
      />
      <SectionTitle title="Сегодня" />
      <Card style={styles.featured}>
        <View style={styles.row}>
          <StatusPill label="Назначено" tone="warning" />
          <Text style={styles.time}>18:30–20:00</Text>
        </View>
        <Text style={styles.site}>Pine House</Text>
        <Text style={styles.title}>Диагностика контура отопления</Text>
        <Text style={styles.detail}>
          Подготовлен план, 18 последних измерений и чек-лист из 7 шагов.
        </Text>
      </Card>
      <SectionTitle title="Плановое" />
      <Card style={styles.rowCard}>
        <View>
          <Text style={styles.titleSmall}>Baltic House</Text>
          <Text style={styles.detail}>Замена фильтра · через 12 дней</Text>
        </View>
        <StatusPill label="Запланировано" tone="info" />
      </Card>
    </Screen>
  );
}

const styles = StyleSheet.create({
  featured: { gap: 8, borderColor: '#E7C58F' },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  time: { color: palette.muted, fontSize: 12, fontWeight: '700' },
  site: { color: palette.forest, fontSize: 12, fontWeight: '800', marginTop: 5 },
  title: { color: palette.ink, fontSize: 20, fontWeight: '800' },
  titleSmall: { color: palette.ink, fontSize: 16, fontWeight: '800' },
  detail: { color: palette.muted, fontSize: 12, lineHeight: 18 },
  rowCard: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
});
