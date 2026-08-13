# Stage 3 evidence — canonical data pipeline

- Статус: `review`
- Дата: 2026-08-13

## Реализовано

- curated manifest восьми домов с seed/epoch и ожидаемыми counts;
- deterministic TypeScript generator и committed dataset/manifest;
- 8 sites/homes, 14 floors/plans, 56 areas, 644 devices, 1420 entities и states;
- resident roles, service assignments/contracts/grant, scenes, automations и cleaning fixtures;
- mandatory H01–H08 incidents/maintenance variations;
- H01 completed cleaning и два robot devices; H06 blocked cleaning run;
- source model card/CC BY attribution без ложного IFC-derived provenance;
- contract, references, privacy-key, geometry bounds и reproducibility tests.

## Code review

Self-review проверил deterministic ordering, provenance, privacy, counts, reference integrity,
geometry bounds и отсутствие ручной зависимости generated JSON.

Исправлено до commit:

- plan/placement, automation condition и cleaning-area references первоначально не входили в общий
  validator — добавлены;
- source strategy могла создать ложное впечатление точной IFC-производной — H01 явно переведён в
  `curated`, добавлены ADR/model card/assumption;
- generated freshness включён в общую `npm run check`, а не оставлен отдельной ручной командой.

Открытые ограничения:

- binary IFC download/checksum и точная extraction не выполнены; это явно не считается passed;
- 7/30-day histories создаст virtual clock simulator Stage 4;
- schematic geometry не подходит для инженерных измерений.

## Verification

| Проверка                   | Результат                 |
| -------------------------- | ------------------------- |
| `npm run data:generate`    | passed                    |
| `npm run data:check`       | passed, byte-for-byte     |
| `npm run check`            | passed                    |
| Vitest                     | 5 suites, 18 tests passed |
| Contract/reference/privacy | 0 issues                  |
| Dataset SHA-256            | `3a374a…b34c0a`           |
| `git diff --check`         | passed                    |

## Ручная демонстрация

Открыть `data/generated/portfolio.manifest.json` и проверить H01–H08 counts/status. Изменить seed в
curated manifest: `npm run data:check` должен упасть. `npm run data:generate` создаёт согласованную
новую версию; изменение seed после проверки нужно отменить.
