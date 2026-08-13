import { useMemo, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { InteractiveFloorPlan } from '@home/floor-plan';
import { northHouseRooms } from '@home/domain';
import { Card, Hero, Screen, StatusPill, palette } from '@home/ui-kit';

export default function ResidentPlanScreen() {
  const [selectedRoom, setSelectedRoom] = useState('living');
  const room = useMemo(
    () => northHouseRooms.find((candidate) => candidate.id === selectedRoom),
    [selectedRoom],
  );

  return (
    <Screen>
      <Hero
        eyebrow="North House"
        title="Помещения"
        subtitle="Коснитесь комнаты или используйте жесты, чтобы рассмотреть план."
      />
      <InteractiveFloorPlan selectedRoomId={selectedRoom} onSelectRoom={setSelectedRoom} />
      <Card style={styles.roomCard}>
        <View>
          <Text style={styles.roomName}>{room?.name ?? 'Помещение'}</Text>
          <Text style={styles.roomDetails}>{room?.temperature ?? '—'}° · климат комфортный</Text>
        </View>
        <StatusPill
          label={room?.lightOn ? 'Свет включён' : 'Свет выключен'}
          tone={room?.lightOn ? 'warning' : 'normal'}
        />
      </Card>
    </Screen>
  );
}

const styles = StyleSheet.create({
  roomCard: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  roomName: { color: palette.ink, fontSize: 18, fontWeight: '800' },
  roomDetails: { color: palette.muted, fontSize: 12, marginTop: 4 },
});
