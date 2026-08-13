# Дорожная карта разработки

- Статус: active roadmap
- Актуально на: 2026-08-13
- Текущий этап: Stage 7 — Resident complete prototype (`review`)
- Последний принятый этап: Stage 0 — продукт, сценарии и границы (`accepted` 2026-08-13)
- Продукты: два кроссплатформенных React Native приложения и общий backend
- Связанные документы:
  - [Wiki: текущая архитектура по слоям](../wiki/Architecture.md)
  - [Отчёт об изменениях Stage 1](../reports/stage-1-changes.md)
  - [сценарии приложения жителя](resident-app-scenarios.md)
  - [концепция приложения технической службы](technician-app-concept.md)
  - [данные прототипа](prototype-mock-data.md)

## 1. Назначение roadmap

Документ задаёт порядок разработки прототипа от согласованных сценариев до демонстрационного релиза.
Он определяет не календарные обещания, а проверяемые этапы с результатом и условиями перехода.

Основной принцип: каждый этап заканчивается работающим и проверяемым приращением. Нельзя считать
этап завершённым только потому, что созданы интерфейсы, типы или макеты без сквозного сценария.

Roadmap должен:

- рано проверить главные технические риски React Native;
- сначала создать общие контракты и данные, затем два независимых клиента;
- развивать backend через вертикальные пользовательские сценарии;
- не смешивать resident- и technician-права;
- обеспечить одинаковое поведение iOS и Android;
- не откладывать privacy, permissions, offline и failure states на конец;
- сохранить воспроизводимость демонстрации восьми домов.

## 2. Целевой результат

К завершению roadmap доступны:

1. **Resident Mobile** — управление назначенным домом, световые паттерны, климат, уборка,
   автоматизации, безопасность, уведомления и обращения в сервис с четырьмя домашними ролями.
2. **Technician Mobile** — портфель домов, карта, site workspace, incidents, диагностика, work orders,
   service grants, аудит и offline-пакет.
3. **Backend API** — авторитетные данные, role/scope enforcement, short polling, команды, incidents,
   work orders, audit и push adapter.
4. **Simulator** — восемь воспроизводимых домов, нормальное поведение и управляемые сценарии аварий.
5. **Offline data pipeline** — подготовка IFC/схематических планов, каталогов и истории с provenance.
6. **Acceptance suite** — contracts, unit, integration, mobile E2E, permissions, resilience и
   performance проверки.

Итоговый результат обязан быть доступен не только как исходный код или web-preview. Пользователь
должен установить и открыть оба приложения на физическом Android-устройстве и физическом iPhone,
подключиться к демонстрационному backend и пройти согласованные resident- и technician-сценарии.
Эмуляторы и симуляторы используются в разработке и CI, но не являются единственным доказательством
готовности финального прототипа.

## 3. Предлагаемая структура реализации

Финальная структура уточняется на Stage 1, но roadmap предполагает monorepo:

```text
home-assistant/
├── apps/
│   ├── resident-mobile/
│   └── technician-mobile/
├── packages/
│   ├── domain/
│   ├── contracts/
│   ├── api-client/
│   ├── mobile-foundation/
│   ├── floor-plan/
│   ├── ui-kit/
│   └── test-fixtures/
├── services/
│   ├── api/
│   └── simulator/
├── data/
│   ├── source/
│   ├── curated/
│   ├── generated/
│   └── reports/
├── scripts/
├── contracts/
├── docs/
├── tests/
├── reports/
└── tasks/
```

Shared packages содержат общие контракты и механизмы, но не превращают два приложения в один
условно отрисовываемый UI. Навигация, workflows и permission-aware presentation принадлежат
соответствующему приложению.

## 4. Карта этапов

| Этап     | Статус     | Результат                          | Главный проверяемый риск                       |
| -------- | ---------- | ---------------------------------- | ---------------------------------------------- |
| Stage 0  | `accepted` | Согласованный продукт и границы    | строим ли мы правильный продукт                |
| Stage 1  | `review`   | Monorepo и mobile technical spikes | жизнеспособность React Native решений          |
| Stage 2  | `review`   | Общая доменная модель и контракты  | согласованность двух клиентов и backend        |
| Stage 3  | `review`   | Восемь домов и data pipeline       | качество и воспроизводимость mock data         |
| Stage 4  | `review`   | Backend, polling и simulator       | авторитетное состояние и команды без WebSocket |
| Stage 5  | `review`   | Общий мобильный фундамент          | lifecycle, cache и platform parity             |
| Stage 6  | `review`   | Resident core vertical slice       | повседневное управление домом                  |
| Stage 7  | `review`   | Resident complete prototype        | уборка, автоматизации, безопасность и сервис   |
| Stage 8  | `planned`  | Technician core vertical slice     | мониторинг портфеля и triage                   |
| Stage 9  | `planned`  | Technician complete prototype      | диагностика, work orders и выезд               |
| Stage 10 | `planned`  | Push, offline и resilience         | корректная работа мобильного lifecycle         |
| Stage 11 | `planned`  | Сквозная приёмка и hardening       | права, privacy, accessibility, performance     |
| Stage 12 | `planned`  | Демонстрационный релиз             | воспроизводимый запуск и handoff               |

```text
Stage 0 → 1 → 2 → 3 → 4 → 5 → 6 → 7 → 8 → 9 → 10 → 11 → 12
                         ↘ данные и сценарии расширяются итеративно ↗
```

Порядок фиксирует основные зависимости. Допускается подготовительная работа следующего этапа, но
его scope не считается начатым до прохождения предыдущего gate.

## 5. Общая модель статусов этапа

Каждый Stage имеет один статус:

- `planned` — описан, но работа не начата;
- `in_progress` — утверждён и выполняется;
- `review` — результат готов, собирается evidence;
- `accepted` — criteria выполнены и результат принят;
- `blocked` — есть зафиксированная внешняя причина, исключающая прогресс.

Для перехода в `accepted` обязательны:

1. реализован заявленный scope;
2. пройдены stage-specific проверки;
3. обновлены контракты и архитектурные документы;
4. записаны принятые допущения и известные ограничения;
5. подготовлен короткий сценарий ручной демонстрации;
6. нет необъяснённых изменений generated data;
7. следующий Stage не требует скрытой переработки результата.

## 6. Stage 0 — продукт, сценарии и границы

### Цель

Превратить концепцию в согласованный набор пользователей, сценариев, данных и ограничений до выбора
окончательной реализации.

### В scope

- resident roles и каталог сценариев;
- technician roles и operational workflows;
- разделение resident/technician privacy boundaries;
- портфель из восьми домов;
- решение short polling вместо WebSocket;
- базовые понятия `device`, `entity`, `scene`, `automation`, `detection`, `incident`, `work order`,
  `command`;
- первая версия roadmap;
- реестр открытых вопросов и допущений.

### Артефакты

- `docs/resident-app-scenarios.md`;
- `docs/technician-app-concept.md`;
- `docs/prototype-mock-data.md`;
- `docs/development-roadmap.md`;
- будущие `docs/assumptions.md` и `docs/adr/`.

### Не входит

- UI-макеты;
- выбор всех библиотек;
- код мобильных приложений и backend;
- загрузка IFC;
- детализация каждого API endpoint.

### Gate Stage 0

- приняты четыре resident roles;
- приняты роли технической службы либо зафиксирован упрощённый вариант;
- согласованы восемь домов и главный H01;
- определены P0 сценарии обоих приложений;
- закрыты решения, влияющие на Stage 1 spikes;
- спорные пункты явно находятся в assumptions/open decisions.

### Текущий статус

Stage 0 принят пользователем 2026-08-13. Зафиксированы два мобильных клиента, роли и сценарии,
портфель из восьми домов, mock-data strategy, short polling и обязательная финальная проверка на
физических Android/iOS устройствах.

Открытые вопросы в продуктовых документах не блокируют приёмку Stage 0: они остаются явными и должны
быть закрыты соответствующими ADR, assumptions или scope decisions до реализации затрагиваемой
функции. Stage 1 начат по подтверждению пользователя и передан на визуальное ревью 2026-08-13.

## 7. Stage 1 — monorepo, toolchain и технические spikes

### Цель

Создать минимальный инженерный фундамент и экспериментально выбрать решения с наибольшим риском.

### В scope

#### Workspace

- package manager и workspace configuration;
- TypeScript strict mode;
- единые formatting/lint/typecheck/test команды;
- два минимальных React Native приложения;
- общие packages без циклических зависимостей;
- environment configuration без secrets в репозитории;
- базовый CI для iOS/Android-compatible checks.

#### Обязательные spikes

1. **Expo managed/prebuild или bare React Native.** Проверить нативные зависимости, push, secure
   storage, maps, background lifecycle и E2E tooling.
2. **Floor plan renderer.** На реальном подготовленном этаже проверить pan, pinch zoom, selection,
   labels, accessibility fallback и 100–300 device markers.
3. **Map provider.** Проверить кластеризацию восьми/ста объектов, offline limitations и privacy
   приблизительных координат.
4. **Local persistence.** Выбрать механизм cache/outbox и secure storage.
5. **Polling lifecycle.** Проверить focus/app-state pause/resume, cancellation, backoff и battery-aware
   поведение.
6. **Mobile E2E.** Запустить один тест на Android и iOS simulator/device profile.

### Решения, фиксируемые ADR

- React Native distribution model;
- workspace/package manager;
- navigation;
- TanStack Query server-state cache и React Native polling lifecycle adapter;
- UI state;
- plan rendering technology;
- map provider;
- local database/cache;
- mobile E2E framework;
- minimum supported iOS/Android versions.

### Демонстрация

Оба приложения запускаются, открывают общий mock home/site list, показывают один интерактивный план и
приостанавливают polling при уходе в background.

### Gate Stage 1

- clean install и проверки проходят одной documented последовательностью;
- приложения собираются для Android и iOS;
- plan spike выдерживает target interaction без заметных stalls;
- выбранные библиотеки совместимы с целевым React Native режимом;
- зафиксированы ADR и измерения spikes;
- структура не содержит бизнес-логики, продублированной между приложениями.

### Текущий статус

Stage 1 находится в `review`: workspace, оба приложения и обязательные spikes реализованы; static
checks, Expo Doctor и Android/iOS bundle export пройдены. Runtime-проверка на Android/iOS и
субъективная оценка плавности плана требуют устройства или simulator/emulator и остаются условиями
перехода в `accepted`. Evidence и точные ограничения записаны в `reports/stage-1.md`.

## 8. Stage 2 — доменная модель, permissions и контракты

### Цель

Создать backend-independent runtime contracts, которыми одновременно пользуются API, simulator и
оба мобильных клиента.

### В scope

#### Пространство и каталог

- `ServiceCompany`, `ServiceRegion`, `Site`, `Home`, `Floor`, `Area`;
- `Device`, `Entity`, capabilities, bindings и provenance;
- prepared floor scene и device placement.

#### Resident domain

- `User`, `HomeMembership`, resident roles и `PermissionScope`;
- `Scene`, `LightingPattern`, `Automation`, `HomeMode`;
- `CleaningMap`, `CleaningPattern`, `CleaningRun`.

#### Service domain

- service roles, assignments и contracts;
- `Detection`, `Incident`, transitions и relations;
- `WorkOrder`, checklist и maintenance;
- `ServiceAccessGrant`.

#### Operational domain

- `EntityState`, quality/freshness/revision;
- `Command` и idempotency;
- `AuditEvent`;
- snapshot/change-set/polling responses;
- standard error envelope.

### Инварианты

- stable metadata отделены от mutable state;
- device отделён от entities;
- role всегда scoped к home/company assignment;
- права и grant проверяются backend;
- desired intent отделён от actual telemetry;
- incident и work order имеют монотонные lifecycle rules;
- timestamps timezone-aware и передаются в ISO 8601;
- identifiers opaque и стабильны;
- synthetic bindings не содержат credentials.

### Проверки

- runtime validation;
- generated JSON Schema freshness;
- positive/negative examples;
- lifecycle property tests;
- permission matrix tests;
- backward/forward compatibility fixtures;
- duplicate ID и dangling reference validation.

### Gate Stage 2

- P0 сценарии выражаются контрактами без `any` и неструктурированных payload;
- два клиента не требуют разных определений одной сущности;
- permission checks имеют тестируемые inputs;
- contracts генерируются и проверяются автоматически;
- изменения contract version документированы.

### Текущий статус

Stage 2 реализован и находится в `review`: wire source of truth, permission inputs, lifecycle guards,
JSON Schema freshness и contract examples покрыты автоматическими проверками. Первая версия не имеет
предыдущего major fixture; фактическая permission enforcement и API contract routes проверяются на
Stage 4. Evidence: `reports/stage-2.md`.

## 9. Stage 3 — data pipeline и canonical восемь домов

### Цель

Создать воспроизводимый набор данных, достаточный для одновременной разработки backend и клиентов.

### В scope

#### Source preparation

- model card и license Duplex;
- download/checksum workflow;
- IFC audit;
- извлечение одной секции, этажей, помещений и openings;
- подготовленный H01 plan;
- documented derived H02/H03;
- schematic plans H04–H08.

#### Catalog generation

- все восемь sites;
- target devices/entities по каждому дому;
- resident users/memberships и service assignments;
- contracts/SLA/grants;
- scenes, automations и cleaning patterns;
- initial entity states;
- incidents, work orders и maintenance fixtures.

#### Simulator seed data

- scenario epoch и fixed seed;
- normal household/weather profiles;
- scripted initial incidents;
- command outcomes;
- 7/30-day history profiles.

### Обязательные сценарии dataset

- H01 resident normal/warning;
- H02 heating major;
- H03 degraded link/vacation;
- H04 critical leak;
- H05 explainable energy warning;
- H06 blocked cleaning robot;
- H07 common-cause gateway issue;
- H08 normal/maintenance.

### Проверки

- source/license/checksum audit;
- geometry and placement validation;
- catalog/state cross-record validation;
- permission/privacy scan;
- manifest counts;
- deterministic reproducibility;
- no generated file hand-editing.

### Демонстрация

Локальный viewer или test harness открывает восемь домов, планы H01–H08, каталог и начальные incidents
без запуска полноценных приложений.

### Gate Stage 3

- одна команда воспроизводит generated dataset;
- H01 имеет полный plan/room/device mapping;
- восемь домов проходят contracts;
- provenance присутствует у source/derived/synthetic данных;
- повторный запуск с тем же seed проходит checksum/semantic comparison;
- в fixture нет реальных персональных данных и secrets.

### Текущий статус

Stage 3 реализован и находится в `review`: одна команда воспроизводит 8 homes / 644 devices / 1420
entities, contracts и cross-record/privacy/geometry checks проходят. H01 имеет полный двухэтажный
prepared plan, но v1 осознанно маркирует его `curated`, а не IFC-derived: внешний binary/checksum
workflow не выполнен и остаётся явным ограничением. Evidence: `reports/stage-3.md`.

## 10. Stage 4 — backend, short polling и simulator

### Цель

Предоставить обоим приложениям единый авторитетный API и управляемую симуляцию без WebSocket.

### В scope

#### Read API

- сессия и mock identities всех ролей;
- доступные homes/sites;
- portfolio summary и map projection;
- stable catalog и prepared plan по version/ETag;
- authoritative home/site snapshot;
- incremental changes после revision;
- incidents, work orders, history и trends.

#### Write API

- бытовые команды;
- scene/automation CRUD с optimistic concurrency;
- cleaning run actions;
- incident transitions;
- work-order actions;
- service access grants;
- idempotency keys и audit.

#### Simulator

- deterministic virtual clock;
- start/reset/pause/advance scenario;
- нормальные telemetry changes;
- scripted events H01–H08;
- command lifecycle и delayed convergence;
- failure/timeout/partial/unknown outcomes.

#### Polling semantics

- revision cursor;
- empty change response/conditional request;
- atomic snapshot;
- stale/quality metadata;
- pagination для histories/audit;
- server-recommended polling interval;
- throttling и backoff hints.

### Security boundary

- backend permission enforcement;
- tenant/site isolation;
- technician access только по assignment/contract/grant;
- resident не получает service-only fields;
- sensitive payload minimization;
- no credentials in logs/responses.

### Проверки

- API contract tests;
- permission matrix integration tests;
- idempotency/concurrency tests;
- simulator reproducibility;
- snapshot/change-set equivalence;
- audit completeness;
- polling load baseline;
- restart/reset behavior.

### Gate Stage 4

- каждый P0 read/write workflow имеет API route и contract test;
- запрещённый запрос отклоняется backend независимо от клиента;
- два параллельных polling clients не повреждают state;
- неизвестный результат команды безопасно reconciles;
- simulator восстанавливается в известный seed/state;
- OpenAPI/JSON Schema и examples актуальны.

### Текущий статус

Stage 4 реализован и находится в `review`: API реально запускается, authoritative snapshot/change
log и команды работают поверх resettable virtual clock, права проверяются backend. Integration tests
закрывают isolation, idempotency, concurrency, unknown reconciliation и privacy projection. Persistent
storage/production auth не входят в прототип. Evidence: `reports/stage-4.md`.

## 11. Stage 5 — общий мобильный фундамент

### Цель

Реализовать повторно используемый mobile runtime до роста feature-кода.

### В scope

- app bootstrap, environment и session lifecycle;
- navigation shells обоих приложений;
- API client с runtime validation;
- TanStack Query policies по active screen/app state;
- cache, revision reconciliation и invalidation;
- secure token storage;
- локальная настройка языка/timezone/display units;
- стандартные loading/empty/error/stale/offline states;
- command lifecycle component;
- design tokens и базовый UI kit;
- floor-plan package;
- logging/metrics без PII;
- deep-link routing foundation.

### Архитектурные правила

- transport payload не парсится внутри UI components;
- server state не копируется целиком в UI store;
- UI-only state не становится авторитетным domain state;
- polling не запускается отдельным timer в каждой карточке;
- два приложения не делят navigation/workflow package;
- роли не проверяются только через `isVisible`.

### Демонстрация

Пользователь выбирает mock identity, видит разрешённый список домов/объектов, открывает plan, наблюдает
stale/offline и корректное pause/resume polling.

### Gate Stage 5

- общие packages имеют явные dependency boundaries;
- Android и iOS показывают одинаковую domain semantics;
- polling и cache покрыты lifecycle tests;
- accessibility labels и dynamic text работают на базовых компонентах;
- offline/stale состояния отличимы визуально и программно.

### Текущий статус

Stage 5 реализован и находится в `review`: оба клиента используют один validated API runtime,
identity-scoped TanStack Query cache, AppState/NetInfo lifecycle и SecureStore. Standard data states
добавлены, API client прошёл real localhost smoke, обе platform exports и Expo Doctor зелёные.
Аппаратная visual/accessibility проверка остаётся условием приёмки. Evidence: `reports/stage-5.md`.

## 12. Stage 6 — Resident core vertical slice

### Цель

Создать первый полноценный пользовательский путь resident-приложения на H01.

### Вертикальный сценарий

```text
Войти как resident role
→ открыть North House
→ увидеть свежую сводку
→ перейти на этаж/в комнату
→ изменить свет
→ дождаться фактического подтверждения
→ создать и запустить lighting pattern
→ увидеть действие в журнале
```

### В scope

- выбор дома;
- home summary и primary mode;
- rooms/list/plan navigation;
- device/entity card;
- свет, dimming, tunable white и шторы;
- создание, preview, запуск и version conflict lighting pattern;
- роли child/guest/adult/supervisor для этих функций;
- activity journal;
- partial scene execution;
- offline/stale/unknown command states.

### Не входит

- полный automation builder;
- уборка;
- расширенный climate/energy;
- service requests;
- production push.

### Проверки

- unit/domain selectors;
- component interactions;
- permission variants каждой роли;
- E2E Android/iOS для главного пути;
- screen-reader navigation;
- polling foreground/background;
- command partial/failure/unknown.

### Gate Stage 6

- главный сценарий проходит на обеих платформах;
- child/guest не могут выполнить запрещённое действие через API;
- scene preview и actual execution различаются;
- UI объясняет partial/failed state;
- plan и list используют один selection state.

### Текущий статус

Stage 6 реализован и находится в `review`: H01 проходит сквозной путь от live summary и плана до
confirmed device command, lighting pattern и privacy-aware журнала. Backend permission, preview,
partial execution и desired/actual покрыты integration tests. Platform visual, accessibility и
runtime acceptance требуют устройства/simulator. Evidence: `reports/stage-6.md`.

## 13. Stage 7 — Resident complete prototype

### Цель

Покрыть полный набор P0 resident-сценариев и выбранные P1 демонстрационные возможности.

### Рабочие потоки

#### Режимы и присутствие

- home/away/night/vacation;
- guest/service/cleaning/emergency overlays;
- morning/return/leaving/night routines;
- explainable presence и privacy controls.

#### Климат и воздух

- room climate;
- presets и limits;
- open-window interlock;
- CO₂/влажность/вентиляция;
- manual override.

#### Уборка

- cleaning status и map;
- room/full floor patterns;
- schedule и after-leaving;
- pause/resume/skip/return;
- blocked robot, closed door и maintenance;
- child preset, pet-safe, no-go и wet-cleaning constraints;
- два робота H01 и failure H06.

#### Автоматизации

- trigger/conditions/actions editor;
- validation и plain-language summary;
- run explanation;
- conflict priority;
- versioning, enable/disable/delete.

#### Safety, resources и service

- perimeter/access;
- leak/fire/gas/CO resident flows;
- energy/water/EV summaries;
- notifications preferences;
- guest/user management;
- service request и access grant;
- service status and resolution confirmation.

### Gate Stage 7

- все resident P0 scenarios имеют acceptance coverage либо явно согласованное исключение;
- уборка проверена happy/error/conflict flows;
- safety UI не позволяет трактовать acknowledgement как resolution;
- automation conflict объясняется в журнале;
- privacy tests закрывают child/guest/service boundaries;
- H01 является полной демонстрацией, H03/H06 дают дополнительные вариации.

### Текущий статус

Stage 7 реализован и находится в `review`: resident app покрывает modes, scoped climate, глубокий
cleaning lifecycle, versioned automations, safety/resources и service consent. H01 — основной
showcase, H03/H04/H06 — degraded, safety и maintenance вариации. Backend privacy projection и P0
workflow acceptance покрыты integration suite; физическая Android/iOS проверка остаётся human gate.
Evidence: `reports/stage-7.md`, запуск: `docs/demo-runbook.md`.

## 14. Stage 8 — Technician core vertical slice

### Цель

Создать сквозной путь диспетчера от портфеля до triage critical incident.

### Вертикальный сценарий

```text
Войти как dispatcher
→ увидеть восемь домов и critical H04
→ открыть incident
→ проверить freshness и связанные detections
→ локализовать leak sensor/valve на плане
→ acknowledge и triage
→ назначить исполнителя
→ увидеть audit и SLA update
```

### В scope

- role-dependent home screens;
- portfolio list и filters;
- approximate map и clustering;
- explainable site health;
- incidents queue;
- site summary, systems и connectivity tree;
- plan/device localization;
- current telemetry и basic trends;
- acknowledge, triage, relation и assignment;
- timeline, SLA timers и audit;
- H02/H04/H07 core incidents.

### Проверки

- role/region/site assignment boundaries;
- critical visibility under filters/clustering;
- duplicate/common-cause interaction;
- stale/offline semantics;
- concurrency incident updates;
- Android/iOS technician E2E.

### Gate Stage 8

- диспетчерский vertical slice проходит на обеих платформах;
- H07 не создаёт 28 независимых site visits;
- site status объясняет дочернюю причину;
- acknowledge не закрывает incident;
- exact address не раскрывается пользователю без полномочия.

## 15. Stage 9 — Technician complete prototype

### Цель

Завершить P0 operational workflows от удалённой диагностики до выездной работы и восстановления.

### В scope

- detailed trends, gaps и command overlays;
- baseline comparison с confidence;
- service grants;
- self-test и диагностические команды;
- risky command confirmation/second-person approval для выбранного scenario;
- command lifecycle и convergence;
- work-order create/assign/checklist;
- visit access window;
- photos/comments/material fixtures;
- replacement device mapping;
- monitoring/resolution/reopen;
- maintenance calendar;
- shift handover;
- resident-visible service updates.

### Обязательные сквозные сценарии

- H02: heating diagnosis → grant → work order → recovery;
- H04: leak → valve evidence → visit → monitoring → resident confirmation;
- H07: bridge common cause → replacement/reconnect → mass recovery;
- H08: planned maintenance without active incident.

### Gate Stage 9

- все technician P0 scenarios имеют acceptance coverage либо согласованное исключение;
- опасная команда без grant/approval отклоняется backend;
- resolution имеет telemetry/checklist evidence;
- resident и technician видят согласованные, но разные projections одной работы;
- replacement не теряет историю старого device.

## 16. Stage 10 — push, offline и resilience

### Цель

Доказать корректность продукта при настоящем mobile lifecycle и нестабильной сети.

### В scope

#### Push

- device registration abstraction;
- environment-specific provider adapter;
- notification categories и routing;
- deep links в home/incident/work order;
- deduplication и stale push reconciliation;
- minimal privacy-safe payload;
- mocked provider для automated tests.

#### Offline

- encrypted last-known cache;
- field technician offline package и TTL;
- resident draft scenes/automations;
- technician checklist/photo/comment outbox;
- conflict-aware idempotent sync;
- access revocation behavior;
- clear unsupported offline actions.

#### Resilience

- app kill/restart during command;
- API unavailable;
- site gateway unavailable;
- slow/duplicated/out-of-order HTTP responses;
- expired auth/session;
- polling throttling/backoff;
- simulator/backend restart;
- clock skew and timezone change.

### Gate Stage 10

- critical push открывает и затем обновляет authoritative incident;
- stale push не возвращает закрытый incident в active state;
- command безопасно reconciles после restart;
- offline outbox не дублирует work logs;
- revoked grant blocks sync actions;
- network chaos suite проходит заданные бюджеты.

## 17. Stage 11 — сквозная приёмка и hardening

### Цель

Проверить целевой продукт как систему, а не набор отдельных экранов.

### Functional acceptance

- resident P0 matrix по четырём ролям;
- technician P0 matrix по ролям службы;
- cross-client service request/grant/work completion;
- восемь домов и scripted incidents;
- short polling, snapshot и revisions;
- reset/replay deterministic demo scenarios.

### Security и privacy

- server-side authorization matrix;
- tenant/site isolation;
- object-level access control;
- sensitive projection tests;
- audit completeness;
- secret/PII scan fixtures/logs/builds;
- local data expiry;
- dependency and mobile configuration review.

### Accessibility

- screen readers;
- dynamic font sizes;
- contrast and non-color severity indicators;
- touch targets;
- keyboard/switch navigation where supported;
- textual alternative to map/plan;
- reduced motion.

### Performance budgets

Измеряются минимум на одном целевом профиле iOS и Android:

- cold/warm start;
- home/portfolio first useful content;
- plan pan/zoom frame stability;
- large incident/device lists;
- trend rendering;
- memory after repeated navigation;
- polling network volume and battery proxy;
- dataset reset and API latency.

Точные числа утверждаются после Stage 1 baseline, а не придумываются задним числом.

### Gate Stage 11

- automated acceptance проходит в чистой среде;
- нет известных critical permission/privacy defects;
- performance находится в утверждённых budget;
- accessibility checklist выполнен для основных workflows;
- failures имеют понятный recovery path;
- известные ограничения записаны и не маскируются UI.

## 18. Stage 12 — демонстрационный релиз и handoff

### Цель

Подготовить воспроизводимую сборку, которую можно установить, показать и продолжить развивать без
знаний, остающихся только у автора.

### В scope

- versioned backend/simulator deployment;
- устанавливаемые iOS/Android builds выбранного prototype channel для обоих приложений;
- установка и запуск на физическом Android-устройстве и физическом iPhone;
- environment configuration и seed/reset controls;
- demo accounts для resident/service roles;
- scripted demo walkthroughs;
- health checks и basic observability;
- backup/restore/reset fixture;
- release notes;
- architecture, data, API, testing и operational docs;
- known limitations and next roadmap.

### Обязательные demo walkthroughs

1. H01: ребёнок/взрослый, световой pattern и уборка.
2. H04: critical leak, resident notification, technician triage и valve evidence.
3. H02: удалённая диагностика отопления и work order.
4. H07: массовый offline с одной общей причиной.
5. H08: normal house и плановое обслуживание.

Каждый walkthrough, относящийся к конкретному клиенту, выполняется минимум один раз на Android и один
раз на iOS. Не требуется прогонять все комбинации ролей на каждом физическом устройстве вручную,
если оставшаяся матрица покрыта автоматизированными тестами, но ключевые resident- и technician-пути
должны быть фактически показаны на обеих платформах.

### Финальная матрица устройств

| Проверка                                          |               Android |               iOS |
| ------------------------------------------------- | --------------------: | ----------------: |
| Установка Resident Mobile                         | физическое устройство | физический iPhone |
| Установка Technician Mobile                       | физическое устройство | физический iPhone |
| Авторизация demo account                          |                     ✓ |                 ✓ |
| Загрузка данных с опубликованного backend         |                     ✓ |                 ✓ |
| Short polling и возврат из background             |                     ✓ |                 ✓ |
| Plan/map gestures и выбор объектов                |                     ✓ |                 ✓ |
| Resident: световой pattern и уборка               |                     ✓ |                 ✓ |
| Technician: incident triage и work order          |                     ✓ |                 ✓ |
| Push/deep link или согласованный mock replacement |                     ✓ |                 ✓ |
| Offline/stale/error presentation                  |                     ✓ |                 ✓ |

Точные модели устройств и версии ОС фиксируются перед Stage 11. Они должны соответствовать
утверждённым minimum supported versions и не ограничиваться флагманскими устройствами.

### Gate Stage 12

- новый разработчик запускает систему по README;
- demo reset возвращает известное состояние;
- Resident Mobile и Technician Mobile устанавливаются и открываются на физическом Android-устройстве
  и физическом iPhone;
- все четыре установленные сборки подключаются к опубликованному backend и загружают разрешённые
  данные;
- на Android и iOS пройдены ключевые resident- и technician-walkthroughs из финальной матрицы;
- walkthroughs проходят без ручного изменения базы;
- attribution и licenses доступны;
- contracts, dataset manifests и release versions согласованы;
- финальный acceptance report сохранён в репозитории.

## 19. Сквозные рабочие потоки

Некоторые работы не являются отдельным финальным этапом и выполняются постоянно.

### 19.1 Документация

- product/architecture/data docs обновляются вместе с изменением решения;
- значимые технические решения оформляются ADR;
- обратимые assumptions хранятся отдельно;
- generated schemas и reports не редактируются вручную;
- Wiki добавляется как навигационный слой, когда сформируется кодовая структура.

### 19.2 Security и privacy

- threat/privacy review начинается на contracts, а не Stage 11;
- permission tests растут с каждым endpoint;
- PII/secrets запрещены в fixtures и logs;
- опасные команды проектируются с confirmation/approval сразу.

### 19.3 Accessibility

- semantic labels и scalable text входят в Definition of Done компонентов;
- карта и план всегда имеют список/поиск как альтернативный путь;
- severity не кодируется только цветом.

### 19.4 Observability

- correlation/request/command IDs появляются на backend Stage 4;
- mobile logs не содержат PII и credentials;
- simulator events отличимы от product events;
- demo имеет health и scenario state visibility.

### 19.5 Тестирование

```text
runtime contract tests
→ domain/unit tests
→ API integration and permission tests
→ React Native component tests
→ mobile E2E
→ cross-client scenario tests
→ resilience/performance acceptance
```

## 20. Definition of Done для feature

Feature не считается готовой, пока:

1. сценарий и роль определены;
2. domain/contract changes валидируются runtime;
3. backend проверяет permission и idempotency;
4. UI показывает loading, empty, error, stale, offline и success, где применимо;
5. команда отделяет intent от actual state;
6. polling не продолжает работу на неактивном экране;
7. есть happy, permission-denied и failure tests;
8. Android и iOS поведение проверено в пропорции к риску;
9. accessibility labels и touch targets присутствуют;
10. analytics/logging не раскрывают приватные данные;
11. документация и demo fixture обновлены;
12. не осталось необъяснённого технического долга внутри заявленного scope.

## 21. Управление scope

### Обязательный prototype scope

- два отдельных мобильных приложения;
- четыре resident roles;
- минимум согласованные service roles;
- восемь домов;
- short polling и push для background alerts;
- H01 detailed resident experience;
- portfolio/incidents/work orders technician experience;
- lighting patterns и robot cleaning;
- critical leak и heating/connectivity scenarios;
- permissions, audit и service grants;
- deterministic reset.

### Кандидаты на сокращение при ограничении сроков

Сокращение требует явного решения и не должно ломать domain model:

- production push provider заменить mock provider;
- camera thumbnails;
- advanced energy optimization;
- predictive maintenance;
- inventory/material accounting;
- route optimization;
- сложный automation editor заменить curated templates;
- interactive plan для всех H04–H08 оставить schematic/read-only;
- extended 30-day history генерировать по запросу.

### Нельзя сокращать незаметно

- backend authorization;
- различие command и actual state;
- stale/offline semantics;
- provenance mock data;
- critical incident lifecycle;
- уборку как отдельный resident workflow;
- устанавливаемые Android/iOS builds и проверку на физических устройствах;
- privacy boundary resident/service;
- deterministic data reset.

## 22. Основные риски и точки ранней проверки

| Риск                                        | Где проверяется | Условие реакции                        |
| ------------------------------------------- | --------------- | -------------------------------------- |
| Plan renderer нестабилен на mobile          | Stage 1         | сменить технологию до UI features      |
| Expo/bare выбор блокирует native dependency | Stage 1         | ADR и migration spike                  |
| Контракты слишком BMS-подобны               | Stage 2         | проверить resident vertical examples   |
| IFC не даёт полезные rooms                  | Stage 3         | curated room polygons с provenance     |
| Fixtures противоречат друг другу            | Stage 3         | cross-record validator блокирует build |
| Polling создаёт лишний трафик/батарею       | Stage 4/5       | adaptive intervals/change sets/ETag    |
| Shared UI связывает два приложения          | Stage 5         | делить primitives, не workflows        |
| Role hiding подменяет authorization         | Stage 2/4       | mandatory API denial tests             |
| Команда показана выполненной слишком рано   | Stage 4/6       | lifecycle + telemetry convergence      |
| Background polling ненадёжен                | Stage 1/10      | push как signal, refresh как truth     |
| Offline кеш раскрывает данные               | Stage 5/10      | encryption, scope, TTL, revoke tests   |
| Demo зависит от live third party            | Stage 3/12      | pinned/local deterministic fixtures    |

## 23. План контрольных демонстраций

После каждого крупного приращения проводится короткая демонстрация:

| После этапа | Демонстрация                                      |
| ----------- | ------------------------------------------------- |
| Stage 1     | два приложения, план и lifecycle polling          |
| Stage 3     | viewer восьми домов и reproducible dataset        |
| Stage 4     | API + simulator, leak/heat/connectivity scenarios |
| Stage 6     | H01 световой pattern по четырём ролям             |
| Stage 7     | H01/H06 уборка и resident safety/service flow     |
| Stage 8     | portfolio → H04 critical triage                   |
| Stage 9     | incident → work order → monitoring/resolution     |
| Stage 10    | push/deep link/offline/restart recovery           |
| Stage 12    | полный пятичастный demo walkthrough               |

## 24. Отложенные production-вопросы

Prototype architecture должна оставлять границы расширения, но roadmap не обещает production:

- реальное подключение Home Assistant или hardware gateways;
- production identity provider и MFA;
- сертифицированные fire/security integrations;
- реальные APNs/FCM credentials и store publication;
- multi-tenant billing и contract management;
- durable time-series/event infrastructure промышленного масштаба;
- юридические требования по персональным данным и emergency dispatch;
- полноценная observability/SRE;
- реальный field inventory и ERP/CRM integration.

Эти темы не должны маскироваться mock-реализацией. Для каждого создаётся отдельный ADR/roadmap после
prototype acceptance.

## 25. Решения перед началом Stage 1

Нужно согласовать:

1. Expo/prebuild рассматривается как рекомендуемая исходная гипотеза или сразу требуется bare RN?
2. Какие минимальные версии iOS и Android целевые?
3. Нужны ли tablet layouts обоим приложениям в prototype scope?
4. Нужен ли настоящий push provider или достаточно полностью проверяемого mock adapter?
5. Какие technician roles сохраняем в первом прототипе?
6. Какие P1 resident/technician сценарии обязательно должны попасть в демонстрацию?
7. Какой способ распространения сборок используется для приёмки?
8. Разрешено ли хранить подготовленные IFC-derived artifacts в Git?
