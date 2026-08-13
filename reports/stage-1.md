# Stage 1 evidence

- Статус: review
- Дата начала: 2026-08-13
- Состав изменений и карта файлов: [stage-1-changes.md](stage-1-changes.md)

## Цель

Проверить monorepo, два Expo/React Native приложения, общий UI/domain код, интерактивный план,
portfolio map, локальную preference, lifecycle-aware short polling и E2E harness.

## Локальная среда до реализации

| Компонент         | Результат                                                  |
| ----------------- | ---------------------------------------------------------- |
| macOS             | 26.2 arm64                                                 |
| Node              | 24.12.0 обнаружен; проект фиксирует Node 22 LTS в `.nvmrc` |
| npm               | 11.6.2                                                     |
| Xcode             | 26.3                                                       |
| iOS CoreSimulator | недоступен из текущего sandbox                             |
| Android SDK / adb | не обнаружен                                               |
| Watchman          | не обнаружен                                               |
| CocoaPods         | не обнаружен                                               |
| Maestro           | не обнаружен                                               |

Отсутствующий инструмент не считается успешной проверкой.

## Реализованные spikes

- npm workspaces с двумя независимыми Expo Router приложениями;
- общий domain fixture портфеля из восьми домов и сортировка по операционному риску;
- общий UI kit без смешивания resident/technician workflows;
- SVG floor plan с pan/pinch, выбором помещения и доступным текстовым fallback;
- native portfolio map с приблизительными координатами mock sites;
- AsyncStorage adapter для безопасной пользовательской preference;
- TanStack Query cache и short polling с AppState focus, screen scope и отменой запросов в background;
- Maestro smoke flows для обоих клиентов.

## Verification

| Проверка                            | Результат                                  |
| ----------------------------------- | ------------------------------------------ |
| `npm install`                       | passed, единый `package-lock.json`         |
| `npm run check`                     | passed                                     |
| Format / ESLint / strict TypeScript | passed                                     |
| Vitest                              | 2 suites, 4 tests passed                   |
| Expo Doctor — Resident              | 20/20 checks passed                        |
| Expo Doctor — Technician            | 20/20 checks passed                        |
| Resident export — Android + iOS     | passed, оба bundles в `dist/metadata.json` |
| Technician export — Android + iOS   | passed, оба bundles в `dist/metadata.json` |
| `npm audit --omit=dev`              | 17 transitive advisories, см. ограничения  |
| Android runtime                     | not run: Android SDK/ADB отсутствует       |
| iOS runtime                         | not run: CoreSimulator недоступен          |
| Maestro                             | authored, not run: CLI/device отсутствуют  |

Ручной checkpoint: запустить каждый клиент через Expo Go либо platform tooling, открыть все вкладки,
проверить pan/pinch плана и убедиться, что индикатор обновления приостанавливается после background и
возобновляется после foreground.

## Известные ограничения

- bundle export доказывает разрешимость Android/iOS dependency graph, но не заменяет runtime test;
- плавность SVG-плана с целевыми 100–300 markers не измерена на устройстве; Stage 1 пока показывает
  упрощённый этаж и архитектурный подход;
- карта использует системного provider и mock coordinates; offline tiles и кластеризация ста объектов
  требуют отдельного измерения перед production-решением;
- токены и grants ещё не реализованы; AsyncStorage используется только для mock role preference;
- `.npmrc` временно включает `legacy-peer-deps`: Expo Doctor подтверждает согласованный набор, пока
  peer range `react-native-worklets` не включает patch React Native 0.86.2;
- npm audit сообщает 7 moderate и 10 high advisory в Expo/Metro build chain (`image-size`, `uuid`);
  предлагаемый auto-fix откатывает Expo до 53 и является breaking change, поэтому он не применён;
- `accepted` возможен только после визуального запуска и обратной связи пользователя.
