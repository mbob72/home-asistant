# Допущения

## A-001 — Stage 1 использует mock state внутри приложений

До Stage 2/4 приложения импортируют минимальные fixtures из `packages/domain`. Это не wire contract и
не backend state. Замена выполняется через runtime-validated API client после фиксации контрактов.

## A-002 — Expo prebuild является исходной гипотезой

Bare React Native не требуется, пока конкретная нативная зависимость или release workflow не докажет
обратное. Решение обратимо через новый ADR.

## A-003 — Карта не запрашивает геолокацию сотрудника

Stage 1 показывает только mock sites. Permission location не добавляется до утверждения operational
сценария маршрутизации.

## A-004 — AsyncStorage хранит только безопасную preference

Stage 1 сохраняет выбранную mock role. Токены, service grants и offline packages в AsyncStorage не
помещаются; Stage 5/10 добавят secure/encrypted storage.

## A-005 — Physical-device evidence отложено до доступности toolchain

Финальный Stage 12 требует физических Android/iOS устройств. Stage 1 gate требует обе платформы, но
локальная среда на 2026-08-13 не содержит Android SDK/ADB, Watchman, CocoaPods и Maestro; iOS
CoreSimulator недоступен из sandbox. Это ограничение не считается пройденной проверкой.

## A-006 — Duplex является reference, а не заявленным IFC-derived plan

Stage 3 не включает внешний IFC binary и IfcOpenShell toolchain. H01 имеет полный подготовленный
двухэтажный plan, но его provenance — `curated`; H02–H08 — `synthetic`. Точная IFC fidelity и checksum
source-файлов потребуют отдельного pipeline/version и не считаются выполненными скрыто.
