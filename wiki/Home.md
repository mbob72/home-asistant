# Home Service Mobile — Wiki

Wiki объясняет устройство двух мобильных приложений умного дома и связывает реализацию с
каноническими документами репозитория. Подробные требования, ADR и evidence остаются рядом с кодом;
Wiki даёт короткий маршрут по системе и не дублирует их целиком.

## Быстрый вход

| Раздел                                                                                                            | Что внутри                                                                    |
| ----------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------- |
| [Архитектура по слоям](Architecture)                                                                              | границы слоёв, разрешённые зависимости, владельцы состояния и карта каталогов |
| [Контракты и права](Contracts)                                                                                    | wire schemas, lifecycle и scoped permission matrix                            |
| [Данные восьми домов](Data)                                                                                       | generator, provenance, counts и сценарии H01–H08                              |
| [Backend и simulator](Backend)                                                                                    | API routes, revisions, команды и virtual clock                                |
| [Общий mobile foundation](Mobile-Foundation)                                                                      | API client, cache, lifecycle, network и SecureStore                           |
| [Resident core](Resident-Core)                                                                                    | H01: план, управление, lighting patterns и журнал                             |
| [Сценарии жителя](https://github.com/mbob72/home-asistant/blob/main/docs/resident-app-scenarios.md)               | роли ребёнок, гость, взрослый, супервизор и resident workflows                |
| [Приложение технической службы](https://github.com/mbob72/home-asistant/blob/main/docs/technician-app-concept.md) | портфель домов, аварии, диагностика и работы                                  |
| [Данные прототипа](https://github.com/mbob72/home-asistant/blob/main/docs/prototype-mock-data.md)                 | восемь домов, планы, устройства, события и provenance                         |
| [Roadmap](https://github.com/mbob72/home-asistant/blob/main/docs/development-roadmap.md)                          | этапы, scope и критерии перехода                                              |
| [Архитектурные решения](https://github.com/mbob72/home-asistant/tree/main/docs/adr)                               | почему выбраны Expo, short polling, SVG-план, native map и Maestro            |
| [Отчёт об изменениях Stage 1](Stage-1-Changes)                                                                    | что реализовано и в каких файлах расположен каждый слой                       |
| [Evidence Stage 1](https://github.com/mbob72/home-asistant/blob/main/reports/stage-1.md)                          | выполненные проверки и известные ограничения                                  |

## Система одним взглядом

```mermaid
flowchart LR
    Resident["Житель<br/>iOS / Android"] --> ResidentApp["Resident Mobile"]
    Technician["Техническая служба<br/>iOS / Android"] --> TechnicianApp["Technician Mobile"]

    ResidentApp --> Shared["Общие packages<br/>domain · UI · plan · query lifecycle"]
    TechnicianApp --> Shared

    ResidentApp --> Runtime["Stage 5 mobile runtime"]
    TechnicianApp --> Runtime
    Runtime --> API["Stage 4 Backend API"]
    Contracts["Stage 2 contracts"] --> ResidentApp
    Contracts --> TechnicianApp
    Contracts --> API
    API --> Simulator["Simulator<br/>8 домов"]
    Dataset["Stage 3 dataset<br/>plans · catalog · scenarios"] --> Simulator
```

Stage 1–6 реализованы: оба клиента используют общий validated runtime и live Stage 4 API, а Resident
проходит первый сквозной сценарий на H01. Полнота resident-приложения развивается на Stage 7.

## Два клиента, одна предметная область

- **Resident Mobile** организован вокруг одного назначенного дома, повседневного комфорта,
  освещения, уборки и домашних ролей.
- **Technician Mobile** организован вокруг портфеля географически разнесённых объектов, incident
  triage и работ технической службы.
- Общими являются только предметные типы, transport/lifecycle mechanisms и визуальные primitives.
  Навигация, экраны и workflows принадлежат конкретному приложению.
- Видимость элемента интерфейса не является авторизацией. Реальные role/scope checks появятся на
  backend и будут описаны контрактами на следующих этапах.

## Текущий статус

Stage 6 находится в `review`; Stage 1 также ожидает аппаратную visual/runtime-проверку. Актуальный статус находится в
[roadmap](https://github.com/mbob72/home-asistant/blob/main/docs/development-roadmap.md), а результаты
проверок — в [stage report](https://github.com/mbob72/home-asistant/blob/main/reports/stage-1.md).

## Как читать Wiki

1. Начать с [архитектуры по слоям](Architecture).
2. Выбрать продуктовый клиент: resident или technician.
3. Для причин технических решений открыть соответствующий ADR.
4. Для границы между реализованным и запланированным сверяться с roadmap и stage report.
