# AGENTS.md

Instructions for any AI coding agent working in this repository.

Ionic + Angular app. Standalone components, signals, lazy-loaded feature routes.

## Read these first — every session, before any code

| Document | Covers |
|---|---|
| `docs/architecture.md` | Folder structure, file placement, naming, routing, API layer |
| `docs/styling_guide.md` | BEM, SCSS tokens, Ionic customization, accessibility |

**Mandatory:** open both files at the start of a session and re-read the relevant one before creating, moving, or renaming any file, and before writing any SCSS. Do not rely on memory from a previous session — the documents are the source of truth and may have changed. If a request conflicts with them, say so and ask rather than silently deviating.

## Non-negotiables

- All `*.api.ts` and `*.types.ts` go in `src/app/api/` — never inside a feature folder.
- Pages never call `HttpClient` directly. HTTP lives in the API layer.
- Import Ionic components individually from `@ionic/angular/standalone`. Never `IonicModule`.
- Use `inject()`, `signal()`, `input()`, `output()`. No constructor injection, no `@Input`/`@Output` decorators.
- No `any` in API signatures.
- A component stays in its feature until it is genuinely reused by a second feature.
- All CSS classes are BEM. All colors, spacing and typography come from `src/theme/_tokens.scss`.
- Never reach into Ionic's shadow DOM. Never use `!important` without a comment explaining why.
- Create all four sibling files for a page or component: `.ts`, `.html`, `.scss`, `.spec.ts`.

## Before finishing a task

1. Confirm each new file's location matches the placement rules in `docs/architecture.md`.
2. Confirm new styles pass the checklist at the end of `docs/styling_guide.md`.
3. Register any new route in `app.routes.ts` or `tabs.routes.ts`.

## Scope

Change only what the task requires. Do not reformat unrelated files, do not add dependencies without asking, and do not restructure folders that already follow `docs/architecture.md`.
