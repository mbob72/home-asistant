# Доска этапов

| Этап       | Статус   | Примечание                                                   |
| ---------- | -------- | ------------------------------------------------------------ |
| Stage 0    | accepted | продукт, сценарии, восемь домов и roadmap приняты 2026-08-13 |
| Stage 1    | review   | код и bundles готовы; ожидается визуальная проверка          |
| Stage 2    | review   | contracts и permissions готовы; см. `reports/stage-2.md`     |
| Stage 3–12 | planned  | см. `docs/development-roadmap.md`                            |

## Stage 1

- [x] Зафиксировать исходную среду и официальные источники.
- [x] Создать npm monorepo и два Expo приложения.
- [x] Добавить shared domain, UI kit, plan и mobile query foundation.
- [x] Создать resident visual shell и floor-plan spike.
- [x] Создать technician portfolio и native-map spike.
- [x] Добавить local persistence и AppState-aware TanStack Query polling.
- [x] Добавить Maestro smoke flows.
- [x] Установить зависимости и согласовать их версии через Expo.
- [x] Пройти format/lint/type/unit checks.
- [x] Пройти Expo Doctor и bundle exports.
- [x] Проверить доступные Android/iOS runtime targets и записать ограничения среды.
- [x] Записать итоговые evidence и limitations.
- [x] Передать команды визуального запуска и перевести Stage 1 в review.
- [ ] Получить визуальную обратную связь на Android/iOS и принять либо доработать Stage 1.

## Stage 2

- [x] Описать runtime contracts пространства, каталога и prepared plan.
- [x] Описать resident/service roles, scoped permissions и grants.
- [x] Описать scenes, automations, cleaning lifecycle, incidents и work orders.
- [x] Разделить command intent, desired и actual state.
- [x] Добавить snapshot/change-set/error wire envelopes.
- [x] Добавить JSON Schema generation/freshness check и examples.
- [x] Покрыть permissions и lifecycle unit tests.
- [x] Провести code review, устранить замечания и обновить Wiki.
- [ ] Подтвердить API enforcement на Stage 4.
