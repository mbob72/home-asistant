# Repository working agreement

## Development stages

- Follow `docs/development-roadmap.md`; do not begin a later stage before the current gate is reviewed.
- Keep stage status, decisions, assumptions, evidence and limitations in the repository.
- Do not mark a stage accepted without its documented platform and acceptance evidence.

## Architecture

- Runtime contracts in `packages/contracts` are the wire-contract source of truth from Stage 2.
- Keep stable metadata, mutable operational state, UI-only state and renderer state separate.
- Keep resident and technician workflows in their applications; share primitives and infrastructure.
- Enforce permissions on the backend. UI visibility is never authorization.
- Use short polling only while the relevant screen is active; push is a signal, not state.
- TanStack Query owns server state, cache and polling timers; do not add component timers or copy
  query data into a second store.
- A command lifecycle and actual observed state are separate facts.
- Never put credentials, real resident data or exact private-home coordinates in fixtures or logs.

## Data

- Never parse IFC in a mobile client.
- Do not hand-edit `data/generated`; regenerate it from pinned source and curated inputs.
- Preserve `source`, `derived`, `synthetic` and `curated` provenance.

## Verification

- Run `npm run check` for formatting, lint, strict types and unit tests.
- Run `npm run expo:doctor` after dependency or native-configuration changes.
- Verify both Android and iOS in proportion to the current stage risk.
