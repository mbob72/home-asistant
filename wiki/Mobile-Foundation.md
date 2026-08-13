# Общий mobile foundation

[Главная](Home) · [Архитектура](Architecture) · [Backend](Backend) · [Полный документ](https://github.com/mbob72/home-asistant/blob/stages-2-7/docs/mobile-foundation.md)

Stage 5 соединяет оба React Native клиента с API, не смешивая их workflows:

```mermaid
flowchart TB
    Resident["Resident screens"] --> Hooks["Mobile query hooks"]
    Technician["Technician screens"] --> Hooks
    Hooks --> Query["TanStack Query<br/>identity-scoped cache"]
    Query --> Client["Validated API client<br/>Zod · errors · merge"]
    Client --> API["Stage 4 API"]
    AppState --> Query
    NetInfo --> Query
    SecureStore --> Identity["Session identity"]
    Identity --> Query
```

`packages/api-client` не знает React Native. `packages/mobile-foundation` владеет AppState, NetInfo,
SecureStore и reusable hooks. UI screens получают только validated data и не запускают собственные
timers/fetch.

Смена identity сначала отменяет запросы и очищает cache, поэтому child не может увидеть supervisor
snapshot из предыдущего query key. Revision gap приводит к full snapshot refetch. Offline/error/stale
видимы разными состояниями.

Backend URL задаётся `EXPO_PUBLIC_API_URL`: iOS Simulator — 127.0.0.1, Android Emulator — 10.0.2.2,
physical device — LAN IP компьютера. Evidence: `reports/stage-5.md`.
