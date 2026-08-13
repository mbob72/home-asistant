# ADR-0002: раздельная навигация и владельцы состояния

- Статус: accepted for Stage 1
- Дата: 2026-08-13

## Решение

- Expo Router создаёт независимые route trees Resident и Technician;
- общие packages не содержат navigation routes и application workflows;
- авторитетные server documents и polling state принадлежат TanStack Query;
- локальные пользовательские preferences хранятся через AsyncStorage adapter;
- credentials в будущем хранятся только через secure storage, не AsyncStorage;
- camera/gesture state принадлежит renderer;
- short polling задаётся query options, учитывает AppState и active screen; детали зафиксированы в
  ADR-0005.

## Обоснование

У двух клиентов разные пользователи, mental model и permission projections. Общая route/workflow
модель быстро превратилась бы в условный UI. При этом transport, polling, domain types и визуальные
primitives можно безопасно разделять.

## Последствия

- видимость вкладки не является authorization;
- server state не копируется последовательно в UI store;
- каждый foreground scope имеет один TanStack query owner;
- Stage 2 обязан заменить mock values runtime-validated contracts.
