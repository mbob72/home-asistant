# Stage 4 evidence — authoritative API, polling и simulator

- Статус: `review`
- Дата: 2026-08-13

## Реализовано

- Fastify HTTP service и deterministic in-memory simulator;
- mock identities, scoped homes и assigned service portfolio;
- catalog, prepared plans, resident snapshot, incremental changes и history;
- idempotent commands, delayed outcomes, partial/failure/unknown and reconciliation;
- optimistic scene updates, incident/work-order transitions и audit;
- virtual clock pause/advance/reset и next-outcome control;
- standard error envelope, ETag, revision cursor и poll recommendation;
- OpenAPI route inventory + JSON Schema freshness in the common check.

## Code review

Self-review проведён по tenant isolation, resource ownership, privacy projection, idempotency,
concurrency, monotonic lifecycles, deterministic reset и runtime startup.

Найдено и исправлено до commit:

- command сначала проверял home membership, но не ownership referenced entity — добавлена явная
  проверка entity/scene/cleaning resource → home и regression test;
- resident snapshot использовал full service incident — выделена resident projection без
  `serviceSummary`, contract корректно поднят с 1.0.0 до 2.0.0;
- simulator control был anonymous — теперь требует service assignment;
- Vitest сначала не включал `services/**/*.test.ts` — include расширен, поэтому API tests реально
  выполняются;
- `unknown` был terminal fixture без reconciliation — добавлено позднее authoritative outcome;
- work order мог перескочить из assigned сразу в completed — добавлен monotonic guard.

Открытые ограничения:

- in-memory state, mock header identity и отсутствие production rate limiter;
- service grant enforcement для risky device commands будет расширяться с technician workflow;
- single-process load test — baseline, не capacity benchmark.

## Verification

| Проверка                               | Результат                 |
| -------------------------------------- | ------------------------- |
| `npm run check`                        | passed                    |
| Vitest                                 | 6 suites, 29 tests passed |
| API permission/idempotency/concurrency | passed                    |
| 40 concurrent empty polling requests   | same revision, passed     |
| Cross-home resource regression         | rejected 403              |
| Resident service-field privacy         | passed                    |
| Unknown → succeeded reconciliation     | passed                    |
| OpenAPI/JSON Schema/data freshness     | passed                    |
| `npm run start:api` + real curl        | HTTP 200                  |
| `git diff --check`                     | passed                    |

## Ручная демонстрация

Запустить `npm run start:api`, выполнить health/homes/changes команды из `docs/backend.md`. Отправить
command, сделать simulator `advance` на 1000 ms и прочитать changes с исходного revision. Повтор того
же idempotency key должен вернуть тот же command id.
