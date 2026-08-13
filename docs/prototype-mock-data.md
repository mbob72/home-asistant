# Данные прототипа: восемь домов, источники и генерация

- Статус: реализованная версия v1, Stage 3 `review`
- Этап: 3 — концепция mock dataset
- Актуально на: 2026-08-13
- Область: общие данные resident- и technician-приложений
- Связанные документы:
  - [сценарии приложения жителя](resident-app-scenarios.md)
  - [концепция приложения технической службы](technician-app-concept.md)
  - [дорожная карта разработки](development-roadmap.md)

## 1. Цель набора данных

Набор должен позволить разработать и продемонстрировать два React Native приложения без подключения
к реальным частным домам:

- resident-приложение подробно работает с одним или несколькими назначенными домами;
- technician-приложение видит портфель из восьми географически разнесённых объектов;
- планы, устройства, состояния, истории и аварии согласованы между собой;
- одинаковый seed создаёт побайтово или семантически воспроизводимый fixture;
- реальные открытые источники, производные данные и синтетика всегда различимы;
- демонстрационные адреса, жители, контакты, credentials и protocol bindings полностью вымышлены.

Dataset является тестовым сценарием продукта, а не цифровым двойником реальных домов и не доказательством
работы физического оборудования.

### 1.1 Реализация v1

Канонический вход — `data/curated/portfolio.json`, генератор — `packages/test-fixtures`, результат —
`data/generated/portfolio.dataset.json` и manifest. Команды:

```bash
npm run data:generate
npm run data:check
```

Версия v1 содержит ровно 8 homes, 644 devices, 1420 entities/states, 14 prepared plans и все
обязательные initial scenarios H01–H08. Подробный отчёт: `data/reports/data-quality.md`.

В отличие от исходной гипотезы, H01 v1 честно помечен как `curated schematic`: Duplex используется
как reference, но binary IFC и непроверенные GlobalIds не включены. Решение зафиксировано ADR 0007.

## 2. Стратегия: один подробный дом и портфель вариантов

Подготовка восьми независимых BIM-моделей не даёт достаточной продуктовой ценности на первом этапе.
Используется следующий баланс:

1. **Дом H01** — эталонный подробный двухэтажный дом: полный план, помещения, около 100 устройств,
   resident routines, уборка и длинная история.
2. **H02 и H03** — производные варианты того же архитектурного основания с иной конфигурацией комнат,
   оборудования и проживающих. Они проверяют, что клиент не зашит на один каталог.
3. **H04–H08** — отдельные компактные схематические планы с полноценным operational state, incidents
   и service history. Их задача — разнообразие портфеля, а не BIM-визуализация.

В результате technician-приложение демонстрирует восемь действительно разных эксплуатационных
ситуаций, а стоимость подготовки геометрии остаётся разумной.

## 3. Классификация происхождения данных

Каждая запись имеет `dataOrigin` и, где применимо, `sourceRef`:

| Значение    | Смысл                                               | Пример                                               |
| ----------- | --------------------------------------------------- | ---------------------------------------------------- |
| `source`    | непосредственно извлечено из открытого источника    | стена или IfcSpace из Duplex IFC                     |
| `derived`   | вычислено из source или создано его преобразованием | 2D polygon помещения, локальная координата           |
| `synthetic` | полностью сгенерировано для прототипа               | датчик протечки, житель, telemetry event             |
| `curated`   | вручную спроектировано командой для demo            | название комнаты, сценарий аварии, permission preset |

Для записей из IFC дополнительно сохраняются:

```text
sourceDataset
sourceFile
sourceLicense
sourceSha256
sourceEntityType
sourceEntityId
sourceGlobalId
transformationVersion
```

`source` у геометрии не означает реальное наличие датчика или подключение к устройству. Protocol
binding прототипа всегда имеет `synthetic` origin и никогда не содержит credentials.

## 4. Открытые источники

### 4.1 Геометрия: buildingSMART Duplex Apartment

Основной кандидат — набор **Duplex Apartment** в buildingSMART Community Sample Test Files:

<https://github.com/buildingsmart-community/Community-Sample-Test-Files/tree/main/IFC%202.3.0.1%20%28IFC%202x3%29/Duplex%20Apartment>

Набор содержит:

- `Duplex_A_20110907.ifc` — архитектура;
- `Duplex_Electrical_20121207.ifc` — электрическая модель;
- `Duplex_MEP_20110907.ifc` — инженерные системы;
- `Duplex_M_20111024_ROOMS_AND_SPACES.ifc` — помещения и пространства;
- `Duplex_Plumbing_20121113.ifc` — сантехника;
- COBie design/handover spreadsheets;
- изображения дисциплин.

Это известный двухэтажный учебный пример, опубликованный под CC BY 4.0 с требованием attribution и
указания изменений. Репозиторий community предупреждает, что его файлы не являются официально
валидированными примерами buildingSMART, поэтому перед использованием выполняется аудит схемы,
геометрии, пространственной структуры и лицензии.

Использование:

- H01 — одна жилая секция с максимально сохранённой геометрией;
- H02 — отражённая/адаптированная производная секция;
- H03 — упрощённый производный вариант с другим назначением комнат;
- исходные MEP-элементы используются как кандидаты, но не объявляются подключёнными устройствами.

### 4.2 Подход к данным Home Assistant

Модель `device → entities` берётся как доменная ориентация, а не как выгрузка реального экземпляра.
Один физический мультисенсор может публиковать температуру, влажность, CO₂, battery и connectivity.
Stable `deviceId` и `entityId` не строятся из изменяемого IP, имени или URL.

Справочные страницы:

- <https://developers.home-assistant.io/docs/device_registry_index/>
- <https://developers.home-assistant.io/docs/entity_registry_index/>
- <https://developers.home-assistant.io/docs/core/entity/sensor/>

В прототип не импортируются реальные registries, токены, MAC-адреса, история или конфигурация
Home Assistant пользователя.

### 4.3 Ритмы активности: CASAS Smart Home datasets

Для правдоподобного времени бытовых событий можно использовать агрегированные закономерности из
открытых исследовательских наборов CASAS:

<https://casas.wsu.edu/datasets/index>

Подходящие категории: Aruba (один житель), Cairo/Milan (жители и животное), HH/RW/IHS longitudinal
homes и Atmo (несколько жителей и качество воздуха).

Ограничения использования:

- не копировать идентичность или точную историю конкретного участника;
- не переносить план CASAS на Duplex;
- не выдавать motion/door события CASAS за события выбранного демонстрационного дома;
- использовать только для настройки вероятностей, длительностей и последовательностей;
- сгенерированный результат помечать `synthetic`, а CASAS указывать как методический reference.

### 4.4 Подходы из Building Operator MVP

Из соседнего проекта `building_watchig` повторно используются идеи и, после отделения от госпитальной
предметной области, части offline pipeline:

- аудит IFC до генерации;
- нормализация координат по этажу;
- подготовка 2D scene вне мобильного клиента;
- разделение plan, stable catalog и hot operational state;
- model card, checksums и attribution;
- фиксированный seed и детерминированные manifest/statistics;
- validation reports и запрет выдавать synthetic binding за IFC-derived.

Hospital geometry и каталог 18 000 устройств в новый продукт не копируются.

## 5. Что создаётся синтетически

Следующие данные всегда являются mock/synthetic или curated:

- сервисная компания, регионы, команды и сотрудники;
- названия домов, псевдоадреса, приблизительные координаты и контакты;
- жители, роли, приглашения и service grants;
- договоры, SLA, окна визитов и work orders;
- перечень установленных smart devices и их bindings;
- значения датчиков, connectivity, battery и firmware state;
- resident scenes, lighting patterns, automations и cleaning patterns;
- инциденты, detections, команды, сообщения и аудит;
- погода и тарифы, если не подключён отдельный зафиксированный источник;
- изображения/кадры камер — только специально созданные безопасные заглушки;
- вся история присутствия и бытовой активности.

Никаких реальных адресов частных домов, ФИО, телефонов, лиц, видеозаписей или идентификаторов устройств
в fixture быть не должно.

## 6. Демонстрационная география

Объекты распределены по вымышленным сервисным зонам, привязанным к крупным регионам только для
проверки карты, расстояний, часовых поясов и погоды. Точные координаты смещены и не соответствуют
частному адресу.

| ID  | Псевдоним     | Сервисная зона          | Timezone             | Назначение в demo                 |
| --- | ------------- | ----------------------- | -------------------- | --------------------------------- |
| H01 | North House   | Московская область      | `Europe/Moscow`      | главный подробный resident-дом    |
| H02 | Pine House    | Ленинградская область   | `Europe/Moscow`      | отопление и удалённая диагностика |
| H03 | Lake House    | Республика Карелия      | `Europe/Moscow`      | дача, vacation и потеря связи     |
| H04 | Garden House  | Краснодарский край      | `Europe/Moscow`      | вода, полив и протечка            |
| H05 | Solar House   | Свердловская область    | `Asia/Yekaterinburg` | solar, battery и EV load          |
| H06 | Family House  | Республика Татарстан    | `Europe/Moscow`      | семья, роли, уборка и робот       |
| H07 | Smart Cottage | Новосибирская область   | `Asia/Novosibirsk`   | gateway degradation и мороз       |
| H08 | Baltic House  | Калининградская область | `Europe/Kaliningrad` | нормальный объект и maintenance   |

Названия и география обратимы. `siteId` остаётся стабильным при переименовании.

## 7. Сводка восьми домов

| ID        |                        План | Устройства |  Entities | Начальное состояние | Главная проверка            |
| --------- | --------------------------: | ---------: | --------: | ------------------- | --------------------------- |
| H01       |          подробный, 2 этажа |        108 |      ~245 | warning             | полный resident UX          |
| H02       |            derived, 2 этажа |         82 |      ~180 | major               | отказ отопительного контура |
| H03       |            derived, 2 этажа |         61 |      ~132 | offline/degraded    | дача и резервный канал      |
| H04       | schematic, 1 этаж + участок |         73 |      ~154 | critical            | протечка и клапан           |
| H05       |          schematic, 2 этажа |         96 |      ~218 | warning             | solar/battery/EV            |
| H06       |          schematic, 2 этажа |         89 |      ~201 | warning             | уборка, дети и животное     |
| H07       |          schematic, 2 этажа |         77 |      ~169 | major               | gateway и риск замерзания   |
| H08       |           schematic, 1 этаж |         58 |      ~121 | normal              | плановое обслуживание       |
| **Итого** |                             |    **644** | **~1420** | смешанный портфель  | technician monitoring       |

Точные counts фиксируются после аудита IFC и генерации. Manifest обязан объяснять расхождение с
целевыми числами.

## 8. Дом H01 — North House

### 8.1 Назначение

Эталонный дом для полного resident-приложения и подробного site workspace технической службы.
Supervisor имеет также доступ к H03 как к даче, что проверяет переключение между домами.

### 8.2 Пространство

- два жилых этажа, около 190–220 м²;
- первый этаж: тамбур, холл, кухня-столовая, гостиная, кабинет/гостевая, санузел, техпомещение,
  гараж и терраса;
- второй этаж: спальня родителей, две детские, ванная, гардеробная и холл;
- наружные зоны: крыльцо, двор, въезд и небольшой сад;
- геометрия основана на одной секции Duplex и проходит ручную semantic mapping комнат.

### 8.3 Жители и роли

- `resident-h01-supervisor-01` — supervisor;
- `resident-h01-adult-01` — adult;
- `resident-h01-child-01` и `resident-h01-child-02` — child с разными комнатами;
- временный `guest-h01-01` — guest только на заданное окно;
- household включает домашнее животное без персональных реальных данных.

### 8.4 Оснащение

- 25 групп света, включая dimming и adjustable color temperature;
- 11 приводов штор;
- 11 room multisensors: presence, illuminance, temperature, humidity;
- 6 CO₂ sensors;
- 8 зон отопления, вентиляция и кондиционирование основных зон;
- 15 door/window contacts, smart lock, garage и gate;
- 8 leak sensors и 2 shutoff valves;
- smoke/heat, CO и gas safety devices;
- вводной и групповые electric meters, water meter;
- solar, battery и EV charger;
- один робот-пылесос первого этажа и один второго этажа;
- irrigation, soil sensors и outdoor weather fixture;
- 3 камеры представлены только status entities и mock thumbnails.

### 8.5 Resident fixtures

Световые patterns: `Morning`, `Dinner`, `Movie`, `Reading`, `Night path`, `Away simulation`.

Cleaning patterns: `Kitchen after dinner`, `First floor after leaving`, `Children rooms`, `Quiet
vacuum`, `Wet cleaning without carpets`.

Текущий generated Stage 7 fixture материализует эту концепцию четырьмя проверяемыми presets:
`Быстрая уборка`, `Только кухня` (vacuum + wet), `Весь первый этаж` (no-go garage) и `Тихая детская`.
H01 содержит ровно два cleaning robot; automations запускают quick pattern после `away` и full-floor
pattern по расписанию. H06 даёт отдельный `maintenance` block, который нельзя снять обычным Resume.

Automations включают присутствие/освещённость, CO₂, влажность ванной, открытое окно, уход, приход,
night route, EV deadline и полив.

### 8.6 Начальное состояние

Дом доступен, большинство систем normal. Warning: ресурс фильтра вентиляции 12% и одна батарея
оконного датчика 14%. На первом этаже завершилась уборка с пропущенной закрытой комнатой. Это даёт
resident-приложению полезные, но не аварийные задачи.

## 9. Дом H02 — Pine House

### 9.1 Назначение

Проверка диагностики отопления, трендов, сервисного grant и выезда.

### 9.2 Конфигурация

- derived Duplex plan с отражённой секцией;
- газовый или электрический теплогенератор fixture, гидравлические контуры и тёплые полы;
- без solar/battery, один робот-пылесос;
- один supervisor и один adult;
- contract tier `priority`.

### 9.3 Начальный major incident

`INC-H02-HEAT-001`: температура второго этажа падает при запросе тепла. Насос работает, но один
контур не показывает ожидаемый расход. За 90 минут до начала инцидента были несколько колебаний
привода клапана.

Данные должны позволять:

- увидеть наружную температуру и скорость охлаждения;
- сравнить supply/return и положение клапана;
- выполнить разрешённый self-test;
- запросить resident grant на reset;
- создать work order;
- после действия наблюдать stable recovery, а не закрыть incident по HTTP 200.

## 10. Дом H03 — Lake House

### 10.1 Назначение

Дача, обычно находящаяся в vacation mode. Проверяет несколько домов одного supervisor, отсутствие
людей, резервную связь, freshness и защиту от замерзания.

### 10.2 Конфигурация

- упрощённый derived двухэтажный план;
- 61 устройство, минимальная бытовая автоматика;
- автономное отопление, water shutoff, perimeter и backup LTE fixture;
- один переносимый робот-пылесос с картами двух этажей;
- contract tier `standard`.

### 10.3 Начальное состояние

Основной канал offline 42 минуты, gateway доступен через резервный канал с редким обновлением.
Часть battery devices имеет stale state, но локальная frost protection сообщает normal. Technician
должен отличить `unknown/stale` от critical и не создавать device incident на каждый датчик.

Resident видит vacation summary, последнее достоверное состояние и сообщение о деградации связи.

## 11. Дом H04 — Garden House

### 11.1 Назначение

Главный critical demo: протечка, расход воды, автоматическое перекрытие, resident notification и
выезд. Дополнительно проверяет полив и наружные зоны.

### 11.2 Конфигурация

- одноэтажный schematic plan с отдельной котельной и большим участком;
- 10 leak sensors, вводной и зональный valves;
- water meter, pressure, irrigation controller и 6 зон полива;
- pool/pond в MVP не моделируется как управляемая установка;
- один supervisor, guest «садовник» с ограниченным окном.

### 11.3 Начальный critical incident

`INC-H04-WATER-001`: протечка в техническом помещении. Локальное правило отправило закрытие вводного
клапана. Command имеет `executed`, position sensor через несколько секунд подтвердил `closed`, но
расход ещё кратко снижался, а не исчез мгновенно.

Сценарий демонстрирует:

- различие command lifecycle и actual state;
- automatic grouping leak detector + flow anomaly;
- блокировку полива и remote valve open;
- согласование сервисного доступа;
- monitoring после ремонта;
- resident confirmation перед окончательным закрытием.

## 12. Дом H05 — Solar House

### 12.1 Назначение

Энергетическая сводка, солнечная генерация, аккумулятор, EV и ограничение пиковой мощности.

### 12.2 Конфигурация

- schematic двухэтажный дом;
- 12 групповых energy channels;
- solar inverter, battery, grid meter, EV charger и heat pump;
- несколько управляемых некритичных нагрузок;
- contract tier `energy-plus`.

### 12.3 Начальное warning

EV заряжается медленнее ожидаемого: load-management снижает ток из-за одновременной работы heat pump
и низкого battery reserve. Это объяснимое ограничение, а не поломка. Параллельно inverter сообщает
некритическое firmware recommendation.

Данные проверяют, что technician не превращает каждую паузу зарядки в incident, а resident видит
причину и прогноз готовности.

## 13. Дом H06 — Family House

### 13.1 Назначение

Проверка четырёх resident roles, privacy, сложных уборочных workflows и домашнего животного.

### 13.2 Конфигурация

- schematic двухэтажный дом с двумя детскими и игровой;
- supervisor, adult, два child и активный guest;
- два робота, no-go zones, carpet zones и pet-safe mode;
- расширенное освещение и простая климатическая система;
- contract tier `standard`.

### 13.3 Начальный cleaning warning

Робот второго этажа находится в `blocked`: brush jam в детской. Задание имеет одну завершённую,
одну частично убранную и одну не начатую комнату. Child видит безопасный preset и просьбу позвать
взрослого; adult получает инструкцию, technician видит диагностический code без истории присутствия.

После устранения пользователь выбирает продолжение или пропуск. Повтор ошибки формирует maintenance
recommendation, но не critical incident.

## 14. Дом H07 — Smart Cottage

### 14.1 Назначение

Проверка connectivity tree, холодного климата, массового offline и SLA escalation.

### 14.2 Конфигурация

- schematic двухэтажный дом;
- основная и резервная связь;
- gateway, Zigbee-like bridge fixture и wired heating controller;
- отопление и leak protection продолжают локальную работу при потере cloud;
- contract tier `priority`.

### 14.3 Начальный major incident

Bridge перестал передавать 28 wireless devices, но wired boiler telemetry остаётся свежей. Наружная
температура низкая, поэтому incident имеет major priority и короткий observation window. Данные
проверяют common-cause correlation, отсутствие 28 выездов и разделение cloud observability от
локальной автоматики.

## 15. Дом H08 — Baltic House

### 15.1 Назначение

Контрольный normal объект и плановое обслуживание. Нужен, чтобы интерфейс не состоял только из
аварий и корректно показывал дом без active incidents.

### 15.2 Конфигурация

- одноэтажный schematic дом;
- базовые lighting, heating, ventilation, perimeter и water protection;
- один робот-пылесос;
- contract tier `standard`.

### 15.3 Начальное состояние

Все данные свежие, active incidents отсутствуют. Через 12 дней планируется замена фильтра, а через 30
дней — тест клапана. Technician видит maintenance plan, resident — ненавязчивую рекомендацию без
красного статуса.

## 16. Каталог типов устройств

Fixture использует vendor-neutral типы. Название производителя, model и firmware являются
синтетическими и не должны совпадать с реальными серийными номерами.

### 16.1 Свет и шторы

- `light-circuit`;
- `dimmable-light`;
- `tunable-white-light`;
- `wall-control-panel`;
- `blind-actuator`;
- `curtain-actuator`.

### 16.2 Комфорт и HVAC

- `room-multisensor`;
- `co2-sensor`;
- `thermostat`;
- `floor-heating-zone`;
- `radiator-valve`;
- `heat-generator`;
- `heat-pump`;
- `ventilation-unit`;
- `air-conditioner`;
- `humidifier` / `air-purifier`.

### 16.3 Безопасность и вода

- `door-contact` / `window-contact`;
- `smart-lock`, `gate-drive`, `garage-drive`;
- `motion-sensor`;
- `smoke-detector`, `heat-detector`, `co-detector`, `gas-detector`;
- `leak-sensor`, `water-meter`, `pressure-sensor`, `shutoff-valve`.

### 16.4 Энергия

- `main-electric-meter`;
- `circuit-meter`;
- `solar-inverter`;
- `battery-storage`;
- `ev-charger`;
- `controllable-load`.

### 16.5 Уборка, быт и участок

- `robot-vacuum`;
- `robot-dock`;
- `washer`, `dishwasher`;
- `irrigation-controller`;
- `soil-moisture-sensor`;
- `weather-station`;
- `outdoor-light`.

### 16.6 Инфраструктура

- `site-gateway`;
- `protocol-bridge`;
- `network-uplink`;
- `backup-uplink`;
- `ups`.

## 17. Device и entity model

Пример одного физического устройства:

```json
{
  "deviceId": "dev-h01-living-multisensor-01",
  "siteId": "site-h01",
  "areaId": "area-h01-living",
  "type": "room-multisensor",
  "name": "Мультисенсор гостиной",
  "dataOrigin": "synthetic",
  "binding": {
    "adapter": "mock-zigbee",
    "reference": "sim://h01/zigbee/living-ms-01",
    "dataOrigin": "synthetic"
  },
  "entityIds": [
    "sensor.h01_living_temperature",
    "sensor.h01_living_humidity",
    "sensor.h01_living_illuminance",
    "binary_sensor.h01_living_presence",
    "sensor.h01_living_battery"
  ]
}
```

Stable metadata не содержит текущего `state`, battery value или operational health. Mutable entity
state хранится отдельно с `revision`, `observedAt`, `receivedAt`, `quality` и `source`.

## 18. Планы и пространственные данные

### 18.1 Подготовленный формат

Мобильный клиент не парсит IFC. Offline pipeline создаёт:

- `site-index.json`;
- отдельный `floor-scene.json` на этаж;
- polygons помещений;
- walls, doors, windows, stairs и fixed equipment;
- bounds, local origin и единицы;
- anchors устройств;
- версии и provenance.

### 18.2 Уровни геометрии

- H01: подробные стены, двери, окна, stairs и rooms;
- H02/H03: derived geometry с documented transformations;
- H04–H08: curated schematic SVG/JSON polygons в тех же runtime contracts;
- наружная карта site — отдельный слой, а не фиктивный «этаж».

### 18.3 Размещение synthetic устройств

Правила placement зависят от типа:

- ceiling sensors — внутри room polygon с отступом от стен;
- window/door contacts — около соответствующего opening;
- leak sensors — рядом с сантехническими fixtures/risks;
- thermostat/control panel — на доступной стене;
- valves/meters/gateway — в technical areas;
- robot dock — на стене с clearance zone;
- outdoor devices — внутри site zone.

Placement проходит validator: точка должна принадлежать разрешённой зоне, не пересекать стену и иметь
совместимый floor/site scope. Ручные корректировки сохраняются как curated override.

## 19. Генерация состояний

### 19.1 Детерминированность

Базовый seed: `20260813`. Для дома и подсистемы вычисляется дочерний seed:

```text
seed(siteId, system, scenarioVersion)
```

Одинаковые inputs создают одинаковые catalogs, initial snapshots и scripted histories. Текущее время
не используется как скрытый random seed.

### 19.2 Нормальное поведение

Симулятор учитывает:

- локальное время и день недели;
- primary/overlay home modes;
- synthetic household presence;
- наружную погоду;
- тепловую инерцию зон;
- CO₂/влажность при присутствии и вентиляции;
- свет по времени, lux и routines;
- water/energy loads;
- battery discharge и connectivity noise;
- cleaning run lifecycle;
- solar generation, battery и EV schedule.

Это упрощённая причинно-согласованная модель, а не инженерный расчёт здания.

### 19.3 Сценарные ветви

Каждый scripted scenario задаёт:

```text
initial state
timeline triggers
telemetry changes
detections
incident transitions
allowed user/service actions
command outcomes
recovery evidence
final state
```

Все timestamps генерируются относительно `scenarioEpoch`, а не даты запуска теста.

## 20. Библиотека событий

### 20.1 Resident-oriented

- приход/уход и смена home mode;
- запуск/частичное выполнение lighting pattern;
- manual override автоматизации;
- открытое окно при отоплении;
- рост CO₂ и работа вентиляции;
- shower humidity cycle;
- уборка комнаты, blocked robot, закрытая дверь, empty bin;
- EV deadline и peak limit;
- guest access start/end;
- завершение бытовой техники.

### 20.2 Technician-oriented

- leak + valve command + confirmed closure;
- heat circuit degradation;
- gateway/bridge mass offline;
- stale data и backup channel;
- smoke/CO/gas scripted emergency;
- overload/protection trip;
- device battery and maintenance due;
- command accepted without convergence;
- incident duplicate/correlation/reopen;
- work order, service grant и stable recovery.

### 20.3 Command outcomes

Детерминированный simulator поддерживает:

- `confirmed` — intent и telemetry сошлись;
- `partial` — часть scene/device group не ответила;
- `failed` — adapter вернул ошибку;
- `timed_out` — состояние не подтверждено в срок;
- `unknown` — transport result неизвестен;
- `blocked_by_policy` — permission или safety interlock;
- `superseded` — допустимо заменено более новым намерением.

## 21. Начальные инциденты портфеля

| Incident            | Дом | Severity | State        | Назначение                 |
| ------------------- | --- | -------- | ------------ | -------------------------- |
| `INC-H04-WATER-001` | H04 | critical | acknowledged | протечка и закрытый клапан |
| `INC-H02-HEAT-001`  | H02 | major    | triaged      | контур отопления           |
| `INC-H07-CONN-001`  | H07 | major    | assigned     | общий bridge offline       |
| `INC-H03-LINK-001`  | H03 | warning  | monitoring   | основной канал связи       |
| `INC-H01-MNT-001`   | H01 | warning  | new          | вентиляционный фильтр      |
| `INC-H06-CLEAN-001` | H06 | warning  | new          | повторяющийся brush jam    |

H05 имеет explainable warning без incident, H08 — только будущие maintenance tasks. Это проверяет,
что status, detection, recommendation и incident не объединены в одно понятие.

## 22. История и объём данных

Для каждого дома создаются:

- current stable catalog;
- current authoritative snapshot;
- 7 дней детальной истории с частотой, зависящей от entity class;
- 30 дней агрегированной истории;
- 20–50 audit events;
- resident scenes/automations по профилю дома;
- 0–6 active incidents и 5–15 historical incidents;
- 0–5 open/planned work orders;
- maintenance schedule на 12 месяцев.

Частоты не должны быть одинаковыми для всех entities:

- security discrete events — по изменению;
- temperature/humidity — примерно раз в 1–5 минут или significant change;
- power — чаще в активном detailed scenario;
- battery/firmware — редко;
- command polling state — быстро только во время lifecycle.

Для UI performance отдельно создаётся stress fixture, увеличивающий число домов и событий без
изменения canonical восьми домов.

## 23. Предлагаемая структура каталогов

```text
data/
├── source/
│   ├── duplex/
│   │   ├── model-card.md
│   │   ├── LICENSE.md
│   │   ├── checksums.json
│   │   └── *.ifc
│   └── references/
│       └── casas-model-card.md
├── curated/
│   ├── sites.yaml
│   ├── room-mapping/
│   ├── device-templates/
│   ├── placement-overrides/
│   └── scenarios/
├── generated/
│   ├── portfolio.manifest.json
│   ├── sites/
│   │   └── site-h01/
│   │       ├── site.json
│   │       ├── floors/
│   │       ├── catalog.json.gz
│   │       ├── snapshot.json.gz
│   │       ├── history/
│   │       └── scenario-index.json
│   └── users-and-access.json.gz
└── reports/
    ├── source-audit.json
    ├── geometry-validation.json
    ├── catalog-validation.json
    └── reproducibility.json
```

`data/generated` никогда не редактируется вручную. Curated input и generator version являются
source of truth для воспроизведения.

## 24. Offline pipeline

```text
Download / verify source
→ audit IFC and license
→ select one Duplex section
→ extract floors, rooms and openings
→ normalize coordinates
→ apply curated room semantics
→ derive H02/H03 and load schematic H04–H08
→ place device templates and overrides
→ generate residents, roles, contracts and service portfolio
→ generate catalogs and initial states
→ simulate histories and scripted incidents
→ validate cross-record invariants
→ emit manifests, checksums and reports
```

Pipeline должен запускаться одной documented командой в зафиксированной среде. Большие исходные IFC
могут не храниться в Git, но download URL, license, checksum и expected audit должны храниться.

## 25. Валидация

### 25.1 Геометрия

- уникальные стабильные IDs;
- rooms находятся в bounds этажа;
- doors/windows привязаны к допустимым элементам;
- устройство находится в заявленном area/floor;
- одна и та же derived трансформация воспроизводима;
- план имеет единицы и local origin.

### 25.2 Каталог

- каждый entity принадлежит существующему device;
- каждый device принадлежит site и допустимой area либо имеет объяснимый `areaId: null`;
- capability соответствует entity class и единицам;
- нет credentials и реальных MAC/serial/contact data;
- protocol references явно synthetic;
- counts совпадают с manifest.

### 25.3 Operational state

- один актуальный state на entity;
- revisions монотонны;
- `observedAt ≤ receivedAt` с явно моделируемыми исключениями clock skew;
- incident ссылается на существующие site/system/device/detections;
- lifecycle не регрессирует без допустимого reopen;
- command actor имеет роль/grant на момент отправки;
- `confirmed` command имеет evidence либо явно установленную модель подтверждения.

### 25.4 Privacy

Автоматическая проверка запрещает:

- email/телефон, не принадлежащий зарезервированному demo namespace;
- реальные лица и фотографии;
- private IP/MAC/credential-like secrets;
- точные residential coordinates;
- имена/IDs, случайно скопированные из локальной Home Assistant installation.

## 26. Версионирование и manifests

Версии разделяются:

```text
sourceVersion
geometryVersion
catalogVersion
scenarioVersion
datasetVersion
contractVersion
```

`portfolio.manifest.json` содержит:

- seed и generator commit/version;
- source URLs, licenses и SHA-256;
- число sites/floors/areas/devices/entities;
- counts по типам, origin и дому;
- список scripted scenarios;
- generated file checksums;
- известные ограничения;
- timestamp сборки, не влияющий на содержимое fixture.

## 27. Что не берём из внешних источников

- случайный IFC без ясной лицензии;
- реальные дампы Home Assistant;
- публично найденные адреса и камеры частных домов;
- реальные security/access logs;
- телеметрию коммерческого клиента без отдельного соглашения и обезличивания;
- изображения людей или помещений из поисковой выдачи;
- «реальные» protocol IDs, которые нельзя проверить;
- погоду из live API для deterministic acceptance tests.

## 28. Известные ограничения mock dataset

- Duplex — учебный многодисциплинарный пример, а не проект современного smart house;
- H02/H03 используют производную геометрию и не являются независимыми архитектурными проектами;
- H04–H08 имеют schematic, а не BIM-derived планы;
- thermal, airflow, solar и water simulation упрощены;
- CASAS используется только как методический источник ритмов;
- synthetic incidents не доказывают качество detection algorithms в реальном доме;
- mock camera data не проверяет live streaming;
- short polling load на настоящей инфраструктуре требует отдельного performance profile.

## 29. Критерии готовности dataset

Набор считается готовым для разработки, когда:

1. восемь домов имеют стабильные IDs, timezone, service contract и различимые конфигурации;
2. H01 имеет подробный двухэтажный план, H02/H03 — документированные derived plans, H04–H08 —
   валидные schematic plans;
3. catalogs и states проходят runtime schemas и cross-record validation;
4. четыре resident roles представлены тестовыми memberships;
5. technician roles, assignments, grants, incidents и work orders представлены в fixtures;
6. resident-сценарии света, климата и уборки воспроизводимы;
7. портфель содержит normal, warning, major, critical и offline/degraded состояния;
8. команды имеют успешный, partial, failed, timed-out, unknown и policy-blocked outcomes;
9. attribution, licenses, checksums и provenance присутствуют;
10. повтор генерации с тем же seed проходит reproducibility check;
11. automated privacy scan не находит реальные персональные или секретные данные;
12. оба мобильных приложения могут работать только с API fixtures, не читая generated files напрямую.

## 30. Решения, требующие согласования

1. Оставляем ли демонстрационные регионы России или используем полностью вымышленные территории?
2. Подходит ли одна секция Duplex как H01 либо нужен другой открытый IFC частного дома?
3. Должны ли H02/H03 визуально отличаться сильнее, чем отражение и semantic remapping?
4. Нужны ли mock camera thumbnails в первом прототипе?
5. Какой период истории нужен для графиков: 7/30 дней или больше?
6. Храним ли подготовленные IFC-derived artifacts в Git, если лицензия и размер позволяют?
7. Какие сценарии должны быть интерактивно запускаемыми из developer panel?
8. Нужен ли отдельный stress portfolio, например 100 домов, помимо canonical восьми?
