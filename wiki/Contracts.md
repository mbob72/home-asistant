# Контракты и права

[Главная](Home) · [Архитектура](Architecture) · [Полный документ](https://github.com/mbob72/home-asistant/blob/stages-2-7/docs/contracts.md)

Stage 2 добавляет backend-independent wire source of truth: Zod-схемы одновременно дают runtime
validation, TypeScript types и committed JSON Schema.

```mermaid
flowchart LR
    Schemas["@home/contracts<br/>Zod schemas"] --> Types["TypeScript types"]
    Schemas --> JSON["JSON Schema"]
    Schemas --> API["Stage 4 API validation"]
    Schemas --> Mobile["Stage 5 response validation"]
    Schemas --> Simulator["Stage 3/4 dataset"]
```

Ключевые решения:

- `device` отделён от его `entities`;
- stable catalog отделён от mutable `EntityState`;
- `reported`, `desired` и command lifecycle — разные факты;
- resident role всегда scoped через membership к дому, помещениям и времени;
- acknowledgement incident не равно resolution;
- dataset validator ищет duplicate IDs, dangling references и credential-like fields.

Текущая wire version — `2.1.0`: Stage 4 выделил resident incident projection без service-only text,
а Stage 7 добавил automation/support/acknowledgement responses и mode/overlay changes. Все responses
валидируются API schemas. JSON Schema: `contracts/domain.schema.json`. Полная permission matrix,
правила версионирования и команды проверки находятся в `docs/contracts.md`; evidence —
`reports/stage-2.md`.
