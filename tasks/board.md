# Доска этапов

| Этап       | Статус   | Примечание                                                   |
| ---------- | -------- | ------------------------------------------------------------ |
| Stage 0    | accepted | продукт, сценарии, восемь домов и roadmap приняты 2026-08-13 |
| Stage 1    | review   | код и bundles готовы; ожидается визуальная проверка          |
| Stage 2    | review   | contracts и permissions готовы; см. `reports/stage-2.md`     |
| Stage 3    | review   | 8 домов воспроизводятся; см. `reports/stage-3.md`            |
| Stage 4    | review   | API/simulator готовы; см. `reports/stage-4.md`               |
| Stage 5    | review   | mobile runtime готов; см. `reports/stage-5.md`               |
| Stage 6    | review   | resident core готов; см. `reports/stage-6.md`                |
| Stage 7    | review   | resident prototype готов; см. `reports/stage-7.md`           |
| Stage 8–12 | planned  | см. `docs/development-roadmap.md`                            |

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
- [x] Подтвердить API enforcement на Stage 4.

## Stage 3

- [x] Создать curated manifest, fixed seed и scenario epoch.
- [x] Сгенерировать 8 homes, plans, 644 devices и 1420 entities/states.
- [x] Добавить residents, service assignments, scenes, automations, cleaning и incidents.
- [x] Покрыть обязательные вариации H01–H08.
- [x] Валидировать contracts, references, privacy и geometry bounds.
- [x] Добавить byte-for-byte freshness/reproducibility check.
- [x] Зафиксировать model card, license attribution и честный provenance.
- [x] Провести code review, устранить замечания и обновить Wiki.
- [ ] При необходимости продукта добавить точный IFC download/audit/extraction pipeline.

## Stage 4

- [x] Реализовать session, home, portfolio, catalog, plan, snapshot, changes и history API.
- [x] Реализовать idempotent commands и optimistic concurrency.
- [x] Реализовать virtual clock, reset и управляемые command outcomes.
- [x] Enforce resident home/area и service site assignment на backend.
- [x] Добавить incident/work-order lifecycle и audit.
- [x] Добавить resident privacy projection и version contract 2.0.0.
- [x] Проверить parallel polling, unknown reconciliation и restart/reset semantics.
- [x] Сгенерировать и проверять OpenAPI/JSON Schema.
- [x] Провести code review, устранить замечания и обновить Wiki.

## Stage 5

- [x] Добавить runtime-validated API client и structured errors.
- [x] Добавить identity-scoped query keys и revision merge.
- [x] Связать AppState, screen focus и NetInfo с TanStack Query.
- [x] Добавить SecureStore identity и clear cache при смене роли.
- [x] Добавить environment API URL без зашитого адреса телефона.
- [x] Добавить loading/empty/error/stale/offline UI states.
- [x] Подключить оба dashboard к live API и identity selectors.
- [x] Пройти tests, Expo Doctor и Android/iOS exports.
- [x] Провести code review, устранить замечания и обновить Wiki.

## Stage 6

- [x] Добавить shared home selection и multi-home supervisor.
- [x] Связать summary, catalog, plan и snapshot с live API.
- [x] Реализовать свет, dimming, tunable white и шторы через commands.
- [x] Показывать desired отдельно от actual telemetry.
- [x] Реализовать create/update/preview/run lighting pattern и version conflict.
- [x] Реализовать partial execution и privacy-aware activity journal.
- [x] Проверить child/guest/adult/supervisor permissions на backend.
- [x] Пройти tests и freshness checks.
- [x] Провести code review, устранить замечания и обновить Wiki.
- [ ] Пройти human visual/accessibility acceptance на Android/iOS.

## Stage 7

- [x] Реализовать primary modes, overlays, routines и presence privacy.
- [x] Реализовать climate/air telemetry, setpoints и role/area limits.
- [x] Реализовать H01 two-robot cleaning и H06 maintenance flow.
- [x] Добавить schedule/after-away, pause/resume/skip/return/cancel и closed-door partial.
- [x] Реализовать versioned automation create/toggle/delete и conflict explanation.
- [x] Реализовать perimeter, safety acknowledgement без resolution и resource summary.
- [x] Реализовать service request, status, grant и revoke.
- [x] Закрыть backend privacy projection для child/guest reads и changes.
- [x] Пройти contracts/data/OpenAPI, regression и Stage 7 integration tests.
- [x] Провести code review, устранить замечания и обновить Wiki.
- [ ] Пройти human visual/accessibility acceptance на физическом Android и iPhone.
