# Model card: buildingSMART Duplex Apartment

- Статус источника: reference pinned, binary IFC не включён в репозиторий прототипа
- Источник: buildingSMART Community Sample Test Files
- URL: <https://github.com/buildingsmart-community/Community-Sample-Test-Files/tree/main/IFC%202.3.0.1%20%28IFC%202x3%29/Duplex%20Apartment>
- Лицензия repository: CC BY 4.0
- Назначение: архитектурный reference для ручной semantic mapping H01–H03
- Проверено: 2026-08-13

## Используемые идеи

Duplex — двухэтажный учебный BIM-набор с архитектурной, electrical, MEP, room/space и plumbing
дисциплинами. Community repository прямо предупреждает, что sample files не являются официально
валидированными buildingSMART моделями.

В текущем fixture не заявляется точное автоматическое извлечение IFC. Геометрия H01 подготовлена как
curated schematic representation двухэтажного дома, вдохновлённая семантикой Duplex, и потому имеет
`dataOrigin: curated`, а не `source` или `derived`. H02/H03 являются synthetic variants. Это честнее,
чем помещать непроверенные IFC GlobalIds в mock dataset.

## Почему binary не vendored

- мобильные приложения не должны разбирать IFC;
- Stage 3 должен воспроизводиться без сети и Python/IfcOpenShell;
- лицензия требует attribution и указания изменений, которые сохранены в этом model card;
- подготовленный plan достаточно мал для code review и runtime validation.

Если проекту понадобится точная BIM fidelity, отдельный download/audit workflow должен сохранить
SHA-256 каждого выбранного IFC и сгенерировать новую major-версию plan provenance. До этого текущая
геометрия не выдаётся за IFC-derived.
