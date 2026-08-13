# ADR-0005: TanStack Query владеет server state и short polling

- Статус: accepted for Stage 1
- Дата: 2026-08-13
- Заменяет: собственный `packages/polling` spike

## Контекст

Первый Stage 1 spike содержал собственный `PollingCoordinator`: timer, pause/resume, retry delay,
`AbortController` и защиту от устаревших результатов. Для реального приложения дополнительно нужны
cache, query keys, deduplication, invalidation после команд, freshness, refetch после reconnect и
единые loading/error states. Сохранение отдельного coordinator дублировало бы query library и
создало два владельца server state.

## Решение

- TanStack Query 5 является единственным владельцем полученного server state и short-polling timer;
- каждый server document имеет scope-aware `queryKey`;
- polling задаётся через `refetchInterval`, а в background запрещён через
  `refetchIntervalInBackground: false`;
- активность экрана управляет `enabled`; отдельные timers в screens и cards запрещены;
- React Native `AppState` обновляет TanStack `focusManager`;
- при уходе приложения в background `QueryClient.cancelQueries()` отменяет активные запросы;
- API query functions обязаны передавать предоставленный `AbortSignal` в `fetch`/transport adapter;
- retry и bounded exponential delay задаются общими defaults `QueryClient`;
- AsyncStorage не является server-state cache и используется только для безопасных preferences;
- собственный `packages/polling` удалён.

## Реализация Stage 1

- `MobileQueryProvider` и lifecycle adapter: `packages/mobile-foundation/src/index.ts`;
- общая polling policy: `shortPollingQueryOptions()`;
- Resident query: `apps/resident-mobile/app/(tabs)/index.tsx`, 5 секунд;
- Technician portfolio query: `apps/technician-mobile/app/(tabs)/index.tsx`, 15 секунд;
- оба root layouts создают отдельный `QueryClient` через `MobileQueryProvider`.

Query functions пока возвращают mock pulse. После появления API их query keys и lifecycle
сохраняются, а реализации заменяются типизированным `packages/api-client`.

## Последствия

- cache, freshness, deduplication, retry, cancellation и invalidation не реализуются повторно;
- server state не копируется в UI store;
- role/route UI state и renderer camera остаются вне Query cache;
- reconnect-awareness потребует подключения React Native network adapter к `onlineManager`;
- persistent offline cache добавляется отдельным решением после определения privacy и retention;
- изменение polling cadence остаётся policy приложения или server recommendation, но исполняется
  TanStack Query.

## Источники

- <https://tanstack.com/query/latest/docs/framework/react/react-native>
- <https://tanstack.com/query/latest/docs/framework/react/reference/useQuery>
- <https://tanstack.com/query/latest/docs/framework/react/guides/query-functions>
