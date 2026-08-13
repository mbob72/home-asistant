# ADR 0008: Fastify API над deterministic in-memory simulator

- Статус: accepted для прототипа
- Дата: 2026-08-13

## Контекст

Mobile clients нужен локально запускаемый авторитетный backend с short polling, командами и
воспроизводимыми отказами. Внешняя БД и message broker усложнили бы автономный прототип и reset.
Client-side mock не проверяет permission, idempotency и tenant isolation.

## Решение

`services/simulator` загружает canonical generated dataset в память, владеет mutable state, virtual
clock, revisions, command queue и audit. `services/api` публикует его через Fastify HTTP API.

- demo identity передаётся только явным `x-demo-user-id`;
- backend заново проверяет home/site/area scope и ownership каждого referenced resource;
- commands имеют idempotency key и accepted → terminal/unknown → reconciled lifecycle;
- snapshots атомарны, changes читаются по revision cursor;
- simulator control доступен только service identity;
- reset восстанавливает seed/epoch без внешнего состояния.

## Последствия

- API можно запустить одной командой и открыть с телефона в одной LAN;
- restart теряет выполненные demo-команды — это ожидаемо и эквивалентно reset;
- in-memory simulator не является production HA/storage решением;
- Fastify inject позволяет contract/integration tests без network port;
- wire contract поднят до 2.0.0, чтобы resident incident projection не содержал service-only text.
