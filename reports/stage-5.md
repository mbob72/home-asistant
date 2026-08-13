# Stage 5 evidence — common mobile foundation

- Статус: `review`
- Дата: 2026-08-13

## Реализовано

- platform-independent validated `@home/api-client`;
- runtime contract/error handling и AbortSignal;
- pure snapshot/change reconciliation с revision-gap protection;
- shared query keys/hooks for homes, portfolio, catalog, live home and commands;
- AppState focus/cancellation + NetInfo onlineManager;
- native SecureStore identity и cache clear при её смене;
- `EXPO_PUBLIC_API_URL` environment boundary;
- loading/empty/error/stale/offline UI primitive;
- оба app roots подключены к runtime, resident/technician dashboards читают live API;
- resident и technician identity selectors.

## Code review

Self-review проверил cache ownership, role-switch leakage, lifecycle, network failure, runtime schema,
Hermes compatibility, native dependency parity и отсутствие screen-local polling.

Найдено и исправлено до commit:

- первая версия provider имела circular import через package index — Query provider вынесен в
  отдельный module;
- identity ref обновлялся во время render — заменён на dependency-safe immutable client instance;
- merge использовал `structuredClone`, поддержка которого зависит от Hermes runtime — заменён на
  явные immutable arrays;
- Expo native versions сначала были указаны вручную неверно — взяты из SDK 57
  `bundledNativeModules`, Expo Doctor подтвердил обе конфигурации;
- SecureStore failures могли дать unhandled rejection — hydration/persist имеют safe fallback;
- localhost ambiguity закрыта обязательной environment/documentation boundary.

Открытые ограничения:

- cache сохраняется только в памяти; offline package/persisted cache относится к Stage 10;
- identity header остаётся demo auth, production token отсутствует;
- runtime UI проверен bundle/export, но visual device acceptance ещё требуется.

## Verification

| Проверка                            | Результат                 |
| ----------------------------------- | ------------------------- |
| `npm run check`                     | passed                    |
| Vitest                              | 7 suites, 34 tests passed |
| API contract/error/revision tests   | passed                    |
| Real API client → localhost backend | 1 home, rev 1, privacy OK |
| Expo Doctor Resident                | 20/20 passed              |
| Expo Doctor Technician              | 20/20 passed              |
| Resident Android+iOS export         | passed                    |
| Technician Android+iOS export       | passed                    |
| `git diff --check`                  | passed                    |

## Ручная демонстрация

Запустить API и Resident с platform-correct URL. На Home увидеть `rev 1`, в Settings переключить
adult/child/guest/supervisor и вернуться: cache должен загрузиться заново. Остановить API — экран
покажет error; выключить сеть — offline state. Аналогично Technician Portfolio должен загрузить 8
sites и переключать service identity.
