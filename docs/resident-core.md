# Resident core vertical slice

- Stage: 6
- Статус: `review`
- Объект демонстрации: H01 North House

## Сквозной путь

Resident выбирает доступный дом, видит live snapshot, открывает этаж и помещение на подготовленном
SVG-плане, отправляет команду устройству, различает desired и actual state, создаёт/просматривает/
запускает световой паттерн и видит действие в privacy-aware журнале.

## Экран → сценарий → слой

| Экран       | Реализованный сценарий                                                         | Оркестрация                                |
| ----------- | ------------------------------------------------------------------------------ | ------------------------------------------ |
| `Home`      | выбор H01/H03 для supervisor, mode, freshness, incidents                       | `ResidentHomeProvider`, `useLiveHome`      |
| `Помещения` | этаж, единый выбор комнаты на плане и в списке, свет/dimming/white/шторы       | catalog/plan queries, command mutation     |
| `Сценарии`  | create/update с expected version, preview, run, partial/unknown status, журнал | scene API, command polling, activity query |
| `Настройки` | смена child/guest/adult/supervisor с очисткой scoped cache                     | mobile runtime identity                    |

Transport payload проверяет `@home/api-client`; TanStack Query владеет server state и short polling;
simulator остаётся авторитетом permissions, desired/actual, revisions и audit. UI никогда не считается
границей авторизации.

## Роли

- child управляет светом только в назначенной области и запускает опубликованные сцены;
- guest управляет разрешённым светом и опубликованными сценами, но не создаёт их;
- adult управляет всем домом, создаёт сцены и видит общий домашний журнал;
- supervisor имеет полный resident scope и может переключаться между назначенными домами.

Журнал для child/guest возвращает только действия текущего пользователя. Adult/supervisor видят
домашние события, но не service-only описание incidents.

## Семантика команд

`accepted` означает только принятое намерение. Для `set_entity` snapshot сразу содержит `desired`, а
после подтверждения simulator переносит значение в `reported` и очищает `desired`. `preview` сцены не
меняет telemetry. `partial`, `failed` и временный `unknown` остаются явными outcome; повтор использует
idempotency key.

## Ручная проверка

1. Запустить API и Resident Mobile по инструкции в `README.md`.
2. В `Home` выбрать H01; у supervisor дополнительно доступен H03.
3. В `Помещения` выбрать этаж/комнату и отправить команду свету: сначала увидеть desired, затем actual.
4. В `Сценарии` создать «Чтение», выполнить Preview и проверить, что actual не изменился; затем запустить.
5. В `Настройки` переключиться на child/guest и убедиться, что создание сцены получает `FORBIDDEN`.
6. Вернуться взрослым и проверить household-события в журнале.

Аппаратная плавность, screen reader и внешний вид на Android/iOS остаются human acceptance, поэтому
этап имеет статус `review`, а не `accepted`.
