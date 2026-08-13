import { Pressable, StyleSheet, Text, View } from 'react-native';
import { usePersistedString } from '@home/mobile-foundation';
import { Card, Hero, Screen, SectionTitle, StatusPill, palette } from '@home/ui-kit';

const roles = ['supervisor', 'adult', 'child', 'guest'] as const;

export default function ResidentSettingsScreen() {
  const role = usePersistedString('@home/stage1/resident-role', 'supervisor');

  return (
    <Screen>
      <Hero
        eyebrow="Профиль прототипа"
        title="Роль и доступ"
        subtitle="Переключатель сохраняется локально и помогает проверить разные представления Stage 1."
      />
      <SectionTitle title="Роль в North House" />
      <Card>
        <View style={styles.roles}>
          {roles.map((candidate) => (
            <Pressable
              key={candidate}
              accessibilityRole="button"
              accessibilityState={{ selected: role.value === candidate }}
              onPress={() => role.setValue(candidate)}
              style={[styles.role, role.value === candidate && styles.roleSelected]}
            >
              <Text style={[styles.roleText, role.value === candidate && styles.roleTextSelected]}>
                {candidate}
              </Text>
            </Pressable>
          ))}
        </View>
        <View style={styles.persisted}>
          <StatusPill label={role.hydrated ? 'Сохранено на устройстве' : 'Загрузка'} tone="info" />
        </View>
      </Card>
      <SectionTitle title="О прототипе" />
      <Card>
        <Text style={styles.description}>
          Данные полностью синтетические. Stage 1 проверяет React Native, навигацию, визуальный
          язык, план, локальное хранение и lifecycle polling.
        </Text>
      </Card>
    </Screen>
  );
}

const styles = StyleSheet.create({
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
  description: { color: palette.muted, fontSize: 14, lineHeight: 21 },
});
