# Отчёт об изменениях Stage 1

[Главная](Home) · [Архитектура](Architecture) · [Roadmap](https://github.com/mbob72/home-asistant/blob/main/docs/development-roadmap.md)

- Дата: 2026-08-13
- Статус: `review`
- Scope: два мобильных visual/technical spike и общий инженерный фундамент

## Обобщение

Создан npm monorepo с двумя независимыми Expo/React Native приложениями:

- **Resident Mobile** — dashboard дома, помещения, световые паттерны, уборка и домашние роли;
- **Technician Mobile** — портфель восьми домов, карта, incidents и work orders;
- общие domain, UI, plan и mobile query lifecycle вынесены в packages;
- Android/iOS bundles сформированы для обоих клиентов;
- решения, проверки и ограничения зафиксированы ADR и stage report.

Backend, runtime contracts, simulator и canonical dataset относятся к следующим этапам.

## Где находится каждый слой

| Слой                         | Каталоги и основные файлы                                                                  | Ответственность                                                 |
| ---------------------------- | ------------------------------------------------------------------------------------------ | --------------------------------------------------------------- |
| 1 · App composition          | `apps/*/app/_layout.tsx`, `apps/*/app/(tabs)/_layout.tsx`, `apps/*/app.json`               | Expo runtime, native providers и независимая навигация клиентов |
| 2 · Features                 | `apps/resident-mobile/app/(tabs)/*.tsx`, `apps/technician-mobile/app/(tabs)/*.tsx`         | resident и technician workflows                                 |
| 3 · Presentation             | `packages/ui-kit/src/index.tsx`, `packages/floor-plan/src/index.tsx`, technician `map.tsx` | UI primitives, SVG-план и native map                            |
| 4 · State/data orchestration | `packages/mobile-foundation/src/index.ts`, dashboard screens                               | TanStack Query cache/polling и persisted preference             |
| 5 · Domain                   | `packages/domain/src/index.ts`                                                             | предметные типы, восемь домов, комнаты и чистые selectors       |
| 6 · Infrastructure           | `packages/mobile-foundation`, TanStack Query и native dependencies                         | retry, focus, cancellation и platform adapters                  |

## Файлы приложений

### Resident Mobile

| Файл                                           | Назначение                                            |
| ---------------------------------------------- | ----------------------------------------------------- |
| `apps/resident-mobile/app/_layout.tsx`         | корневые native providers                             |
| `apps/resident-mobile/app/(tabs)/_layout.tsx`  | вкладки Resident                                      |
| `apps/resident-mobile/app/(tabs)/index.tsx`    | dashboard, климат, энергия, быстрые сценарии и уборка |
| `apps/resident-mobile/app/(tabs)/plan.tsx`     | план и выбор помещения                                |
| `apps/resident-mobile/app/(tabs)/routines.tsx` | световые и cleaning routines                          |
| `apps/resident-mobile/app/(tabs)/settings.tsx` | роли и локальная preference                           |

### Technician Mobile

| Файл                                              | Назначение                            |
| ------------------------------------------------- | ------------------------------------- |
| `apps/technician-mobile/app/_layout.tsx`          | корневые native providers             |
| `apps/technician-mobile/app/(tabs)/_layout.tsx`   | вкладки Technician                    |
| `apps/technician-mobile/app/(tabs)/index.tsx`     | risk-first портфель восьми домов      |
| `apps/technician-mobile/app/(tabs)/map.tsx`       | native map смещённых mock coordinates |
| `apps/technician-mobile/app/(tabs)/incidents.tsx` | очередь аварий и SLA-контекст         |
| `apps/technician-mobile/app/(tabs)/work.tsx`      | work orders и выездные задачи         |

## Общие packages

| Package             | Основные файлы                      | Содержимое                                                         |
| ------------------- | ----------------------------------- | ------------------------------------------------------------------ |
| `domain`            | `src/index.ts`, `src/index.test.ts` | H01–H08, rooms, statuses и risk sorting                            |
| `ui-kit`            | `src/index.tsx`                     | palette, cards, metrics, status pills и buttons                    |
| `floor-plan`        | `src/index.tsx`                     | SVG geometry, markers, gestures и accessibility fallback           |
| `mobile-foundation` | `src/index.ts`, `src/index.test.ts` | QueryClient, polling policy, AppState focus и persisted preference |

## Сквозная конфигурация

| Файл                                  | Назначение                                   |
| ------------------------------------- | -------------------------------------------- |
| `package.json`, `package-lock.json`   | workspace, scripts и единый dependency graph |
| `.nvmrc`, `.npmrc`                    | версия Node и peer-dependency workaround     |
| `tsconfig.base.json`                  | strict TypeScript baseline                   |
| `eslint.config.mjs`                   | общий lint                                   |
| `.prettierrc.json`, `.prettierignore` | форматирование                               |
| `vitest.config.ts`                    | unit tests shared packages                   |
| `.maestro/*.yaml`                     | mobile black-box smoke flows                 |

## Проверки

- `npm install` — passed;
- Prettier, ESLint и strict TypeScript — passed;
- Vitest — 2 suites / 4 tests passed;
- Expo Doctor — 20/20 для каждого приложения;
- Android/iOS bundle export — passed для обоих приложений;
- runtime и Maestro пока не запущены из-за отсутствующего device toolchain.

## Ограничения

- приложения пока используют mock state;
- backend permissions и service scopes не реализованы;
- план с 100–300 markers не измерен на реальном устройстве;
- кластеризация ста домов и offline map не измерены;
- Stage 1 станет `accepted` после визуальной проверки на Android/iOS.

Полный версионируемый отчёт находится в
[`reports/stage-1-changes.md`](https://github.com/mbob72/home-asistant/blob/main/reports/stage-1-changes.md).
