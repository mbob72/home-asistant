# ADR-0003: SVG-план и native map для Stage 1

- Статус: accepted for Stage 1 spike
- Дата: 2026-08-13

## Решение

- подготовленный 2D floor plan рендерится `react-native-svg`;
- pan/pinch выполняются Gesture Handler + Reanimated;
- помещения и устройства остаются data objects, а не отдельным navigation state;
- текстовый список помещений является accessibility и selection fallback;
- portfolio map использует `react-native-maps`;
- координаты fixtures приблизительные и не соответствуют частным адресам.

## Почему

Для 100–300 markers на подробном домашнем плане SVG проще проверять и стилизовать, чем переносить
WebGL-архитектуру госпитального проекта. Gesture calculations остаются на UI thread через Reanimated.
`react-native-maps` доступен в Expo Go и использует системные карты на iOS или Google Maps на Android.

## Условия пересмотра

Решение пересматривается, если Stage 1 измерения на целевых Android/iOS профилях показывают:

- нестабильный pan/zoom;
- чрезмерную память;
- слишком дорогой hit testing;
- невозможность accessibility fallback;
- необходимость тысяч одновременно видимых primitives.

## Источники

- <https://docs.expo.dev/versions/latest/sdk/map-view/>
- <https://docs.swmansion.com/react-native-gesture-handler/>
- <https://docs.swmansion.com/react-native-reanimated/>
