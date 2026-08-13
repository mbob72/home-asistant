# ADR-0004: Maestro для mobile E2E

- Статус: accepted for Stage 1
- Дата: 2026-08-13

## Решение

Использовать Maestro для ключевых black-box Android/iOS flows. Unit и component tests не заменяют
mobile E2E; Maestro не заменяет contract и permission integration tests.

Stage 1 содержит smoke flows для обоих приложений. Их реальный запуск требует установленного Maestro
и доступного simulator/emulator или физического устройства.

## Обоснование

Expo документирует Maestro как поддерживаемый путь E2E в EAS Workflows. YAML flows легко читать как
acceptance сценарии и выполнять на обеих платформах.

## Источник

- <https://docs.expo.dev/eas/workflows/examples/e2e-tests/>
