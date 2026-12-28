# Spec: Invocation Filter

- **Status:** Implemented
- **Related Issues:** #11, #12, #13
- **Related ADRs:** ADR-0001, ADR-0002, ADR-0004, ADR-0005

## Problem Statement

Skill collections such as `mattpocock/skills` mix manual slash-command skills (`disable-model-invocation: true`, such as `/grill-me` and `/to-spec`) with auto-invoked or background skills (`grilling`, `tdd`, or `user-invocable: false`). Developers need a fast way to filter views and batch toggles to only the skills a user can invoke (or only manual slash commands) across CLI, TUI, and VS Code.

## Solution

SkillBase parses `user-invocable` (default `true`) and `disable-model-invocation` (default `false`) from `SKILL.md` YAML frontmatter, derives a canonical **Invocation Mode** (`both`, `user-only`, `model-only`, `none`) on every `Skill`, and exposes four **Invocation Filters** (`all`, `user-only`, `user-invocable`, `model-invocable`) across `packages/core`, `packages/cli` (`--invocation` flag and Ink TUI `f` hotkey), and `packages/vscode` (toolbar QuickPick persisted in `workspaceState`).

## Key Decisions

- **Frontmatter Defaults & Case-Insensitivity:** Missing `user-invocable` defaults to `true`; missing `disable-model-invocation` defaults to `false`. Both keys and boolean values parse case-insensitively and ignore trailing inline YAML `#` comments.
- **Scoped Batch Options (`BatchToggleOptions`):** `invocationFilter` applies only to `discoverSkills` and batch namespace/set toggles (`enableNamespace`, `disableNamespace`, `enableSet`, `disableSet`), keeping `ScopeTargetOptions` scope-only for single-skill commands, `listSets`, and `gitignore`.
- **Empty Filter Match on Valid Namespace:** Batch namespace toggling checks namespace existence before applying `invocationFilter`, returning an empty `ToggleBatchResult` (0 changed) rather than `NamespaceNotFound` when the namespace exists but 0 skills match the filter.
- **UI Presentation & Status Bar Invariance:** Non-default invocation modes (`user-only`, `model-only`, `none`) show concise inline badges in CLI `list`, Ink TUI rows, and VS Code item descriptions and tooltips. Empty groups hide while filtered. The VS Code Status Bar always displays the total active skill count across all scopes, while the Skills Tree View description displays the active filter (for example, `Filter: User-only`).

## Verification

- **Unit tests:** `tests/unit/core/InvocationFilter.test.ts`, `tests/unit/cli/InvocationCommand.test.ts`, `tests/unit/cli/InteractiveTui.test.tsx`, `tests/unit/vscode/VsCodeExtension.test.ts`.
- **Integration tests:** `tests/integration/core/DiscoveryIntegration.test.ts`, `tests/integration/vscode/VsCodeExtensionIntegration.test.ts`.
- **E2E tests:** `tests/e2e/CliBinaryE2e.test.ts`.
