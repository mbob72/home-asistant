# ADR 0009: общий mobile runtime и validated API client

- Статус: accepted для прототипа
- Дата: 2026-08-13

## Контекст

Оба приложения должны одинаково обрабатывать contract mismatch, session identity, lifecycle,
connectivity и polling, не деля при этом feature workflows. Screen-local fetch/timers привели бы к
разным cache keys и утечке данных при переключении роли.

## Решение

- `@home/api-client` не зависит от React Native: добавляет identity header, AbortSignal, error
  envelope и Zod response validation.
- `@home/mobile-foundation` создаёт один QueryClient на приложение, связывает AppState с focusManager,
  NetInfo с onlineManager и очищает cache до смены identity.
- Identity сохраняется в Expo SecureStore на Android/iOS; web fallback использует AsyncStorage.
- Snapshot и changes объединяются только pure revision-aware merge; gap вызывает full invalidation.
- Query keys включают identity и scope. Polling принадлежит TanStack Query и активен только на
  сфокусированном экране/foreground.
- API URL приходит из `EXPO_PUBLIC_API_URL`, потому что localhost имеет разный смысл на телефоне,
  Android emulator и iOS Simulator.

## Последствия

- transport JSON не разбирается в screens;
- смена пользователя не может переиспользовать cache предыдущей роли;
- native modules SecureStore/NetInfo требуют Expo-compatible versions и doctor/export checks;
- actual auth token пока отсутствует: SecureStore хранит только synthetic identity, но boundary готов;
- приложения требуют запущенный backend для live data и явно показывают error/offline состояние.
