# Resident complete prototype (Stage 7)

[Главная](Home) · [Resident core](Resident-Core) · [Архитектура](Architecture)

Stage 7 завершает resident prototype поверх vertical slice Stage 6: режимы, climate/air, глубокая
уборка, versioned automations, safety/resources и service consent доступны через один validated
runtime.

## Сценарии

| Область     | Реализация                                                          |
| ----------- | ------------------------------------------------------------------- |
| Modes       | home/away/night/vacation + independent overlays                     |
| Climate     | room setpoint, desired/actual, CO₂/humidity, delegated limits       |
| Cleaning    | 2 H01 robots, 4 patterns, controls, schedule/away, door/maintenance |
| Automations | create/version/toggle/delete, summary, priority explanation         |
| Safety      | perimeter, resident acknowledgement without resolution              |
| Resources   | power/energy/EV/water summary                                       |
| Service     | request, status, granular time-bound grant/revoke                   |

## Privacy projection

```mermaid
flowchart LR
    Identity["resident identity"] --> Scope["home + role + area + validity"]
    Scope --> Catalog["catalog projection"]
    Scope --> Plan["plan projection"]
    Scope --> Snapshot["snapshot projection"]
    Scope --> Changes["incremental changes projection"]
    Scope --> Commands["mutation enforcement"]
```

Child/guest не получают чужие rooms, markers, entities, telemetry, history, commands или cleaning
runs. После `validUntil` guest membership исчезает из списка домов и любой прямой запрос получает
`FORBIDDEN`. Service requests/grants не проецируются child/guest. UI повторяет ограничения для
понятности, но единственным authority остаётся simulator за API.

## Карта кода

- `apps/resident-mobile/app/(tabs)/cleaning.tsx` — cleaning workflow;
- `routines.tsx` — scenes, automations и journal;
- `settings.tsx` — modes, climate, safety, resources, service и roles;
- `packages/contracts` / `api-client` / `mobile-foundation` — wire и data runtime;
- `services/simulator` — permission, projections, lifecycle и virtual schedule;
- `services/api/src/resident-stage7.test.ts` — acceptance integration.

[Полная спецификация Stage 7](https://github.com/mbob72/home-asistant/blob/stages-2-7/docs/resident-complete-prototype.md)
и [runbook запуска](https://github.com/mbob72/home-asistant/blob/stages-2-7/docs/demo-runbook.md).
