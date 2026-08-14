# Stage 7 evidence — Resident complete prototype

- Статус: `review`
- Дата: 2026-08-13

## Реализовано

- five-tab Resident UI: home, rooms, routines/automations, cleaning, settings/systems;
- primary modes, overlays, quick routines и explainable mode/schedule automation;
- climate/air telemetry, scoped setpoints и delegated limits;
- H01 two-robot cleaning lifecycle, four constraints-aware patterns и H06 maintenance;
- versioned automation CRUD, enabled state, priority and summaries;
- perimeter, resident safety acknowledgement, resources and notification preference;
- service request, contract/status, granular access grant/revoke;
- server-side child/guest projection для catalog/plan/snapshot/history/changes;
- API client, Zod contracts, OpenAPI и deterministic dataset расширены согласованно.

## Code review

Self-review выполнен тремя проходами: compile/contracts, scenario integration и privacy/security.

Найдено и исправлено до commit:

- `set_entity` авторизовался как light независимо от capability — permission routing теперь различает
  climate, security arm/disarm и light;
- child/guest scope проверялся для commands, но не для read projections — backend теперь фильтрует
  metadata, geometry, telemetry, history и changes;
- `set_home_mode` переиспользовал climate permission — выделен `mode.manage`;
- scene/preset publication не гарантировала area scope всех шагов/зон — добавлены серверные проверки;
- H01 из-за циклического generator получал больше двух роботов — зафиксировано ровно два;
- maintenance block ошибочно можно было снять Resume — теперь это service-only recovery;
- generator не валидировал `noGoAreaIds` — добавлена reference validation;
- home mode и overlays сначала не публиковались в change-set — добавлены change resources/merge;
- UI показывал child/guest controls и records за пределами scope — добавлены role/scope projections;
- unsafe/read-only target мог попасть в scene/automation/command — capability validation централизована.
- истёкший guest всё ещё видел дом в portfolio до первого запроса внутрь — list projection теперь
  учитывает active/validity тем же permission guard;
- child/guest support projection раскрывал household service requests и grants — эти коллекции
  теперь доступны только adult/supervisor.
- humidity в UI выбиралась только по единице `%` и могла совпасть с батареей — lookup теперь идёт по
  capability entity, а ошибка support query явно отображается.
- обычное сохранение выключенной automation неявно включало её снова — save теперь сохраняет
  enabled state, а toggle остаётся отдельным действием.
- quick actions показывали child/guest недоступный `away` и называли сцену «Кино» при fixture
  «Вечер» — кнопки теперь role/catalog-aware, а canonical H01 scene согласована по имени.
- первый iOS Simulator screenshot показал overlap hero со status bar — корни обоих клиентов теперь
  имеют явный `SafeAreaProvider` и top `SafeAreaView`; исправление проверено повторным runtime shot.
- live simulator не двигал virtual clock без service-only `advance`, поэтому mobile-команды могли
  навсегда оставаться `accepted` — live API теперь синхронизирует clock с wall time на submit/poll,
  а injected integration tests сохраняют детерминированный manual clock.
- demo reset мог вернуть revision с 12 к 1, а mobile merge принимал rewind как пустой delta — rewind
  теперь считается `REVISION_GAP` и вызывает загрузку нового authoritative snapshot.
- Expo Go 57 показывал плавающий Tools button поверх hero — iOS launcher готовит выбранный simulator
  и отключает button; Dev Menu остаётся доступно через `Cmd+D`.
- text-only mobile E2E выбирал невидимые одноимённые controls в длинных ScrollView — важные cleaning,
  settings, role и safety actions получили стабильные accessibility `testID`.
- после E2E SecureStore сохранял аварийную H04 identity, а главная выглядела неинтерактивной;
  вкладки получили стабильные testID, flow возвращает H01, а визуальные `Все сценарии` и
  `Открыть уборку` теперь имеют реальные navigation handlers.
- feedback команды находился вне текущего viewport и сохранял исходный `accepted`; теперь он
  расположен рядом с действием и после polling явно меняется на `Команда исполнена/завершена`.
- H06 maintenance card визуально предлагала `skip`, хотя recovery заявлен как service-only — backend
  теперь отклоняет resume/skip, UI оставляет только безопасные return/cancel; добавлен regression test.

Открытые ограничения:

- simulator in-memory, physical devices/weather/geofence/push отсутствуют;
- schedule parser поддерживает canonical five-field fixtures, не является production cron engine;
- notification delivery/deduplication и persisted encrypted offline cache относятся к Stage 10;
- физическая Android/iPhone приёмка остаётся обязательной; iOS Simulator black-box пройден.

## Verification

| Проверка                        | Результат                    |
| ------------------------------- | ---------------------------- |
| `npm run check`                 | passed                       |
| Vitest                          | 8 suites, 51 tests passed    |
| Stage 7 workflow integration    | 11 tests passed              |
| contract/data/OpenAPI freshness | passed                       |
| Expo Doctor, оба клиента        | 20/20 + 20/20 passed         |
| Android/iOS Expo export         | resident + technician passed |
| iOS Simulator runtime           | full Resident E2E passed     |
| HTTP health/role projection     | passed                       |
| `git diff --check`              | passed                       |

Локальный HTTP smoke подтвердил contract `2.1.0`, child projection одной назначенной комнаты и
resident support. Resident запущен через Expo Go 57 на iPhone 17 Pro / iOS 26.3 Simulator. Maestro
flow `.maestro/resident-stage7-ios.yaml` единым прогоном подтвердил Home/portfolio, plan и actual
state, scene/automation, полный cleaning lifecycle, modes/climate/security/service, child/guest
privacy, H06 maintenance и H04 acknowledgement. Физический Android и реальный iPhone остаются human
acceptance gate; пошаговый runbook: `docs/demo-runbook.md`.
