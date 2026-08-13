# Home Service Mobile

Monorepo for two React Native applications:

- **Resident Mobile** — everyday home control, lighting patterns and cleaning;
- **Technician Mobile** — service portfolio, incidents and field work.

The current implementation is Stage 1 of the [development roadmap](docs/development-roadmap.md): a
visual and technical foundation built with Expo/React Native. Product scenarios and mock-data design
are in `docs/`.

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

Запускайте команды по очереди: каждый Expo dev server занимает отдельный процесс и показывает свой
QR-код. Для телефона и компьютера предпочтительна одна локальная сеть.

## Verify

```bash
npm run check
npm run expo:doctor
npm run export:mobile
```

Maestro smoke flows live in `.maestro/`. Stage 1 records local toolchain limitations in
`reports/stage-1.md` rather than treating missing device evidence as a pass.
