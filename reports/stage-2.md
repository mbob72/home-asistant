# Stage 2 evidence — contracts, permissions и lifecycle

- Статус: `review`
- Дата: 2026-08-13
- Commit: заполняется Git после фиксации этапа

## Реализовано

- `@home/contracts` с Zod runtime schemas и выведенными TypeScript types;
- пространство, каталог, prepared plan, resident/service/operational domain;
- structured state values и command intents без `any` payload;
- scoped resident permission matrix;
- command и incident transition guards;
- atomic snapshot, incremental changes и error envelope;
- cross-record validator для duplicate IDs, dangling references и credential-like fields;
- generated JSON Schema и positive/negative/forward-compatible examples.

## Code review

Проведён self-review всего Stage 2 diff по границам зависимостей, authorization inputs, lifecycle,
wire stability, privacy и generated artifacts.

Найдено и исправлено до commit:

- generation сначала не имела freshness-проверки — добавлен отдельный deterministic check;
- examples существовали только как документация — подключены к Vitest;
- dataset validation дополнена рекурсивным поиском credential-like keys;
- неиспользуемый локальный index выявлен ESLint и удалён.

Открытые ограничения:

- первая версия не имеет реальной предыдущей major-версии для migration fixture;
- service permission evaluator будет реализован вместе с backend на Stage 4;
- schema не доказывает корректность самого dataset — это gate Stage 3.

## Verification

| Проверка                                        | Результат                       |
| ----------------------------------------------- | ------------------------------- |
| `npm run contracts:generate`                    | passed                          |
| `npm run contracts:check`                       | passed                          |
| `npm run check`                                 | passed                          |
| Vitest                                          | 4 suites, 13 tests passed       |
| `git diff --check`                              | passed                          |
| Поиск `any`/unstructured contract payload       | none                            |
| Поиск credential-like keys в fixtures/contracts | только код защитного валидатора |

## Ручная проверка

Открыть `contracts/domain.schema.json`, `contracts/examples` и `docs/contracts.md`; изменить schema без
перегенерации и убедиться, что `npm run contracts:check` завершится ошибкой, затем восстановить через
`npm run contracts:generate`.
