# SkillBase

Cross-harness AI agent skill manager CLI (`skillbase` / `skb`) and VS Code extension. SkillBase discovers already-installed skills across global, workspace, nested monorepo, and custom scopes, resolves their author/source namespace, groups them into custom skill sets, and toggles them on or off in place.

## Architecture

SkillBase is a `pnpm` TypeScript monorepo targeting Node.js 20+ on macOS and Windows:

- `packages/core` — Harness Adapter registry, multi-scope discovery, lockfile and `SKILL.md` frontmatter provenance and invocation parsers, deterministic `skillbase.json` manifest I/O, safe in-place toggle engine, and conflict detection.
- `packages/cli` — Hybrid Claude Code–style CLI (`skillbase` / `skb`) with an interactive Ink (React) TUI (`f` invocation filter, `/` search, `Space` toggle, `d` delete) and scriptable subcommands (`list`, `enable`, `disable`, `delete`/`rm`, `resolve`, `namespace`, `set`, `scope`, `gitignore`, `--invocation`, `--json`).
- `packages/vscode` — Native VS Code Sidebar Tree View (grouped by Namespace, Skill Set, or Scope, with persisted Invocation Filter and OS Trash deletion), Status Bar active counter, `SKILL.md` preview, Command Palette actions, and live `FileSystemWatcher` sync.

## Prerequisites

- Node.js 20+
- `pnpm`

## Development & Verification

```bash
pnpm install
pnpm typecheck
pnpm lint
pnpm build        # Runs Unit (>=90% coverage) -> Integration -> Compile
pnpm test:e2e     # Runs isolated E2E tests against compiled CLI binary
```

## CLI Usage (`skillbase` / `skb`)

```bash
# Launch the interactive Ink TUI (in a TTY)
skillbase

# List skills across all scopes with resolved namespaces, invocation modes, and shadowing
skillbase list
skillbase list --namespace mattpocock --invocation user-only --json

# Toggle individual skills, whole namespaces, or custom skill sets
skillbase disable mattpocock/* --invocation user-only
skillbase enable tdd --scope workspace
skillbase resolve tdd --keep active

# Preview or permanently delete skills, namespaces, skill sets, or scopes (prunes skillbase.json + lockfiles)
skillbase delete mattpocock/* --invocation user-only --dry-run
skillbase delete grill-me --scope workspace --yes
skillbase rm --set frontend --yes
skillbase delete --scope global --all --yes

# Manage manual namespaces, skill sets, custom scopes, and Git ignore rules
skillbase namespace set my-skill poteto
skillbase set create frontend
skillbase set add frontend react-compiler tdd
skillbase disable --set frontend
skillbase scope add team ~/team-skills
skillbase gitignore --local
```

## Invocation Filter

SkillBase parses two optional boolean fields from each skill's `SKILL.md` frontmatter: `user-invocable` (defaults to `true`) and `disable-model-invocation` (defaults to `false`). Each skill resolves an **Invocation Mode** (`both`, `user-only`, `model-only`, or `none`) and supports four **Invocation Filters**:

| Filter | Matches | Typical Use |
| --- | --- | --- |
| `all` | Every skill | Default full view |
| `user-only` | `user-invocable: true` and `disable-model-invocation: true` | Show only manual slash commands (for example, `/grill-me`, `/to-spec`) |
| `user-invocable` | `user-invocable: true` | Exclude background `model-only` skills |
| `model-invocable` | `disable-model-invocation: false` | Show skills the agent can auto-invoke |

- **CLI:** Pass `--invocation <filter>` to `list`, `enable`, or `disable` (batch namespace and skill set toggles affect only matching skills).
- **Interactive TUI:** Press `f` to cycle filters; empty groups hide while filtered, and `Space` on a group header toggles only visible skills.
- **VS Code Extension:** Click the filter icon (`SkillBase: Filter by Invocation`) in the Skills sidebar toolbar. The active filter persists per workspace via `workspaceState`, appears in the Skills view description, scopes inline group toggles to visible skills, and keeps the Status Bar showing total active skills.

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
