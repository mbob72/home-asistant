# ADR 0007: воспроизводимый synthetic-first portfolio

- Статус: accepted для прототипа
- Дата: 2026-08-13

## Контекст

Два клиента и backend должны разрабатываться на одинаковых восьми домах. Загрузка и разбор IFC в
каждой среде сделали бы сборку зависимой от сети, Python/IfcOpenShell и состояния внешнего файла.
Кроме того, нельзя называть вручную подготовленный plan производным от IFC без проверяемого mapping.

## Решение

Маленький curated manifest `data/curated/portfolio.json` и TypeScript generator создают весь dataset
с фиксированными seed/epoch/order. H01 plan честно помечен `curated`; H02–H08 — `synthetic`. Duplex
Apartment остаётся архитектурным reference с model card и attribution, но его binary/GlobalIds не
включаются в текущую версию данных.

Generated JSON хранится в Git, но не редактируется вручную. `npm run data:check` строит результат в
памяти и требует byte-for-byte совпадения dataset и manifest. Dataset проходит Zod и cross-reference
validation.

## Последствия

- clone репозитория достаточно для полного demo без внешних источников;
- provenance не преувеличивает BIM fidelity;
- точная IFC geometry потребует отдельной новой версии generator/provenance;
- 644 devices / 1420 entities — проверяемый fixture, не capacity benchmark;
- точные частные адреса и реальные личности не появляются в данных.
