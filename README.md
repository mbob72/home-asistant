# Home Service Mobile

Monorepo for two React Native applications:

- **Resident Mobile** — everyday home control, lighting patterns and cleaning;
- **Technician Mobile** — service portfolio, incidents and field work.

The current branch implements Stages 1–7 of the [development roadmap](docs/development-roadmap.md):
the mobile foundation, runtime contracts, canonical data, local authoritative API/simulator and
the complete Resident prototype through cleaning, automations, safety and service consent.
Product scenarios and runbooks are in `docs/`.

Архитектурный вход в документацию: [Home Service Mobile Wiki](wiki/Home.md), включая
[описание текущей архитектуры по слоям](wiki/Architecture.md).
Сводка реализации и карта файлов находятся в [отчёте об изменениях Stage 1](reports/stage-1-changes.md).

## Requirements

- Node.js 22 LTS (see `.nvmrc`)
- npm 11+
- Expo Go or platform development tooling

## Install and run

```bash
npm install
npm run start:resident
npm run start:technician
```

Open the QR code with Expo Go, or use the `ios:*` / `android:*` scripts when the relevant simulator or
emulator is installed.

Для физического Android, iOS Simulator и завтрашней проверки на iPhone используйте
[пошаговый runbook](docs/demo-runbook.md); физическому телефону нужен LAN IP Mac в
`EXPO_PUBLIC_API_URL`.

Запускайте команды по очереди: каждый Expo dev server занимает отдельный процесс и показывает свой
QR-код. Для телефона и компьютера предпочтительна одна локальная сеть.

## Backend prototype

```bash
npm run start:api
curl http://127.0.0.1:4100/health
```

API uses only synthetic data and the explicit mock header `x-demo-user-id`. Routes, polling
semantics and identities are documented in [docs/backend.md](docs/backend.md).

## Verify

```bash
npm run check
npm run expo:doctor
npm run export:mobile
```

Maestro smoke flows live in `.maestro/`. Stage 1 records local toolchain limitations in
`reports/stage-1.md` rather than treating missing device evidence as a pass.
