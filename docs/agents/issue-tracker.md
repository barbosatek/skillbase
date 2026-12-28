# Issue Tracker & Workflow

<!--
Repo-specific operational instructions for agents working with issues, branches,
and pull requests. Keep out of AGENTS.md so it is only loaded when needed.
-->

## Issue Tracker

- **Tool:** GitHub Issues
- **Project / URL:** https://github.com/barbosatek/skillbase/issues

## Labels / Triage

| Label | Meaning |
| --- | --- |
| `bug` | Confirmed defect or regression in core, CLI, or VS Code extension. |
| `enhancement` | New feature, UX improvement, or capability request. |
| `core` | Changes in `packages/core` (discovery, adapters, manifest, toggle engine). |
| `cli` | Changes in `packages/cli` (Ink TUI or subcommands). |
| `vscode` | Changes in `packages/vscode` (Tree View, Status Bar, file watcher). |
| `adapter` | New or updated Harness Adapter implementation. |
| `docs` | Documentation, ADRs, specs, or standards updates. |
| `ready-for-agent` | Spec or ticket is refined and ready for agent implementation. |

## Branch & PR Conventions

- **Branch naming:** `feat/<issue-id>-short-slug`, `fix/<issue-id>-short-slug`, or `chore/<issue-id>-short-slug`
- **Commit style:** Conventional Commits (`feat:`, `fix:`, `chore:`, `docs:`, `test:`, `refactor:`) in imperative mood
- **PR checklist:** Link the issue, keep the PR focused on one vertical slice, include unit/integration tests per `TESTING_STANDARDS.md`, and verify `pnpm build` passes.
