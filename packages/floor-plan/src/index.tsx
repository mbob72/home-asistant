import { useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, { clamp, useAnimatedStyle, useSharedValue } from 'react-native-reanimated';
import Svg, { Circle, G, Path, Rect, Text as SvgText } from 'react-native-svg';

export type FloorRoom = {
  id: string;
  name: string;
  path: string;
  labelX: number;
  labelY: number;
  status?: 'normal' | 'warning';
};

export type FloorDevice = {
  id: string;
  roomId: string;
  kind: 'light' | 'climate' | 'cleaning' | 'incident';
  x: number;
  y: number;
};

export const northHouseFloorOne: readonly FloorRoom[] = [
  { id: 'living', name: 'Гостиная', path: 'M20 20 H205 V205 H20 Z', labelX: 112, labelY: 108 },
  { id: 'kitchen', name: 'Кухня', path: 'M205 20 H340 V150 H205 Z', labelX: 272, labelY: 82 },
  { id: 'hall', name: 'Холл', path: 'M205 150 H340 V270 H205 Z', labelX: 272, labelY: 210 },
  { id: 'office', name: 'Кабинет', path: 'M20 205 H205 V350 H20 Z', labelX: 112, labelY: 275 },
  {
    id: 'utility',
    name: 'Тех. зона',
    path: 'M205 270 H340 V350 H205 Z',
    labelX: 272,
    labelY: 309,
    status: 'warning',
  },
  { id: 'garage', name: 'Гараж', path: 'M20 350 H220 V480 H20 Z', labelX: 120, labelY: 415 },
  { id: 'terrace', name: 'Терраса', path: 'M220 350 H340 V480 H220 Z', labelX: 280, labelY: 415 },
] as const;

export const northHouseFloorDevices: readonly FloorDevice[] = [
  { id: 'light-living', roomId: 'living', kind: 'light', x: 112, y: 72 },
  { id: 'climate-living', roomId: 'living', kind: 'climate', x: 170, y: 170 },
  { id: 'light-kitchen', roomId: 'kitchen', kind: 'light', x: 270, y: 55 },
  { id: 'vacuum', roomId: 'hall', kind: 'cleaning', x: 316, y: 244 },
  { id: 'filter', roomId: 'utility', kind: 'incident', x: 308, y: 322 },
  { id: 'light-office', roomId: 'office', kind: 'light', x: 110, y: 248 },
] as const;

const roomFill = { normal: '#E7EFE9', warning: '#FFF0D8', selected: '#D8F08A' } as const;
const deviceFill = {
  light: '#E9A23B',
  climate: '#4D75B8',
  cleaning: '#1E5B49',
  incident: '#CC544D',
} as const;

export function InteractiveFloorPlan({
  rooms = northHouseFloorOne,
  devices = northHouseFloorDevices,
  selectedRoomId,
  onSelectRoom,
  floorLabel = 'Этаж 1',
}: {
  rooms?: readonly FloorRoom[];
  devices?: readonly FloorDevice[];
  selectedRoomId?: string;
  onSelectRoom?: (roomId: string) => void;
  floorLabel?: string;
}) {
  const [internalSelection, setInternalSelection] = useState(rooms[0]?.id ?? '');
  const selected = selectedRoomId ?? internalSelection;
  const scale = useSharedValue(1);
  const savedScale = useSharedValue(1);
  const translateX = useSharedValue(0);
  const translateY = useSharedValue(0);
  const savedX = useSharedValue(0);
  const savedY = useSharedValue(0);

  const pinch = useMemo(
    () =>
      Gesture.Pinch()
        .onUpdate((event) => {
          scale.value = clamp(savedScale.value * event.scale, 0.9, 2.5);
        })
        .onEnd(() => {
          savedScale.value = scale.value;
        }),
    [savedScale, scale],
  );

  const pan = useMemo(
    () =>
      Gesture.Pan()
        .onUpdate((event) => {
          translateX.value = savedX.value + event.translationX;
          translateY.value = savedY.value + event.translationY;
        })
        .onEnd(() => {
          savedX.value = translateX.value;
          savedY.value = translateY.value;
        }),
    [savedX, savedY, translateX, translateY],
  );

  const gesture = useMemo(() => Gesture.Simultaneous(pinch, pan), [pan, pinch]);
  const animatedStyle = useAnimatedStyle(() => ({
    transform: [
      { translateX: translateX.value },
      { translateY: translateY.value },
      { scale: scale.value },
    ],
  }));

  const select = (roomId: string) => {
    setInternalSelection(roomId);
    onSelectRoom?.(roomId);
  };

  const reset = () => {
    scale.value = 1;
    savedScale.value = 1;
    translateX.value = 0;
    translateY.value = 0;
    savedX.value = 0;
    savedY.value = 0;
  };

  return (
    <View>
      <View style={styles.toolbar}>
        <View>
          <Text style={styles.caption}>
            {floorLabel.toUpperCase()} · {rooms.length} ЗОН
          </Text>
          <Text style={styles.hint}>Щипок — масштаб · перетаскивание — обзор</Text>
        </View>
        <Pressable accessibilityRole="button" onPress={reset} style={styles.resetButton}>
          <Text style={styles.resetText}>По размеру</Text>
        </Pressable>
      </View>
      <View style={styles.viewport} accessibilityLabel={`Интерактивный план: ${floorLabel}`}>
        <GestureDetector gesture={gesture}>
          <Animated.View style={[styles.canvas, animatedStyle]}>
            <Svg width="100%" height="100%" viewBox="0 0 360 500">
              <Rect
                x="8"
                y="8"
                width="344"
                height="480"
                rx="6"
                fill="#FAFCF8"
                stroke="#B8C7BE"
                strokeWidth="4"
              />
              {rooms.map((room) => (
                <G key={room.id} onPress={() => select(room.id)}>
                  <Path
                    d={room.path}
                    fill={
                      selected === room.id ? roomFill.selected : roomFill[room.status ?? 'normal']
                    }
                    stroke="#486158"
                    strokeWidth={selected === room.id ? 4 : 2}
                  />
                  <SvgText
                    x={room.labelX}
                    y={room.labelY}
                    fill="#173129"
                    fontSize="13"
                    fontWeight="700"
                    textAnchor="middle"
                  >
                    {room.name}
                  </SvgText>
                </G>
              ))}
              {devices.map((device) => (
                <Circle
                  key={device.id}
                  cx={device.x}
                  cy={device.y}
                  r={device.kind === 'incident' ? 9 : 7}
                  fill={deviceFill[device.kind]}
                  stroke="#FFFFFF"
                  strokeWidth="3"
                />
              ))}
            </Svg>
          </Animated.View>
        </GestureDetector>
      </View>
      <View accessibilityLabel="Список помещений" style={styles.roomList}>
        {rooms.map((room) => (
          <Pressable
            key={room.id}
            accessibilityRole="button"
            accessibilityState={{ selected: selected === room.id }}
            onPress={() => select(room.id)}
            style={[styles.roomChip, selected === room.id && styles.roomChipSelected]}
          >
            <Text
              style={[styles.roomChipText, selected === room.id && styles.roomChipTextSelected]}
            >
              {room.name}
            </Text>
          </Pressable>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  toolbar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  caption: { color: '#1E5B49', fontWeight: '800', fontSize: 11, letterSpacing: 0.9 },
  hint: { color: '#6A7B74', fontSize: 11, marginTop: 2 },
  resetButton: {
    backgroundColor: '#E7EFE9',
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderRadius: 12,
  },
  resetText: { color: '#1E5B49', fontSize: 12, fontWeight: '800' },
  viewport: {
    height: 470,
    borderRadius: 24,
    overflow: 'hidden',
    backgroundColor: '#E1E7E0',
    borderWidth: 1,
    borderColor: '#CAD5CD',
  },
  canvas: { width: '100%', height: '100%' },
  roomList: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 12 },
  roomChip: {
    borderRadius: 99,
    borderWidth: 1,
    borderColor: '#D2DDD5',
    paddingHorizontal: 11,
    paddingVertical: 8,
    backgroundColor: '#FFFFFF',
  },
  roomChipSelected: { backgroundColor: '#1E5B49', borderColor: '#1E5B49' },
  roomChipText: { color: '#53655E', fontSize: 12, fontWeight: '700' },
  roomChipTextSelected: { color: '#FFFFFF' },
});
