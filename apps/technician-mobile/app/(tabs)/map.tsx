import { StyleSheet, Text, View } from 'react-native';
import MapView, { Marker } from 'react-native-maps';
import { serviceSites, type OperationalStatus } from '@home/domain';
import { Hero, Screen, StatusPill, palette } from '@home/ui-kit';

const markerColor: Record<OperationalStatus, string> = {
  normal: palette.forest,
  warning: palette.amber,
  major: '#D2762D',
  critical: palette.red,
  offline: '#83918C',
};

export default function PortfolioMapScreen() {
  return (
    <Screen>
      <Hero
        eyebrow="Приблизительное положение"
        title="Карта портфеля"
        subtitle="Точные адреса раскрываются только назначенным сотрудникам."
      />
      <View style={styles.legend}>
        <StatusPill label="1 critical" tone="critical" />
        <StatusPill label="2 major" tone="major" />
      </View>
      <View style={styles.mapFrame}>
        <MapView
          style={StyleSheet.absoluteFill}
          initialRegion={{ latitude: 55.5, longitude: 50.5, latitudeDelta: 25, longitudeDelta: 45 }}
          accessibilityLabel="Карта восьми обслуживаемых домов"
        >
          {serviceSites.map((site) => (
            <Marker
              key={site.id}
              coordinate={{ latitude: site.latitude, longitude: site.longitude }}
              pinColor={markerColor[site.status]}
              title={site.name}
              description={site.summary}
            />
          ))}
        </MapView>
      </View>
      <Text style={styles.note}>
        Карта использует демонстрационные смещённые координаты, не адреса частных домов.
      </Text>
    </Screen>
  );
}

const styles = StyleSheet.create({
  legend: { flexDirection: 'row', gap: 8 },
  mapFrame: {
    height: 520,
    overflow: 'hidden',
    borderRadius: 24,
    borderWidth: 1,
    borderColor: palette.line,
    backgroundColor: '#DBE4DD',
  },
  note: { color: palette.muted, fontSize: 11, lineHeight: 17 },
});
