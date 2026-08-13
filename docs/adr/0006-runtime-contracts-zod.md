# ADR 0006: Zod как источник runtime-контрактов

- Статус: accepted для прототипа
- Дата: 2026-08-13

## Контекст

Backend, simulator и два React Native клиента должны одинаково трактовать команды, состояния и
права. Одних TypeScript interfaces недостаточно: внешние JSON-данные требуют runtime validation, а
JSON Schema нужна для документации и contract tests.

## Решение

Канонические схемы находятся в `@home/contracts` и описываются Zod 4. TypeScript-типы выводятся через
`z.infer`, JSON Schema детерминированно генерируется встроенным `z.toJSONSchema`. Domain selectors
могут зависеть от типов контрактов, но контракты не зависят от mobile/backend runtime.

Wire version начинается с `1.0.0`. Неизвестные response-поля допускаются для forward compatibility;
неизвестные discriminators и неверные обязательные поля отклоняются.

## Последствия

- runtime и compile-time модель имеют один источник;
- backend обязан валидировать вход и применять permissions, клиент — валидировать ответ;
- generated schema проверяется на freshness в `npm run check`;
- Zod добавлен в production dependency контракта, `tsx` — только для build scripts;
- OpenAPI routes появятся на Stage 4 и будут ссылаться на те же определения.
