# Stage 6 evidence — Resident core vertical slice

- Статус: `review`
- Дата: 2026-08-13

## Реализовано

- shared selected-home context и multi-home supervisor;
- live home summary, catalog, prepared floor plan и единый room selection;
- команды для switch, brightness, color temperature и cover position;
- desired/actual confirmation через incremental short polling;
- create/update, optimistic versioning, preview и run lighting pattern;
- actual и partial scene execution в simulator;
- privacy-aware resident activity API и экранный журнал;
- backend enforcement ролей, home/area scope и published scene roles;
- runtime Zod schemas, API client methods и OpenAPI routes.

## Code review

Проверены границы авторизации, ownership server state, React render purity, command lifecycle,
cross-home references, privacy projection и воспроизводимость generated artifacts.

До commit найдены и исправлены:

- выбранные дом/этаж/комната корректировались синхронными `setState` в effects — заменено на derived
  selection без каскадных render;
- idempotency key зависел от `Date.now()` в render-defined обработчике — заменён на process-local
  монотонную последовательность;
- TypeScript терял narrowing command intent внутри callback — discriminant захвачен явно;
- accepted entity command раньше не показывал desired state — simulator теперь публикует его до
  фактического outcome;
- scene run проверял permission action, но не published role — добавлена серверная проверка;
- resident journal мог бы раскрывать чужие действия child/guest — добавлена role-aware projection.

Открытые ограничения:

- визуальная, screen-reader и runtime-проверка требует Android/iOS target;
- offline cache пока memory-only (Stage 10);
- controls используют демонстрационные presets вместо sliders;
- H03 доступен supervisor как проверка multi-home, но полный resident showcase остаётся H01.

## Verification

| Проверка                              | Результат                 |
| ------------------------------------- | ------------------------- |
| `npm run check`                       | passed                    |
| Vitest                                | 7 suites, 38 tests passed |
| permission/scene/activity integration | passed                    |
| contract/data/OpenAPI freshness       | passed                    |
| Expo Doctor Resident / Technician     | 20/20, 20/20 passed       |
| Android + iOS exports, оба клиента    | passed                    |
| `git diff --check`                    | passed                    |

## Human acceptance

Пройти шаги из `docs/resident-core.md` на Android и iOS. До этой проверки gate платформенного UI
остаётся `review`; функциональный backend gate закрыт автоматическими тестами.
