# Отчёт об изменениях Stage 1

- Дата: 2026-08-13
- Статус реализации: `review`
- Scope: инженерный фундамент, два мобильных visual/technical spike и Wiki архитектуры
- Связанные документы:
  - [архитектура по слоям](../wiki/Architecture.md);
  - [evidence и ограничения](stage-1.md);
  - [roadmap](../docs/development-roadmap.md);
  - [доска этапов](../tasks/board.md).

## 1. Результат

Репозиторий превращён из набора продуктовых документов в npm monorepo с двумя независимыми
Expo/React Native приложениями:

- **Resident Mobile** показывает состояние дома, помещения, световые и уборочные routines, а также
  переключение демонстрационной домашней роли;
- **Technician Mobile** показывает портфель восьми домов, карту, incidents и work orders;
- общие domain, presentation, plan и mobile query lifecycle вынесены в packages;
- для обоих приложений сформированы Android и iOS bundles;
- архитектурные решения, проверки, ограничения и текущая структура описаны в репозитории.

Это технический и визуальный фундамент. Backend, runtime contracts, simulator и настоящий каталог
устройств относятся к следующим этапам и не выдаются за реализованные компоненты.

## 2. Карта слоёв и файлов

### Слой 1 — App composition и навигация

Слой поднимает Expo runtime, подключает корневые providers и определяет отдельное route tree каждого
клиента.

| Файл                                            | Изменение / ответственность                                           |
| ----------------------------------------------- | --------------------------------------------------------------------- |
| `apps/resident-mobile/app/_layout.tsx`          | Resident root: Query provider, Reanimated, gesture root и Expo Router |
| `apps/resident-mobile/app/(tabs)/_layout.tsx`   | вкладки `Дом`, `Помещения`, `Сценарии`, `Настройки`                   |
| `apps/resident-mobile/app.json`                 | имя, scheme, Android package и iOS bundle identifier Resident         |
| `apps/technician-mobile/app/_layout.tsx`        | Technician root с Query provider и общими native providers            |
| `apps/technician-mobile/app/(tabs)/_layout.tsx` | вкладки `Портфель`, `Карта`, `Инциденты`, `Работы`                    |
| `apps/technician-mobile/app.json`               | независимые scheme и platform identifiers Technician                  |

В этом слое нет правил incidents, polling timers, геометрии плана или role permissions.

### Слой 2 — Application features и workflows

Слой собирает пользовательские сценарии конкретного клиента. На Stage 1 feature orchestration и
разметка экрана намеренно находятся рядом; при подключении API orchestration будет вынесена в hooks и
use cases.

| Файл                                              | Клиент     | Изменение / сценарий                                                         |
| ------------------------------------------------- | ---------- | ---------------------------------------------------------------------------- |
| `apps/resident-mobile/app/(tabs)/index.tsx`       | Resident   | dashboard дома, климат, энергия, быстрые сценарии, фильтр и результат уборки |
| `apps/resident-mobile/app/(tabs)/plan.tsx`        | Resident   | выбор комнаты на плане и room summary                                        |
| `apps/resident-mobile/app/(tabs)/routines.tsx`    | Resident   | световые паттерны и cleaning routines, включая пропущенную комнату           |
| `apps/resident-mobile/app/(tabs)/settings.tsx`    | Resident   | роли ребёнок/гость/взрослый/супервизор и локальная preference                |
| `apps/technician-mobile/app/(tabs)/index.tsx`     | Technician | risk-first портфель восьми домов и freshness polling                         |
| `apps/technician-mobile/app/(tabs)/map.tsx`       | Technician | native map приблизительных mock coordinates                                  |
| `apps/technician-mobile/app/(tabs)/incidents.tsx` | Technician | очередь аварий, severity и SLA-контекст                                      |
| `apps/technician-mobile/app/(tabs)/work.tsx`      | Technician | work orders, плановые и аварийные выезды                                     |

Resident и Technician screens не импортируют друг друга. Их workflows не вынесены в общий пакет.

### Слой 3 — Presentation и rendering

Слой отвечает за визуальные primitives и интерактивное представление подготовленных данных.

| Файл                                        | Изменение / ответственность                                                         |
| ------------------------------------------- | ----------------------------------------------------------------------------------- |
| `packages/ui-kit/src/index.tsx`             | palette, spacing, `Screen`, `Hero`, `Card`, `Metric`, `StatusPill`, `ActionButton`  |
| `packages/floor-plan/src/index.tsx`         | SVG-план, помещения и markers, pan/pinch, selection, reset и accessibility fallback |
| `apps/technician-mobile/app/(tabs)/map.tsx` | app-specific adapter к `react-native-maps`; одновременно является feature screen    |

`ui-kit` не содержит домашних ролей, incidents, navigation или transport. `floor-plan` получает
данные через props и не запрашивает catalog самостоятельно.

### Слой 4 — State и data orchestration

Слой соединяет React Native lifecycle с чистыми механизмами обновления и локального хранения.

| Файл                                          | Изменение / ответственность                                        |
| --------------------------------------------- | ------------------------------------------------------------------ |
| `packages/mobile-foundation/src/index.ts`     | `MobileQueryProvider`: QueryClient + React Native `AppState`/focus |
| `packages/mobile-foundation/src/index.ts`     | retry defaults, polling options и AsyncStorage preference          |
| `apps/resident-mobile/app/(tabs)/index.tsx`   | `useQuery`, resident mock query function и интервал 5 секунд       |
| `apps/technician-mobile/app/(tabs)/index.tsx` | `useQuery`, portfolio mock query function и интервал 15 секунд     |

При уходе приложения в background polling приостанавливается, а активные queries отменяются. Потеря
screen focus отключает соответствующий query. Полученные snapshots принадлежат TanStack Query cache.

### Слой 5 — Domain

Слой содержит предметные типы и чистые операции без зависимости от React Native.

| Файл                                | Изменение / ответственность                         |
| ----------------------------------- | --------------------------------------------------- |
| `packages/domain/src/index.ts`      | `ServiceSite`, `OperationalStatus`, `ResidentRoom`  |
| `packages/domain/src/index.ts`      | mock portfolio H01–H08 и помещения North House      |
| `packages/domain/src/index.ts`      | severity priority и чистая `sortSitesByAttention()` |
| `packages/domain/src/index.test.ts` | уникальность восьми домов и risk-first сортировка   |

Типы этого пакета пока не являются wire contracts. Runtime schemas и versioning появятся в
`packages/contracts` на Stage 2.

### Слой 6 — Infrastructure и platform adapters

Слой предоставляет низкоуровневые, переиспользуемые механизмы и границы native platform.

| Файл                                           | Изменение / ответственность                             |
| ---------------------------------------------- | ------------------------------------------------------- |
| `packages/mobile-foundation/src/index.ts`      | QueryClient defaults, focus adapter и cancellation      |
| `packages/mobile-foundation/src/index.test.ts` | polling policy и bounded retry defaults                 |
| `apps/*/package.json`                          | Expo/React Native, TanStack Query и native dependencies |
| `apps/*/expo-env.d.ts`                         | Expo Router generated typing boundary                   |

TanStack Query исполняет timers, retry, cache и cancellation. `mobile-foundation` связывает его с
React Native `AppState`; AsyncStorage, SVG, gestures и native map остаются отдельными adapters.

## 3. Workspace, сборка и правила репозитория

Эти файлы являются сквозным engineering foundation и не относятся к одному runtime-слою.

| Файл                                  | Изменение                                                                       |
| ------------------------------------- | ------------------------------------------------------------------------------- |
| `package.json`                        | npm workspaces, единые scripts, native version overrides и hoisted dependencies |
| `package-lock.json`                   | зафиксированный dependency graph двух приложений и packages                     |
| `.nvmrc`                              | Node.js 22 LTS                                                                  |
| `.npmrc`                              | временный `legacy-peer-deps` для Expo SDK 57 / Worklets peer-range mismatch     |
| `tsconfig.base.json`                  | единый strict TypeScript baseline и workspace aliases                           |
| `eslint.config.mjs`                   | общий Expo/TypeScript lint; локальное исключение для Reanimated SharedValues    |
| `.prettierrc.json`, `.prettierignore` | единый Markdown/TypeScript formatter policy                                     |
| `vitest.config.ts`                    | unit-test discovery для shared packages                                         |
| `.gitignore`                          | исключение dependencies, Expo state, bundles и generated native folders         |
| `AGENTS.md`                           | правила стадий, архитектуры, данных, privacy и verification                     |
| `README.md`                           | установка, запуск двух клиентов, проверки и вход в Wiki                         |

Каждое приложение имеет собственный `package.json` и `tsconfig.json`, но использует общий lockfile и
выровненные версии React/React Native/native modules.

## 4. Проверки и acceptance harness

| Файл                                           | Назначение                                            |
| ---------------------------------------------- | ----------------------------------------------------- |
| `.maestro/resident-smoke.yaml`                 | black-box проход dashboard → план → световой сценарий |
| `.maestro/technician-smoke.yaml`               | black-box проход портфель → incident → work order     |
| `packages/domain/src/index.test.ts`            | domain fixture tests                                  |
| `packages/mobile-foundation/src/index.test.ts` | query policy и QueryClient defaults                   |
| `reports/stage-1.md`                           | команды, результаты проверок и ограничения среды      |

Фактические результаты:

- `npm install` — passed;
- Prettier, ESLint и strict TypeScript — passed;
- Vitest — 2 suites / 4 tests passed;
- Expo Doctor — 20/20 для Resident и 20/20 для Technician;
- Android/iOS bundle export — passed для обоих приложений;
- runtime на Android/iOS и Maestro — не выполнены из-за отсутствующего локального device toolchain.

## 5. Архитектурные решения и документация

| Файл                                            | Что зафиксировано                                               |
| ----------------------------------------------- | --------------------------------------------------------------- |
| `docs/adr/0001-expo-prebuild-monorepo.md`       | Expo prebuild/CNG, npm workspaces и dependency consequences     |
| `docs/adr/0002-mobile-navigation-and-state.md`  | независимая навигация и владельцы состояния                     |
| `docs/adr/0003-plan-and-map-rendering.md`       | SVG-план и native map                                           |
| `docs/adr/0004-mobile-e2e-maestro.md`           | Maestro как mobile black-box E2E boundary                       |
| `docs/adr/0005-tanstack-query-short-polling.md` | TanStack Query как owner server state и polling                 |
| `docs/assumptions.md`                           | обратимые допущения Stage 1                                     |
| `docs/development-roadmap.md`                   | Stage 1 переведён из `planned` в `review`, добавлен gate status |
| `tasks/board.md`                                | выполненные пункты Stage 1 и оставшаяся визуальная приёмка      |
| `wiki/Home.md`                                  | вход в Wiki и контекст двух клиентов                            |
| `wiki/Architecture.md`                          | подробная архитектура по слоям и owners                         |
| `wiki/_Sidebar.md`                              | GitHub Wiki-compatible navigation                               |

`docs/resident-app-scenarios.md`, `docs/technician-app-concept.md` и
`docs/prototype-mock-data.md` были только нормализованы Prettier; содержательные требования в рамках
Stage 1 не менялись.

## 6. Граф зависимостей

```mermaid
flowchart TB
    Resident["resident-mobile"] --> UI["ui-kit"]
    Resident --> Plan["floor-plan"]
    Resident --> Foundation["mobile-foundation"]
    Resident --> Domain["domain"]

    Technician["technician-mobile"] --> UI
    Technician --> Plan
    Technician --> Foundation
    Technician --> Domain

    Resident --> Query["@tanstack/react-query"]
    Technician --> Query
    Foundation --> Query
```

Правила:

- `packages` не импортируют `apps`;
- приложения не импортируют друг друга;
- `domain` не зависит от UI, platform или transport;
- `ui-kit` и `floor-plan` не содержат workflows;
- polling timers, retry, cache и cancellation принадлежат TanStack Query;
- будущий API client использует runtime contracts, а не TypeScript cast входящего JSON.

## 7. Известные ограничения и незавершённые проверки

- приложения используют mock state, а не backend;
- фактические права и service scopes ещё не исполняются;
- AsyncStorage хранит только выбранную demo role, secure storage не подключён;
- план показывает архитектурный подход, но 100–300 markers не измерены на устройстве;
- native map показывает восемь домов, но кластеризация ста объектов и offline mode не измерены;
- Android SDK/ADB, доступный iOS CoreSimulator и Maestro CLI отсутствовали в среде проверки;
- npm audit указывает на transitive advisory Expo/Metro build chain; breaking downgrade не применялся.

Поэтому Stage 1 имеет статус `review`, а не `accepted`. Для принятия требуется визуальный запуск на
Android/iOS, проверка жестов плана, вкладок обоих приложений и pause/resume polling.

## 8. Что не входит в этот change set

- `packages/contracts` и JSON Schema;
- `packages/api-client` и persistent offline cache;
- backend API и simulator;
- canonical generated dataset восьми домов;
- реальные device commands и incident lifecycle;
- push, offline outbox, secure credentials и production builds.

Эти компоненты остаются в Stage 2–12 согласно roadmap.
