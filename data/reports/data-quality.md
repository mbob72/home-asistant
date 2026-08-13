# Отчёт о качестве canonical dataset

- Dataset: `home-service-eight-homes-v1`
- Seed: `20260813`
- Epoch: `2026-08-13T12:00:00.000+00:00`
- Generator: `1.0.0`
- Contract: `2.0.0`
- SHA-256: `de6408db5e2c2f9dc310396645de6f4dfbd6fc746534bf2a09e105f2ee8b77a7`

## Результат

| Проверка                  | Результат |
| ------------------------- | --------- |
| Zod contract              | passed    |
| Duplicate IDs             | passed    |
| Dangling references       | passed    |
| Credential-like keys      | passed    |
| Plan/marker bounds        | passed    |
| Same-seed reproducibility | passed    |
| Generated freshness       | passed    |

## Counts

| Дом       | Устройства | Entities | Помещения | Initial incident |
| --------- | ---------: | -------: | --------: | ---------------- |
| H01       |        108 |      245 |         8 | warning          |
| H02       |         82 |      180 |         8 | major            |
| H03       |         61 |      132 |         8 | degraded/offline |
| H04       |         73 |      154 |         4 | critical         |
| H05       |         96 |      218 |         8 | warning          |
| H06       |         89 |      201 |         8 | blocked robot    |
| H07       |         77 |      169 |         8 | common cause     |
| H08       |         58 |      121 |         4 | none/maintenance |
| **Итого** |    **644** | **1420** |    **56** | **7 incidents**  |

Дополнительно: 14 этажей/plans, 1420 initial states, 35 synthetic users, 4 work orders.

## Происхождение

- `data/curated/portfolio.json`: curated scenario manifest;
- H01 floor scenes: curated schematic, Duplex Apartment только reference;
- H02–H08 geometry/catalog/state: synthetic;
- users, approximate coordinates, bindings, events и history: synthetic;
- source IFC binaries, real addresses, contacts, credentials и camera media отсутствуют.

## Ограничения

- H01 plan не является точной BIM-производной; это осознанно отражено provenance;
- room polygons — schematic rectangles, пригодные для UX/API, но не для строительных измерений;
- histories генерируются simulator на Stage 4, текущий dataset содержит initial state;
- privacy scan проверяет структуру и тестовые шаблоны, но не заменяет production DLP;
- counts являются fixture contract и не заявляют предел производительности.
