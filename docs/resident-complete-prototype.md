# Resident complete prototype

- Stage: 7
- Статус: `review`
- Основной showcase: H01
- Вариации: H03 degraded/vacation, H04 safety, H06 robot maintenance

## Что реализовано

### Режимы, присутствие и routines

- primary modes `home`, `away`, `night`, `vacation` с отдельным permission `mode.manage`;
- независимые guest/service/cleaning/emergency overlays в snapshot/change-set;
- быстрые routines «Кино», «Уходим», «Убрать кухню»;
- explainable mode automation «Уборка после ухода» и schedule fixture;
- privacy projection присутствия: child/guest получают только свой area scope.

### Климат и воздух

- live temperature/humidity/CO₂ entities;
- room setpoints 20/22/24 °C, desired/actual и quality;
- child/guest могут менять климат только назначенной зоны и только в диапазоне 18–24 °C;
- open-window interlock отображается отдельно; safety limits не редактируются resident UI.

### Уборка

- H01 имеет ровно два робота и четыре паттерна: quick, kitchen wet, full-floor, quiet children;
- room/floor, vacuum/wet/combined, quiet, pet-safe и no-go constraints;
- start/pause/resume/skip/return/cancel lifecycle;
- parallel runs, отсутствие свободного робота, partial closed-door и H06 maintenance;
- child видит только опубликованные presets в назначенных areas, guest не запускает уборку;
- mode-away и cron automations запускают уборку, создают cleaning overlay и audit explanation.

### Автоматизации

- create/update с optimistic version, enable/disable и delete;
- trigger/conditions/actions/priority и plain-language summary;
- конфликт объясняется priority; выполненное правило записывает summary в activity;
- child/guest не управляют постоянными rules.

### Safety, resources и service

- perimeter lock/unlock с отдельными arm/disarm permissions;
- resident incidents без service-only text;
- «Я увидел» создаёт audit acknowledgement, но не меняет incident lifecycle/status;
- агрегаты power/energy, наличие EV charger и water valve;
- service status/contract, resident request, temporary granular grant и revoke;
- local notification preference, при этом critical safety нельзя отключить.

## Privacy boundary

Scope применяется не только к mutation. Backend фильтрует `catalog`, prepared `plan`, `snapshot`,
`history` и incremental `changes`. Child/guest не получают чужие rooms, device metadata, telemetry,
commands или cleaning runs; service requests/grants доступны только adult/supervisor. После
`validUntil` guest membership исчезает из home list, а прямой запрос блокируется. Mobile
дополнительно скрывает недоступные controls, но это только UX.

## Acceptance coverage

| Группа сценариев   | Покрытие прототипа                                                            | Проверка                               |
| ------------------ | ----------------------------------------------------------------------------- | -------------------------------------- |
| RES-CORE / RES-LGT | end-to-end                                                                    | Stage 6 + regression tests             |
| RES-MODE-01…10     | основные modes/routines/presence privacy; overlays — fixtures                 | mode/change/automation tests + UI      |
| RES-CLN-01…18      | основной lifecycle, schedule, after-away, conflicts, blocked/door/maintenance | Stage 7 integration suite + H01/H06 UI |
| RES-CLM-01…07      | telemetry, setpoint, delegated range, window warning                          | permission/integration + UI            |
| RES-SEC / RES-SAFE | perimeter command, resident projection и non-resolution acknowledgement       | integration + H04 manual demo          |
| RES-ENE            | synthetic meter summary, EV/water inventory                                   | UI/data validation                     |
| RES-AUT-01…06      | versioned CRUD, enabled state, summary, priority explanation                  | integration + UI                       |
| RES-NOT            | preference и activity privacy                                                 | local state + integration              |
| RES-SVC-01…03      | request/status/grant/revoke                                                   | integration + UI                       |

Следующие сложные варианты остаются намеренно модельными, а не production automation: weather,
geofence consent, реальная охранная панель, push delivery/deduplication, фотографии обращения,
расходники робота и точная оценка времени/площади. Они видимы в contracts/fixtures или тексте UI и не
выдаются за интеграцию с физическим оборудованием.

## Слои и файлы

| Слой                    | Реализация                                               |
| ----------------------- | -------------------------------------------------------- |
| Screens/workflows       | `apps/resident-mobile/app/(tabs)`                        |
| Shared home selection   | `apps/resident-mobile/src/features/home/runtime.tsx`     |
| Query/lifecycle         | `packages/mobile-foundation/src/runtime/home-queries.ts` |
| Runtime transport       | `packages/api-client/src/index.ts`                       |
| Wire/permissions        | `packages/contracts/src/index.ts`                        |
| Authority/state machine | `services/simulator/src/index.ts`                        |
| HTTP boundary           | `services/api/src/app.ts`                                |
| Canonical variants      | `packages/test-fixtures/src/portfolio.ts`                |

## Human acceptance

Точная последовательность запуска и сценариев находится в `docs/demo-runbook.md`. До прохождения на
физическом Android и iPhone статус остаётся `review`; Android/iOS bundle exports доказывают
собираемость, но не визуальную корректность.
