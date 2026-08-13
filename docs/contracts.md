# Runtime-контракты версии 2.1.0

- Статус: реализовано, Stage 2 `review`
- Источник истины: `packages/contracts/src/index.ts`
- JSON Schema: `contracts/domain.schema.json`

## Граница контракта

Контракты описывают данные на проводе и принимаемые backend решения. Они не содержат React Native,
transport-кода или UI-состояния. TypeScript-типы выводятся из Zod-схем, поэтому runtime validation и
compile-time типы не расходятся.

Основные группы:

- пространство: company → region → site → home → floor → area → prepared scene;
- каталог: device → entities → capabilities и synthetic simulator binding;
- жители: user, scoped membership, четыре роли и permission input;
- сценарии: lighting pattern, automation, cleaning pattern/run, home mode;
- сервис: assignment, contract, access grant, detection, incident, work order;
- операции: entity state, desired intent, command lifecycle, audit;
- polling: atomic snapshot, incremental changes и standard error envelope.

## Инварианты

1. `Device` описывает физический узел, `Entity` — отдельную функцию этого узла.
2. `EntityState.reported` — наблюдаемое состояние; `Command.intent` и `desired` — намерение, а не
   подтверждение результата.
3. Роль существует только в `HomeMembership` или `ServiceAssignment`; глобальной resident-роли нет.
4. `guest` и `child` ограничены временем/помещениями scope; backend обязан повторить проверку.
5. Snapshot атомарен по revision. Changes связывают `fromRevision` и `toRevision`.
6. В protocol binding разрешён только simulator channel; credentials в dataset запрещены.
7. Terminal command не возвращается в executing. `unknown` может reconciliate в итоговое состояние.
8. Acknowledgement incident не означает resolution.

## Версионирование

Версия `2.1.0` — текущая версия прототипа. Совместимое добавление optional-поля меняет minor;
изменение смысла, обязательного поля или enum без fallback меняет major. Клиент v1 игнорирует
неизвестные поля, но валидирует известную структуру. Все wire responses содержат `contractVersion`.

Команды:

```bash
npm run contracts:generate
npm run contracts:check
npm test -- packages/contracts
```

`contracts:check` сравнивает committed JSON Schema с результатом схем в памяти и падает при stale
файле. Published examples также разбираются тестами.

### История версий

- `1.0.0` (Stage 2) — первый полный domain contract;
- `2.0.0` (Stage 4) — resident snapshot использует отдельный `ResidentIncident` без service-only
  summary; добавлены session/list/catalog/plan/portfolio/history/command request/response schemas.
- `2.1.0` (Stage 7) — добавлены home mode/overlay changes, automation/support/service/acknowledgement
  responses и cleaning automation action.

Major bump выбран намеренно: удаление служебного поля из resident projection несовместимо с первой
review-версией и закрывает privacy boundary до подключения клиентов.

## Permission matrix v1

| Действие                    | Child | Guest | Adult | Supervisor |
| --------------------------- | :---: | :---: | :---: | :--------: |
| Читать назначенный дом      |   ✓   |   ✓   |   ✓   |     ✓      |
| Свет / опубликованная сцена | scope | scope |   ✓   |     ✓      |
| Запустить cleaning preset   | scope |   —   |   ✓   |     ✓      |
| Редактировать сцены/уборку  |   —   |   —   |   ✓   |     ✓      |
| Управлять климатом          | scope | scope |   ✓   |     ✓      |
| Менять основной режим       |   —   |   —   |   ✓   |     ✓      |
| Управлять автоматизациями   |   —   |   —   |   ✓   |     ✓      |
| Управлять пользователями    |   —   |   —   |   —   |     ✓      |
| Выдать service grant        |   —   |   —   |   —   |     ✓      |

`scope` означает дополнительную проверку `homeId`, `areaId` и временного окна.

Начиная со Stage 7 scope применяется также к read projection: catalog, plan, snapshot, history и
changes не возвращают child/guest данные других зон.
