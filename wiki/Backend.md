# Backend, polling и simulator

[Главная](Home) · [Архитектура](Architecture) · [Контракты](Contracts) · [Данные](Data) · [Полный runbook](https://github.com/mbob72/home-asistant/blob/stages-2-7/docs/backend.md)

Stage 4–7 дают Fastify API и deterministic in-memory simulator:

```mermaid
sequenceDiagram
    participant App
    participant API
    participant Sim as Simulator
    App->>API: GET snapshot
    API->>Sim: authorize + atomic projection
    Sim-->>App: revision 10
    App->>API: POST command + idempotency key
    API->>Sim: authorize referenced home/entity
    Sim-->>App: accepted
    App->>API: GET changes?since=10
    Sim-->>App: command + state, revision 13
```

Server state, revisions, virtual clock и audit принадлежат `services/simulator`. HTTP/auth/error
boundary принадлежит `services/api`. Mobile никогда не считается authorization authority.
В live HTTP-процессе virtual clock следует wall time на submit/poll, поэтому short polling доводит
команду до terminal state без служебного `advance`. Integration tests создают simulator в ручном
режиме и сохраняют полностью детерминированное управление временем.
Revision rewind после demo reset трактуется mobile runtime как gap: старый cache не merge-ится с
новой эпохой, а заменяется свежим snapshot.

Команда запуска: `npm run start:api`, порт 4100. Demo identities задаются header
`x-demo-user-id`. Resident snapshot не содержит service-only incident summary. Simulator reset и
управление outcome доступны только service identity.

Stage 7 добавляет versioned automations, service request/grant, resident acknowledgement и cleaning
state machine. Catalog, plan, snapshot, history и changes имеют backend projections по role/area;
child/guest не получают чужие metadata или telemetry. Acknowledgement жителя не меняет status
incident и не может выдаваться за resolution.

В self-review закрыты cross-home resource reference, anonymous simulator control, реально не
подключённые API tests, non-monotonic work order и unknown reconciliation. Evidence:
`reports/stage-4.md`.
