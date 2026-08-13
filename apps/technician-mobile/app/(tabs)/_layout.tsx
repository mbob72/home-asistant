import { Tabs } from 'expo-router';
import { Text, type ColorValue } from 'react-native';
import { palette } from '@home/ui-kit';

function TabIcon({ symbol, color }: { symbol: string; color: ColorValue }) {
  return <Text style={{ color, fontSize: 18, fontWeight: '800' }}>{symbol}</Text>;
}

export default function TabsLayout() {
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: palette.forest,
        tabBarInactiveTintColor: '#7D8B86',
        tabBarStyle: {
          backgroundColor: '#FFFFFF',
          borderTopColor: palette.line,
          height: 84,
          paddingTop: 8,
          paddingBottom: 18,
        },
        tabBarLabelStyle: { fontSize: 11, fontWeight: '700' },
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: 'Портфель',
          tabBarIcon: ({ color }) => <TabIcon symbol="▤" color={color} />,
        }}
      />
      <Tabs.Screen
        name="map"
        options={{
          title: 'Карта',
          tabBarIcon: ({ color }) => <TabIcon symbol="⌖" color={color} />,
        }}
      />
      <Tabs.Screen
        name="incidents"
        options={{
          title: 'Инциденты',
          tabBarIcon: ({ color }) => <TabIcon symbol="!" color={color} />,
        }}
      />
      <Tabs.Screen
        name="work"
        options={{
          title: 'Работы',
          tabBarIcon: ({ color }) => <TabIcon symbol="✓" color={color} />,
        }}
      />
    </Tabs>
  );
}
