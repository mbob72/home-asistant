# ADR-0001: Expo prebuild/CNG и npm workspaces

- Статус: accepted for Stage 1
- Дата: 2026-08-13

## Контекст

Нужны два React Native приложения, общий код, Android/iOS builds, maps, secure storage, push и
возможность добавлять нативные зависимости. На Stage 1 важно быстро получить устанавливаемый
визуальный прототип, не закрывая путь к нативной конфигурации.

## Решение

- Expo SDK 57 и React Native 0.86;
- Continuous Native Generation / prebuild как основная модель;
- npm workspaces для monorepo;
- Expo Router отдельно в каждом приложении;
- native `ios/` и `android/` каталоги не хранятся до необходимости фиксировать ручные native changes;
- зависимости React/React Native имеют одну версию в workspace.

## Почему

Expo SDK 57 официально поддерживает monorepo и автоматическую Metro-конфигурацию. Prebuild позволяет
использовать config plugins и development builds, но не требует вручную сопровождать два комплекта
native проектов на раннем этапе. npm выбран как доступный базовый инструмент с hoisted dependency
layout и одним lockfile.

## Последствия

- команды EAS выполняются из каталога конкретного приложения;
- npm использует `legacy-peer-deps=true`: `react-native-worklets@0.10.1`, рекомендованный Expo SDK 57,
  объявляет peer range до React Native 0.86 без patch-версии 0.86.2; корректность фактического набора
  версий проверяется `expo-doctor`;
- библиотека без config plugin или несовместимая с Expo/RN 0.86 потребует отдельного spike;
- Expo Go удобен для раннего визуального просмотра, но финальные device builds будут development или
  preview builds;
- переход на bare workflow допустим только отдельным ADR с доказанной причиной.

## Источники

- <https://docs.expo.dev/guides/monorepos/>
- <https://docs.expo.dev/build-reference/build-with-monorepos/>
- <https://docs.expo.dev/get-started/create-a-project/>
