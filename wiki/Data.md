# Данные восьми домов

[Главная](Home) · [Архитектура](Architecture) · [Контракты](Contracts) · [Полная спецификация](https://github.com/mbob72/home-asistant/blob/stages-2-7/docs/prototype-mock-data.md)

Stage 3 даёт один воспроизводимый dataset двум приложениям, backend и simulator:

```mermaid
flowchart LR
    Curated["curated portfolio.json<br/>seed + epoch + 8 scenarios"] --> Generator["@home/test-fixtures"]
    Contracts["@home/contracts"] --> Generator
    Generator --> Dataset["portfolio.dataset.json"]
    Generator --> Manifest["counts + SHA-256 + validation"]
    Dataset --> API["Stage 4 simulator/API"]
```

Фактические counts: 8 homes, 14 prepared floor scenes, 56 areas, 644 devices, 1420 entities и
initial states. H01 — полный resident fixture, H02 heating, H03 vacation/degraded link, H04 leak, H05
energy, H06 blocked robot, H07 common-cause gateway, H08 normal/maintenance.

Stage 7 уточняет resident fixtures: H01 имеет ровно два cleaning robot, четыре patterns и
mode/schedule cleaning automations; H06 содержит maintenance block. Supervisor H01 имеет demo access
к H03/H06, а отдельная H04 identity показывает emergency safety variation.

Все identities, locations, devices, bindings и events синтетические. Coordinates приблизительные.
H01 plan имеет `curated` provenance: Duplex Apartment используется как reference с attribution, но
текущая версия не выдаёт schematic geometry за точную IFC extraction.

`npm run data:check` требует byte-for-byte воспроизводимость и запускается внутри общей проверки.
Подробные результаты: `data/reports/data-quality.md` и `reports/stage-3.md`.
