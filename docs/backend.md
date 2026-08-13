# Backend и simulator прототипа

- Статус: Stage 4–7 `review`
- HTTP: Fastify, по умолчанию `0.0.0.0:4100`
- State owner: `services/simulator`
- Contract: `@home/contracts` 2.1.0

## Запуск

```bash
npm install
npm run start:api
```

Проверка:

```bash
curl http://127.0.0.1:4100/health
curl -H 'x-demo-user-id: user-h01-adult' http://127.0.0.1:4100/v1/homes
curl -H 'x-demo-user-id: user-h01-adult' \
  'http://127.0.0.1:4100/v1/homes/home-h01/changes?since=1'
```

Для физического Android вместо `127.0.0.1` нужен LAN IP компьютера; телефон и компьютер должны быть
в одной сети, а firewall — разрешать входящий TCP 4100. Stage 5 добавляет app environment для URL.

## Demo identities

| ID                        | Scope                        |
| ------------------------- | ---------------------------- |
| `user-h01-child`          | H01, одно назначенное area   |
| `user-h01-guest`          | H01, временный limited scope |
| `user-h01-adult`          | H01 daily management         |
| `user-h01-supervisor`     | H01 full resident scope      |
| `user-service-dispatcher` | все 8 assigned sites         |
| `user-service-engineer`   | все 8 assigned sites         |
| `user-service-field`      | все 8 assigned sites         |

## Routes

| Method     | Route                                       | Назначение                       |
| ---------- | ------------------------------------------- | -------------------------------- |
| GET        | `/health`                                   | liveness/contract version        |
| GET        | `/v1/session`, `/v1/homes`, `/v1/portfolio` | identity и доступные объекты     |
| GET        | `/v1/homes/:id/catalog`                     | stable metadata                  |
| GET        | `/v1/homes/:id/plans/:floorId`              | prepared plan                    |
| GET        | `/v1/homes/:id/snapshot`                    | atomic resident projection       |
| GET        | `/v1/homes/:id/changes?since=N`             | short-polling changes            |
| GET        | `/v1/homes/:id/history/:entityId?hours=N`   | scoped deterministic trend       |
| GET        | `/v1/homes/:id/activity`                    | privacy-aware resident journal   |
| GET        | `/v1/homes/:id/support`                     | contract, grants и requests      |
| POST       | `/v1/commands`                              | idempotent household command     |
| PUT        | `/v1/homes/:id/scenes/:sceneId`             | optimistic scene create/update   |
| PUT/DELETE | `/v1/homes/:id/automations/:id`             | versioned automation lifecycle   |
| POST       | `/v1/homes/:id/service-requests`            | resident service request         |
| POST       | `/v1/homes/:id/service-grants[/:id/revoke]` | consent grant lifecycle          |
| POST       | `/v1/homes/:id/incidents/:id/acknowledge`   | acknowledgement, не resolution   |
| POST       | `/v1/incidents/:id/transitions`             | monotonic incident lifecycle     |
| POST       | `/v1/work-orders/:id/transitions`           | monotonic work-order lifecycle   |
| GET        | `/v1/audit?siteId=...`                      | assigned service audit           |
| POST       | `/v1/simulator/control`                     | service-only reset/clock/outcome |

OpenAPI inventory: `services/api/openapi.json`. Full runtime JSON schemas:
`contracts/domain.schema.json`. Оба файла имеют freshness checks в `npm run check`.

## Polling semantics

- client сначала получает snapshot и его revision;
- затем запрашивает changes `since=<revision>`;
- `toRevision` становится следующим cursor даже при пустом `changes`;
- сервер возвращает `x-poll-after-ms` и `recommendedPollMs` (сейчас 5000);
- GET не двигает revision; параллельные clients видят один authoritative order;
- command `unknown` остаётся активной, затем simulator публикует итог через тот же change log.
- если demo reset откатывает revision, mobile распознаёт rewind, отбрасывает incremental cache и
  заново получает authoritative snapshot;
- запущенный HTTP server синхронизирует virtual clock с wall time при submit/poll, поэтому обычная
  mobile-команда сама проходит `accepted → terminal` примерно за секунду;
- injected simulator в integration tests остаётся детерминированным: его время меняется только
  явным `advance`.

## Simulator control

Все запросы требуют service identity header. Доступны `reset`, `pause`, `advance` и
`next_command_outcome`; они нужны для точных failure/time сценариев, а не для обычного исполнения
команд из приложения. Например:

```bash
curl -X POST -H 'content-type: application/json' \
  -H 'x-demo-user-id: user-service-dispatcher' \
  -d '{"action":"advance","milliseconds":1000}' \
  http://127.0.0.1:4100/v1/simulator/control
```

## Ограничения

- state in-memory и сбрасывается при restart;
- demo identity header не является production authentication;
- rate limiting/persistent pagination отсутствуют;
- schedule parser ограничен canonical fixtures и не заменяет production scheduler;
- HTTPS, production secrets, database и multi-instance coordination вне прототипа.
