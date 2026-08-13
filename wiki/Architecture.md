# Текущая архитектура по слоям

[Главная](Home) · [Roadmap](https://github.com/mbob72/home-asistant/blob/main/docs/development-roadmap.md) · [ADR](https://github.com/mbob72/home-asistant/tree/main/docs/adr) · [Evidence](https://github.com/mbob72/home-asistant/blob/main/reports/stage-1.md)

Страница описывает фактически реализованные Stage 1–7. `packages/contracts` является wire source of
truth, `packages/test-fixtures` и `data` владеют canonical portfolio, `services/api` и
`services/simulator` — авторитетным runtime; `api-client` и общий mobile runtime подключают клиенты.

## Архитектурные принципы

1. Resident и Technician — два самостоятельных приложения, а не один UI с условными вкладками.
2. Общий код содержит primitives и механизмы, но не workflows конкретной роли.
3. Предметная модель не зависит от React Native, Expo, storage или transport.
4. Stable metadata, mutable server state, UI-only state и renderer state имеют разных владельцев.
5. TanStack Query владеет server state и short polling; polling работает только для активного экрана
   и активного приложения.
6. Raw IFC, credentials, реальные персональные данные и точные адреса домов не попадают в клиенты.
7. `packages/contracts` задаёт runtime-валидируемую wire-модель; backend остаётся единственным местом
   фактической проверки прав.

## Схема слоёв

```mermaid
flowchart TB
    Composition["1 · App composition<br/>Expo root · providers · navigation"]
    Features["2 · Application / features<br/>resident и technician workflows"]
    Presentation["3 · Presentation / rendering<br/>screens · UI kit · floor plan · map"]
    Data["4 · State and data orchestration<br/>TanStack Query · focus · persistence"]
    Domain["5 · Domain и contracts<br/>Zod wire schemas · fixtures · selectors"]
    Infra["6 · Infrastructure and platform<br/>QueryClient · AsyncStorage · AppState · native SDK"]

    Composition --> Features
    Features --> Presentation
    Features --> Data
    Features --> Domain
    Presentation --> Domain
    Data --> Domain
    Data --> Infra
    Fixtures["Offline data pipeline<br/>curated → generated"] --> Domain
    API["Backend API<br/>validation · auth · HTTP"] --> Simulator["Simulator<br/>state · revisions · clock"]
    Simulator --> Domain
    Mobile["Mobile runtime<br/>query · lifecycle · secure identity"] --> API
    Presentation --> Infra
```

Зависимости направлены сверху вниз. Нижние слои не импортируют приложения. Между двумя route trees
нет прямых импортов.

## Слой 1 — App composition и навигация

Ответственность слоя — поднять Expo runtime, подключить корневые native providers и собрать дерево
навигации конкретного клиента.

| Область              | Текущая реализация                                                                                                                                     |
| -------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Resident root        | [`apps/resident-mobile/app/_layout.tsx`](https://github.com/mbob72/home-asistant/blob/main/apps/resident-mobile/app/_layout.tsx)                       |
| Resident tabs        | [`apps/resident-mobile/app/(tabs)/_layout.tsx`](https://github.com/mbob72/home-asistant/blob/main/apps/resident-mobile/app/%28tabs%29/_layout.tsx)     |
| Technician root      | [`apps/technician-mobile/app/_layout.tsx`](https://github.com/mbob72/home-asistant/blob/main/apps/technician-mobile/app/_layout.tsx)                   |
| Technician tabs      | [`apps/technician-mobile/app/(tabs)/_layout.tsx`](https://github.com/mbob72/home-asistant/blob/main/apps/technician-mobile/app/%28tabs%29/_layout.tsx) |
| Native configuration | `app.json` каждого приложения                                                                                                                          |

Корневые layouts подключают `MobileQueryProvider`, `GestureHandlerRootView`, Reanimated, status bar и
Expo Router stack. Tab layouts определяют независимую информационную архитектуру клиентов.

Слой не должен содержать:

- правила ролей и разрешений;
- обработку incidents или команд;
- polling intervals и merge server state;
- геометрию плана и стили конкретного экрана.

## Слой 2 — Application features и workflows

Слой выражает пользовательские намерения: что житель или сотрудник хочет увидеть и сделать.
Orchestration Resident prototype пока компактно находится в screen-файлах и feature context.

### Resident Mobile

| Экран                                                                                                                      | Ответственность                                    |
| -------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------- |
| [`index.tsx`](https://github.com/mbob72/home-asistant/blob/stages-2-7/apps/resident-mobile/app/%28tabs%29/index.tsx)       | live overview и выбор назначенного дома            |
| [`plan.tsx`](https://github.com/mbob72/home-asistant/blob/stages-2-7/apps/resident-mobile/app/%28tabs%29/plan.tsx)         | этаж/комната, prepared plan и device commands      |
| [`routines.tsx`](https://github.com/mbob72/home-asistant/blob/stages-2-7/apps/resident-mobile/app/%28tabs%29/routines.tsx) | lighting pattern create/preview/run и журнал       |
| `cleaning.tsx`                                                                                                             | patterns, robots и cleaning lifecycle              |
| [`settings.tsx`](https://github.com/mbob72/home-asistant/blob/stages-2-7/apps/resident-mobile/app/%28tabs%29/settings.tsx) | modes, climate, safety, resources, service и roles |

### Technician Mobile

| Экран                                                                                                                    | Ответственность                                   |
| ------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------- |
| [`index.tsx`](https://github.com/mbob72/home-asistant/blob/main/apps/technician-mobile/app/%28tabs%29/index.tsx)         | портфель восьми домов и risk-first сортировка     |
| [`map.tsx`](https://github.com/mbob72/home-asistant/blob/main/apps/technician-mobile/app/%28tabs%29/map.tsx)             | приблизительное географическое положение объектов |
| [`incidents.tsx`](https://github.com/mbob72/home-asistant/blob/main/apps/technician-mobile/app/%28tabs%29/incidents.tsx) | очередь аварий и SLA-контекст                     |
| [`work.tsx`](https://github.com/mbob72/home-asistant/blob/main/apps/technician-mobile/app/%28tabs%29/work.tsx)           | work orders и выездные задачи                     |

Для роста после прототипа крупный `settings.tsx` следует разделить на system features/use cases, а
screen оставить композицией view models и presentation components.

Слой не должен:

- реализовывать таймеры polling вручную;
- сохранять server state в UI preferences;
- решать права только скрытием кнопки;
- напрямую разбирать transport payload.

## Слой 3 — Presentation и rendering

Presentation превращает подготовленное состояние во view и сообщает наверх о пользовательских
действиях. Она не определяет business lifecycle.

### Общий UI kit

[`packages/ui-kit`](https://github.com/mbob72/home-asistant/tree/main/packages/ui-kit) содержит palette,
spacing и простые компоненты `Screen`, `Hero`, `Card`, `Metric`, `StatusPill`, `ActionButton`.

UI kit может знать о React Native и визуальных tone, но не знает:

- домашние роли;
- incident transitions;
- API endpoints;
- маршруты Resident или Technician.

### План этажа

[`packages/floor-plan`](https://github.com/mbob72/home-asistant/tree/main/packages/floor-plan) владеет:

- SVG rendering подготовленного 2D-плана;
- pan/pinch и camera state через Gesture Handler/Reanimated;
- hit selection помещения;
- текстовым accessibility fallback;
- визуальным представлением markers.

Renderer получает `rooms`, `devices`, `selectedRoomId` и callback. Он не запрашивает устройства и не
решает, имеет ли пользователь право ими управлять. Camera state и Reanimated `SharedValue` живут
внутри renderer и исчезают вместе с ним.

### Карта портфеля

Native map пока принадлежит Technician feature и использует `react-native-maps`. На экран передаются
смещённые mock coordinates. Точные частные адреса и геолокация сотрудника в Stage 1 отсутствуют.

## Слой 4 — State и data orchestration

[`packages/mobile-foundation`](https://github.com/mbob72/home-asistant/tree/main/packages/mobile-foundation)
адаптирует общие механизмы к React Native lifecycle.

### TanStack Query lifecycle

`MobileQueryProvider` создаёт один `QueryClient` на приложение. Dashboard использует `useQuery`,
scope-aware `queryKey`, `enabled` от screen focus и общий `shortPollingQueryOptions()`.

```mermaid
sequenceDiagram
    participant Screen
    participant Query as TanStack Query
    participant AppState
    participant Foundation as MobileQueryProvider
    participant Focus as focusManager
    participant Source as queryFn / future API

    Screen->>Query: enabled = true, refetchInterval
    AppState->>Focus: active
    Query->>Source: queryFn({ AbortSignal })
    Source-->>Query: typed snapshot
    Query-->>Screen: cached data + dataUpdatedAt
    AppState->>Foundation: background
    Foundation->>Focus: setFocused(false)
    Foundation->>Query: cancelQueries()
    Query->>Source: abort active request
```

Query functions вызывают типизированный API client и передают ему `AbortSignal`. Cache, retry,
freshness, deduplication и polling timer принадлежат TanStack Query, а не screen component.

### `usePersistedString`

Hook хранит только безопасную preference — выбранную демонстрационную роль. AsyncStorage не
используется для credentials, grants, точного offline-пакета дома или авторитетного server state.

## Слой 5 — Domain

### Wire contracts (Stage 2)

[`packages/contracts`](https://github.com/mbob72/home-asistant/tree/stages-2-7/packages/contracts)
содержит Zod runtime schemas, permission/lifecycle guards и cross-record validation. Generated
`contracts/domain.schema.json` проверяется на freshness в общей команде `npm run check`. Подробности:
[Контракты и права](Contracts).

[`packages/domain`](https://github.com/mbob72/home-asistant/tree/main/packages/domain) сейчас содержит:

- `ServiceSite`, `OperationalStatus`, `ResidentRoom`;
- canonical mock portfolio из восьми домов;
- mock rooms North House;
- чистую сортировку объектов по требуемому вниманию.

Domain не импортирует React, React Native, Expo, storage, map или transport. Это позволяет
использовать одни понятия в двух клиентах и позже — в simulator/backend tests.

Stage 1 types в `packages/domain` остаются вспомогательными visual fixtures. Wire source of truth —
`packages/contracts` с Zod runtime validation и версионированными generated schemas.

## Слой 6 — Infrastructure и platform adapters

TanStack Query исполняет short-polling timer, bounded retry, cache, deduplication и cancellation.
[`packages/mobile-foundation`](https://github.com/mbob72/home-asistant/tree/main/packages/mobile-foundation)
содержит общие QueryClient defaults и React Native adapter:

- `AppState` обновляет глобальный `focusManager`;
- background вызывает `cancelQueries()`;
- `shortPollingQueryOptions()` запрещает background polling;
- Query functions получают стандартный `AbortSignal`;
- AsyncStorage отдельно хранит только безопасные preferences.

Native map, SVG и gestures остаются platform adapters presentation-слоя. Собственных polling timers
и отдельного polling store в проекте больше нет.

## Offline data pipeline (Stage 3)

[`packages/test-fixtures`](https://github.com/mbob72/home-asistant/tree/stages-2-7/packages/test-fixtures)
читает небольшой curated manifest и детерминированно создаёт `data/generated`. Pipeline зависит от
contracts, но не от приложений или backend. Generated dataset нельзя редактировать вручную; freshness
и SHA проверяет общая команда. Подробности: [Данные восьми домов](Data).

## Backend runtime (Stage 4)

[`services/api`](https://github.com/mbob72/home-asistant/tree/stages-2-7/services/api) отвечает за HTTP,
request validation и error envelope. [`services/simulator`](https://github.com/mbob72/home-asistant/tree/stages-2-7/services/simulator)
владеет authoritative mutable state, permissions, revision log, virtual clock, idempotency и audit.
Fastify не импортируется в simulator. Подробнее: [Backend и simulator](Backend).

`HomeSimulator` имеет два clock-профиля: live API синхронизирует virtual time с wall clock при
submit/poll, а injected test instance двигается только через simulator control. Это сохраняет
воспроизводимость тестов и одновременно позволяет мобильному UI получать confirmed actual state.

## Mobile runtime (Stage 5)

[`packages/api-client`](https://github.com/mbob72/home-asistant/tree/stages-2-7/packages/api-client)
валидирует wire data и объединяет revisions без platform dependency.
[`packages/mobile-foundation`](https://github.com/mbob72/home-asistant/tree/stages-2-7/packages/mobile-foundation)
владеет TanStack Query, AppState, NetInfo, SecureStore и scope-aware hooks. Приложения создают по одному
runtime provider и не импортируют transport в presentation. Подробнее: [Общий mobile foundation](Mobile-Foundation).

## Владельцы состояния

| Категория                      | Текущий владелец                          | Почему                              |
| ------------------------------ | ----------------------------------------- | ----------------------------------- |
| Navigation и active route      | Expo Router в каждом приложении           | route trees клиентов независимы     |
| Активность экрана              | локальный screen state + `useFocusEffect` | polling нужен только видимому scope |
| Foreground/background          | `MobileQueryProvider` + `focusManager`    | единая lifecycle policy             |
| Timer/cache/retry/cancellation | TanStack Query                            | один server-state owner             |
| Stable catalog                 | generated dataset + simulator             | единый авторитетный runtime source  |
| Полученный polling snapshot    | TanStack Query cache                      | cache не дублируется в UI store     |
| Выбранная demo identity        | SecureStore + mobile runtime              | cache очищается при смене scope     |
| Выбранный дом                  | Resident `ResidentHomeProvider`           | общий выбор между resident tabs     |
| Выбранное помещение            | Resident plan screen                      | часть feature state                 |
| Camera/pan/zoom                | `InteractiveFloorPlan` SharedValues       | renderer-local state                |
| Реальные permissions           | simulator behind API                      | UI не является authority            |

Главное правило: данные не копируются последовательно между несколькими stores.
У каждого класса состояния будет ровно один владелец, а feature layer будет собирать view model через
selectors.

## Фактический граф packages

```mermaid
flowchart TB
    Resident["apps/resident-mobile"]
    Technician["apps/technician-mobile"]
    UI["packages/ui-kit"]
    Plan["packages/floor-plan"]
    Foundation["packages/mobile-foundation"]
    Domain["packages/domain"]
    Query["@tanstack/react-query"]

    Resident --> UI
    Resident --> Plan
    Resident --> Foundation
    Resident --> Domain

    Technician --> UI
    Technician --> Plan
    Technician --> Foundation
    Technician --> Domain

    Resident --> Query
    Technician --> Query
    Foundation --> Query
```

Запрещены обратные зависимости `packages → apps`, прямой импорт одного приложения другим и
появление navigation/workflow logic в shared packages.

## Workspace и build boundary

Корневой npm workspace управляет двумя приложениями и общими packages через один lockfile. Каждое
приложение имеет собственные Expo config, bundle identifier, route tree и команды запуска. Общие
версии React/React Native и native modules выровнены на workspace root, чтобы Metro не получил две
копии native dependency.

| Boundary            | Решение                                                    |
| ------------------- | ---------------------------------------------------------- |
| Workspace           | npm workspaces                                             |
| Mobile runtime      | Expo SDK 57 + React Native 0.86                            |
| Native generation   | Expo prebuild / Continuous Native Generation               |
| Navigation          | отдельный Expo Router в каждом приложении                  |
| Android identifiers | `dev.homeasistant.resident`, `dev.homeasistant.technician` |
| iOS identifiers     | те же независимые bundle identifiers                       |
| Server state        | TanStack Query 5                                           |
| E2E boundary        | Maestro black-box flows                                    |

## Resident core (Stage 6)

Resident feature собирает live queries и mutations в route screens; shared home selection находится
в `apps/resident-mobile/src/features/home/runtime.tsx`. Device commands, scene preview/run и activity
проходят через общий client/runtime, а permissions и actual state принадлежат simulator. Подробнее:
[Resident core](Resident-Core).

## Resident complete prototype (Stage 7)

Пятая resident tab отделяет cleaning workflow от scenes. `settings.tsx` собирает systems workflows:
modes, climate/air, perimeter/safety, resources, service consent и role switch. Simulator расширен
cleaning lifecycle, mode/schedule automation и privacy projections всех read endpoints. Подробнее:
[Resident complete prototype](Resident-Complete).

## Реализованный runtime graph

```mermaid
flowchart LR
    Screens["Feature screens"] --> Client["packages/api-client"]
    Client --> Contracts["packages/contracts"]
    Client --> API["services/api"]
    API --> Contracts
    API --> Simulator["services/simulator"]
    Simulator --> Dataset["data/generated"]
```

- Stage 2: runtime contracts, permissions model и lifecycle invariants;
- Stage 3: воспроизводимый dataset восьми домов и подготовленные планы;
- Stage 4: authoritative backend, simulator, commands и short-polling API;
- Stage 5: общий mobile cache, secure storage и platform lifecycle;
- Stage 6: resident plan/device/lighting/activity vertical slice.
- Stage 7: resident modes/climate/cleaning/automation/safety/service prototype.

## Текущий технический долг Stage 1

- screens смешивают orchestration и presentation ради короткого визуального spike;
- не измерена runtime-плавность плана с 100–300 markers;
- не проверена кластеризация ста объектов и offline-поведение native map;
- Android runtime и физические устройства ещё не прошли acceptance; Resident Maestro flow полностью
  пройден на iPhone 17 Pro / iOS 26.3 Simulator.

Эти пункты являются зафиксированными ограничениями, а не скрытыми возможностями текущей системы.
