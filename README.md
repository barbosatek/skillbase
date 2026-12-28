# SkillBase

Cross-harness AI agent skill manager CLI (`skillbase` / `skb`) and VS Code extension. SkillBase discovers already-installed skills across global, workspace, nested monorepo, and custom scopes, resolves their author/source namespace, groups them into custom skill sets, and toggles them on or off in place.

## Architecture

SkillBase is a `pnpm` TypeScript monorepo targeting Node.js 20+ on macOS and Windows:

- `packages/core` — Harness Adapter registry, multi-scope discovery, lockfile and `SKILL.md` / `agents/openai.yaml` provenance and invocation parsers, deterministic `skillbase.json` and `skillbase-explanations.json` stores, bundled Companion Skill (`skillbase-explain`), safe in-place toggle and delete engines, and conflict detection.
- `packages/cli` — Hybrid Claude Code–style CLI (`skillbase` / `skb`) with an interactive Ink (React) TUI (`Enter`/`i` explanation details, `f` invocation filter, `/` search, `Space` toggle, `d` delete) and scriptable subcommands (`list`, `enable`, `disable`, `delete`/`rm`, `resolve`, `namespace`, `set`, `scope`, `gitignore`, `setup-skill`, `explain`, `--invocation`, `--json`).
- `packages/vscode` — Native VS Code Sidebar Tree View (grouped by Namespace, Skill Set, or Scope, with persisted Invocation Filter and OS Trash deletion), Status Bar active counter, smart Explanation / `SKILL.md` previews, Namespace Guides, Companion Skill installer, Command Palette actions, and live `FileSystemWatcher` sync.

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

# Install the bundled Companion Skill and inspect stored Skill Explanations
skillbase setup-skill
skillbase explain --status
skillbase explain --validate
skillbase explain grill-me
skillbase explain mattpocock
```

## Skill Explanations & Companion Skill

SkillBase stays 100% deterministic with zero LLM API keys or SDKs. Instead, it ships a bundled **Companion Skill** (`skillbase-explain`, `disable-model-invocation: true`) that you install globally once and invoke in your agent harness whenever you install or update skills:

1. The VS Code extension automatically installs and updates `~/.agents/skills/skillbase-explain/SKILL.md` on activation (`skillbase.autoInstallCompanionSkill`, default `true`). CLI-only users can run `skillbase setup-skill` at any time.
2. Run `/skillbase-explain` (or `/skillbase-explain <namespace>` or `/skillbase-explain <skill>`) in your agent harness. Your harness LLM reads `SKILL.md` and `agents/openai.yaml` as data and writes structured ASD-STE100 explanations to `<container>/skillbase-explanations.json`.
3. Browse explanations everywhere:
   - **CLI:** `skillbase explain <skill|namespace>`, `skillbase explain --status`, and `skillbase explain --validate`.
   - **Interactive TUI:** Press `Enter` or `i` on any skill or Namespace header to toggle the inline explanation detail pane. Stale skills show a `stale` badge.
   - **VS Code Extension:** Click any explained skill to open its formatted Explanation Preview (or fall back to raw `SKILL.md` when missing), right-click for **Open Raw SKILL.md**, or click the book icon on a Namespace group for its **Namespace Guide**. Changes to `skillbase-explanations.json` sync live.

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
