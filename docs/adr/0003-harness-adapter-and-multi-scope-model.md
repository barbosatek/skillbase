# ADR-0003: Harness Adapter Pattern and Four-Scope Discovery Model

- **Status:** Accepted
- **Date:** 2026-12-27

## Context

AI coding tools store skills in different directories (`.agents/skills`, `.claude/skills`, `.cursor/skills`, `.codex/skills`, `.github/skills`) and use different lockfiles. Users also work across global directories, single-root and multi-root workspaces, monorepo subdirectories, and custom shared folders.

## Decision

We will isolate harness-specific filesystem conventions behind a pluggable **Harness Adapter** (Strategy/Adapter pattern) registry in `packages/core`. Version 1 will ship with the Agent Skills open standard adapter (`.agents/skills`), while keeping future harness adapters drop-in additions.

We will support four independent **Scopes** in v1:
- **Global:** User-level skills directory (for example, `~/.agents/skills`).
- **Workspace:** Each workspace root, including multi-root VS Code workspaces.
- **Nested:** Auto-discovered skills directories in workspace subdirectories (skipping `node_modules` and ignored paths).
- **Custom:** User-configured extra directories stored in `~/.skillbase/config.json`.

Each scope toggles independently. When the same skill name exists in multiple scopes, SkillBase displays a **Shadowed Skill** indicator rather than mutating a different scope.

## Consequences

### Positive
- Adding Claude Code, Cursor, Codex, Antigravity, or Copilot support requires only a new `HarnessAdapter` implementation without changing core toggle or UI logic.
- All four scopes share one discovery and resolution abstraction, handling monorepos and multi-root workspaces cleanly from day one.
- Independent per-scope toggling matches physical harness behavior and avoids surprising side effects across unrelated repositories.

### Negative / Trade-offs
- Nested directory scanning requires careful ignore handling (`node_modules`, `.git`, build outputs) to stay fast on large monorepos.
- A workspace cannot locally hide a global skill without toggling the global scope itself, because harnesses read global directories directly.

## Alternatives Considered

- **Hardcode `.agents/skills` without an adapter interface:** Rejected because supporting additional harnesses is a core roadmap requirement and retrofitting adapters later is costly.
- **Global + Workspace scopes only for v1:** Rejected because monorepo nested skills and shared custom directories are common real-world setups that shape the core `Scope` model.
- **Per-workspace suppression of global skills:** Rejected because harnesses read `~/.agents/skills` directly, making workspace-only hiding impossible without intercepting the harness runtime.
