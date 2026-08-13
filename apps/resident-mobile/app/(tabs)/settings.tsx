import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useMobileRuntime } from '@home/mobile-foundation';
import { Card, Hero, Screen, SectionTitle, StatusPill, palette } from '@home/ui-kit';

const identities = [
  ['supervisor', 'user-h01-supervisor'],
  ['adult', 'user-h01-adult'],
  ['child', 'user-h01-child'],
  ['guest', 'user-h01-guest'],
] as const;

export default function ResidentSettingsScreen() {
  const runtime = useMobileRuntime();

  return (
    <Screen>
      <Hero
        eyebrow="Профиль прототипа"
        title="Роль и доступ"
        subtitle="Identity сохраняется в native SecureStore; при смене очищается server-state cache."
      />
      <SectionTitle title="Роль в North House" />
      <Card>
        <View style={styles.roles}>
          {identities.map(([label, candidate]) => (
            <Pressable
              key={candidate}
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
            label={runtime.identityHydrated ? 'Identity сохранён безопасно' : 'Загрузка identity'}
            tone="info"
          />
        </View>
      </Card>
      <SectionTitle title="О прототипе" />
      <Card>
        <Text style={styles.description}>
          Данные полностью синтетические. API: {runtime.apiBaseUrl}. Native identity хранится в
          SecureStore; на web-preview используется AsyncStorage. Backend всё равно проверяет роль и
          scope.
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
