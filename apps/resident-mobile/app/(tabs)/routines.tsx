import { StyleSheet, Text, View } from 'react-native';
import { ActionButton, Card, Hero, Screen, SectionTitle, StatusPill, palette } from '@home/ui-kit';

const routines = [
  { name: 'Вечер', detail: '5 групп света · шторы', tone: 'normal' as const },
  { name: 'Кино', detail: 'Гостиная · плавно 8 сек', tone: 'info' as const },
  { name: 'Уходим', detail: 'Проверка дома · уборка', tone: 'warning' as const },
  { name: 'Спокойной ночи', detail: 'Ночной маршрут · климат', tone: 'normal' as const },
];

export default function ResidentRoutinesScreen() {
  return (
    <Screen>
      <Hero
        eyebrow="Сцены и автоматизации"
        title="Ритм вашего дома"
        subtitle="Сохраняйте световые паттерны и объединяйте их с повседневными действиями."
      />
      <ActionButton label="Создать световой паттерн" />
      <SectionTitle title="Семейные сценарии" />
      <View style={styles.list}>
        {routines.map((routine) => (
          <Card key={routine.name} style={styles.row}>
            <View style={styles.symbol}>
              <Text style={styles.symbolText}>✦</Text>
            </View>
            <View style={styles.copy}>
              <Text style={styles.title}>{routine.name}</Text>
              <Text style={styles.detail}>{routine.detail}</Text>
            </View>
            <StatusPill label="Готов" tone={routine.tone} />
          </Card>
        ))}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  list: { gap: 10 },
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
});
