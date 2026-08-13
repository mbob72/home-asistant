# Общий mobile foundation

- Статус: Stage 5 `review`
- Клиенты: Resident Mobile и Technician Mobile
- Transport: `packages/api-client`
- Runtime: `packages/mobile-foundation`

## Слои

1. `@home/api-client` — URL, identity header, fetch, AbortSignal, Zod, typed error, revision merge.
2. `@home/mobile-foundation` — QueryClient, query keys/hooks, AppState, NetInfo, SecureStore и session.
3. `@home/ui-kit` — одинаковые loading/empty/error/stale/offline banners.
4. App screens — выбирают scope и превращают готовые данные в presentation.

Screens не используют `fetch`, не создают timers и не копируют query data в UI store.

## Runtime lifecycle

```text
App active + screen focused + online
→ TanStack Query вызывает validated API client
→ snapshot попадает в identity-scoped cache
→ changes запрашиваются с текущего revision
→ pure merge обновляет snapshot

App background
→ focusManager=false
→ active requests cancel
→ polling paused

Identity changed
→ requests cancel
→ cache clear
→ SecureStore write
→ новые identity-scoped keys
```

## Настройка API URL

Expo читает `EXPO_PUBLIC_API_URL` во время bundling/dev start:

```bash
cp .env.example .env
```

Значения:

| Target                  | URL example                     |
| ----------------------- | ------------------------------- |
| iOS Simulator           | `http://127.0.0.1:4100`         |
| Android Emulator        | `http://10.0.2.2:4100`          |
| Physical Android/iPhone | `http://<computer-LAN-IP>:4100` |

Для physical device backend слушает `0.0.0.0`, устройства находятся в одной LAN, firewall разрешает 4100. После изменения `.env` Metro нужно перезапустить с `--clear`.

## Владельцы состояния

| Состояние                  | Владелец                      |
| -------------------------- | ----------------------------- |
| Server snapshot/portfolio  | TanStack Query                |
| Revision reconciliation    | `@home/api-client` pure merge |
| Identity                   | runtime context + SecureStore |
| Foreground/focus/online    | AppState / Router / NetInfo   |
| UI selection/camera        | конкретный feature/renderer   |
| Permissions/actual command | backend simulator             |

## Failure semantics

- non-2xx с валидным envelope → `ApiClientError(code, correlationId)`;
- 2xx с неверным JSON → `CONTRACT_MISMATCH`, данные не попадают в cache;
- revision gap → snapshot invalidation/full refetch;
- offline → polling paused, cached data остаются видимыми как offline/stale;
- identity switch → cache удаляется до нового запроса.

## Проверка

```bash
npm run check
npm run expo:doctor
npm run export:mobile
```

Для live smoke сначала `npm run start:api`, затем запустить приложение с подходящим
`EXPO_PUBLIC_API_URL`. Resident Settings переключает четыре роли; Technician Portfolio — три service
identity. UI должен отобразить новый scope после очистки cache.
