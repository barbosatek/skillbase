# SkillBase

Cross-harness AI agent skill manager CLI (`skillbase` / `skb`) and VS Code extension. SkillBase discovers already-installed skills across global, workspace, nested monorepo, and custom scopes, resolves their author/source namespace, groups them into custom skill sets, and toggles them on or off in place.

## Architecture

SkillBase is a `pnpm` TypeScript monorepo targeting Node.js 20+ on macOS and Windows:

- `packages/core` — Harness Adapter registry, multi-scope discovery, lockfile and `SKILL.md` frontmatter provenance parsers, deterministic `skillbase.json` manifest I/O, safe in-place toggle engine, and conflict detection.
- `packages/cli` — Hybrid Claude Code–style CLI (`skillbase` / `skb`) with an interactive Ink (React) TUI and scriptable subcommands (`list`, `enable`, `disable`, `set`, `namespace`, `--json`).
- `packages/vscode` — Native VS Code Sidebar Tree View (grouped by Namespace, Skill Set, or Scope), Status Bar active counter, `SKILL.md` preview, Command Palette actions, and live `FileSystemWatcher` sync.

## Prerequisites

- Node.js 20+
- `pnpm`

## Status & Planned Usage

> **Note:** Documentation and repository setup are complete; the monorepo packages have not been scaffolded yet. Commands below reflect the planned workspace interface.

```bash
pnpm install
pnpm dev
pnpm test:unit
pnpm test:integration
pnpm typecheck
pnpm lint
pnpm build
```

## Documentation

- [AGENTS.md](AGENTS.md) (`CLAUDE.md` symlink) — Always-loaded brief, commands, working principles, and hard constraints.
- [GLOSSARY.md](GLOSSARY.md) — Canonical domain vocabulary and terms to avoid.
- [CODING_STANDARDS.md](CODING_STANDARDS.md) — Judgment-call conventions and pre-PR self-check.
- [TESTING_STANDARDS.md](TESTING_STANDARDS.md) — Test levels, coverage gates, and regression-test rules.
- [docs/adr/](docs/adr/) — Architecture Decision Records.
- [docs/agents/issue-tracker.md](docs/agents/issue-tracker.md) — Issue tracker, labels, branch, and PR conventions.
- [docs/specs/](docs/specs/) — Feature specifications and PRDs.
- [docs/standards/](docs/standards/) — Technology-specific coding standards.

## Refreshing Project Docs

Keep [`.agents/skills/setup-repo/SKILL.md`](.agents/skills/setup-repo/SKILL.md) in the repository. Run `$setup-repo` after scaffolding or stack changes to refresh these documents (for example: `$setup-repo Refresh the testing commands and CI instructions.`).
