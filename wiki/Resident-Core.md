# Resident core (Stage 6)

[Главная](Home) · [Архитектура](Architecture) · [Mobile foundation](Mobile-Foundation)

Stage 6 соединяет resident screens с авторитетным API: выбор дома, summary, этаж/комната, управление
светом и шторами, световые паттерны и журнал действий работают на H01.

## Поток данных

```mermaid
sequenceDiagram
    participant Resident
    participant Screen
    participant Query as TanStack Query
    participant API
    participant Simulator
    Resident->>Screen: изменить свет
    Screen->>API: POST command + idempotency key
    API->>Simulator: permission + scope check
    Simulator-->>Query: accepted + desired
    Query-->>Screen: ожидание actual
    Query->>API: GET changes?since=revision
    API->>Simulator: incremental changes
    Simulator-->>Screen: succeeded/partial/failed + reported
```

## Карта файлов

| Слой                | Файлы                                                                           |
| ------------------- | ------------------------------------------------------------------------------- |
| Composition         | `apps/resident-mobile/app/_layout.tsx`, `(tabs)/_layout.tsx`                    |
| Resident workflow   | `(tabs)/index.tsx`, `plan.tsx`, `routines.tsx`, `src/features/home/runtime.tsx` |
| Presentation        | `packages/ui-kit`, `packages/floor-plan`                                        |
| Data orchestration  | `packages/mobile-foundation/src/runtime/home-queries.ts`                        |
| Transport/contracts | `packages/api-client`, `packages/contracts`                                     |
| Authority           | `services/api`, `services/simulator`                                            |

## Инварианты

- UI скрывает или объясняет недоступное действие, но право всегда повторно проверяет backend.
- `accepted` не равно выполнено: desired и actual показываются отдельно.
- Preview сцены не меняет actual telemetry.
- Child/guest не видят household activity других пользователей.
- Plan и список используют один selected area.

Точный acceptance checklist находится в
[`docs/resident-core.md`](https://github.com/mbob72/home-asistant/blob/stages-2-7/docs/resident-core.md),
а результаты ревью — в
[`reports/stage-6.md`](https://github.com/mbob72/home-asistant/blob/stages-2-7/reports/stage-6.md).
