<div align="center">

# SkillBase

**Cross-harness AI agent skill manager CLI (`skillbase` / `skb`) and VS Code extension.**

Organize installed skills by **Namespace**, group them into **Skill Sets**, toggle them safely in place, inspect **Skill Explanations**, and explore **Learning Journeys** and **Skill Graphs**—with zero LLM API keys or runtime dependencies.

[![Node.js](https://img.shields.io/badge/node-%3E%3D20-339933?logo=node.js&logoColor=white)](https://nodejs.org/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.8-3178C6?logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![VS Code](https://img.shields.io/badge/VS%20Code-%5E1.90-007ACC?logo=visualstudiocode&logoColor=white)](packages/vscode/README.md)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](packages/vscode/LICENSE)

[Why SkillBase?](#why-skillbase) · [Visual Tour](#visual-tour) · [Quick Start](#quick-start) · [Companion Skill](#bundled-companion-skill-zero-api-keys) · [CLI Reference](#cli-reference-skillbase--skb) · [Scope & Directory Layout](#scope--directory-layout) · [Architecture](#architecture)

</div>

---

![SkillBase VS Code Workbench — Editorial Learn Walkthrough with Workspace Markdown Docs](docs/assets/learn-constellation.png)

## Why SkillBase?

AI coding skills follow a flat directory convention (`.agents/skills/<name>/SKILL.md`). Once you install dozens of skills from multiple authors across global and project scopes, five problems appear immediately:

- **No namespaces:** Skills from different authors sit in one flat folder, so you cannot see which skill belongs to whom.
- **No safe toggle:** Disabling a skill usually requires deleting files or breaking relative symlinks.
- **No visibility into invocation modes:** Manual slash commands (`user-only`) mix with background `model-only` skills.
- **No mental model:** Authors build connected workflows where skills hand off artifacts and invoke helper primitives, but flat lists hide those links.
- **No visibility into Markdown inputs and outputs:** Skills read and update repository docs (`GLOSSARY.md`, `AGENTS.md`, `docs/adr/*.md`, `docs/specs/*.md`), yet you must read raw prompts to discover which files each skill touches.

SkillBase manages **already-installed** skills across Global (`~/.agents/skills`), Workspace, Nested monorepo, and Custom scopes without replacing your installer (`npx skills`, `git`, or manual copies).

## Visual Tour

### 1. VS Code Enhanced Native Workbench & Boxless Skill Inspector

Manage skills directly inside the VS Code Activity Bar using 100% native sidebar APIs paired with interactive editor webviews:

- **1-click native checkboxes** on **Skills** and **Skill Sets**, with manual conflict interception so local edits are never overwritten.
- **Color-coded badges** (`!` conflict, `~` stale explanation, `S` shadowed) and an Activity Bar attention counter.
- **Drag-and-drop Skill Sets:** Drag any skill from **Skills** onto any set (including empty sets) in **Skill Sets**.
- **Boxless Editorial Skill Inspector:** Shares the unified `[ Explanation | Raw SKILL.md ]` bar and VS Code `--vscode-*` theme tokens. Displays a labeled key–value metadata strip (`Namespace`, `Scope`, `State`, `Trigger`, `Group`, `Sets`), inline `code` formatting, 2-column **Markdown Docs** (`↓ Reads` / `✎ Writes` with live workspace presence pills, glob match counts, concise purposes, and 1-click file or QuickPick opening), `When to Use`, `How It Works`, `Platform Limits`, `Differences`, copyable `Examples`, raw `SKILL.md`, side-by-side conflict resolution, and bidirectional shadowing notices.

![SkillBase VS Code Enhanced Native Workbench and Editorial Skill Inspector](docs/assets/vscode-workbench.png)

---

### 2. Unified Learn Namespace Guide

Open any **Namespace Guide** in VS Code to explore an author's skills through one tabless **Learn** experience—combining a boxless editorial Hub, guided step-by-step **Learning Journeys**, and an interactive **Single-Skill Focus Graph** with continuous vertex flow animation. Live sidebar toggles sync via incremental `postMessage` updates without resetting your active step, search query, or camera zoom.

#### Editorial Hub — Guided Workflows & Swiss Skills Directory

Every **Namespace Guide** opens on a clean boxless Hub (`Author`, `active/total` status, inline `Enable All` / `Disable All`, flush search, and `All | You invoke | Internal` text tabs):

- **Guided Workflows:** Symmetrical 2-column workflow strip with left accent rails (`Start N-step guide →`) and fallback `routerSkill` hint when stored **Learning Journeys** exist.
- **Skills Directory:** Swiss 2-column layout grouped by Task Group. Click a skill's status dot to toggle it in place (or open the **Skill Inspector** conflict resolver on a `Conflict` dot), or click any skill row to launch its **Single-Skill Focus Graph**.

![SkillBase Learn Task Picker](docs/assets/learn-task-picker.png)

#### Guided Workflows & Single-Skill Focus Graph

Both **Learning Journeys** and **Single-Skill Focus Graphs** share the locked `100vh` split Narrative Coach and animated SVG constellation canvas:

- **Guided Workflows:** Progressive 2-tier S-curve SVG constellation with continuous vertex flow pulses (`<animateMotion>`), clickable mini `.md` doc nodes beneath steps (or above steps invoking runtime helpers), static four-corner HUD (contextual legend, **`[ ◎ Focus | ⊡ Fit ]`** + **`[ − | + ]`** camera controls, anchored **`[ ← Prev | Next → ]`** / **`Replay ↺`** stepper, and **`Docs On / Off`** toggle), dismissible Active Step, Runtime Helper, and `N docs` peek popovers (including a `Skill graph →` jump), tree-branch `Alternative Paths`, and always-open `How It Works` / `When to Use`.
- **Single-Skill Focus Graph:** Click any skill in the Hub (or `Skill graph →` from a popover) to center that skill on the canvas surrounded by upstream (`BEFORE THIS`), downstream (`NEXT STEP`), runtime helpers below, detours/alternatives above, clickable `.md` doc chips, and continuous vertex flow pulses. Click any connected neighbor card to pivot the focus graph with a clickable Coach breadcrumb trail, or click `Inspect ↗` to open its **Skill Inspector**.

![SkillBase Skill Graph Focus Reflow Mode](docs/assets/skill-graph-focus-reflow.png)

---

### 3. Interactive Ink TUI & Scriptable CLI

Use `skillbase` (or `skb`) in any terminal or harness—launch the Claude Code–style interactive TUI with zero arguments to browse skills, filter by invocation mode, toggle safely, and inspect `Reads` / `Writes` Workspace Doc References, or script every action with `--json`:

![SkillBase Interactive Ink TUI](docs/assets/cli-tui.png)

## Core Capabilities

| Capability                   | How It Works                                                                                                                                                                                  |
| ---------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Automatic Namespaces**     | Resolves provenance in order: `skillbase.json` override → `skills-lock.json` / `.skill-lock.json` → `SKILL.md` frontmatter → `unassigned`.                                                    |
| **Custom Skill Sets**        | Group skills many-to-many (for example, `planning`, `frontend`, `shipping`) in deterministic, diff-friendly `skillbase.json`.                                                                 |
| **Safe In-Place Toggling**   | Moves skills between `<skills-dir>` and `<skills-dir>-disabled` at the same directory depth so relative symlinks stay valid. Never overwrites conflicts.                                      |
| **Invocation Filtering**     | Parses `user-invocable`, `disable-model-invocation`, and `agents/openai.yaml` (`allow_implicit_invocation`) to filter `all`, `user-only`, `user-invocable`, or `model-invocable`.             |
| **Workspace Doc References** | Maps user-visible workspace `.md` files and globs each skill reads or writes (`docsRead` / `docsWritten`), resolves live presence on disk, and opens files or QuickPick matches in one click. |
| **Confirmed Deletion**       | Moves files to OS Trash in VS Code (or confirmed removal in CLI), removes symlink entries without touching targets, and prunes `skillbase.json`, lockfiles, explanations, and graphs.         |
| **Bundled Companion Skill**  | Ships `/skillbase-setup` globally so your active harness LLM populates both sidecar stores with SHA-256 staleness tracking.                                                                   |

## Quick Start

### Prerequisites

- **Node.js 20+**
- **pnpm**
- **VS Code 1.90+** _(optional, for the VS Code extension)_

### Build & Run from Source

```bash
git clone https://github.com/barbosatek/skillbase.git
cd skillbase
pnpm install
pnpm build
```

### Launch the CLI / TUI

```bash
# Launch the interactive Ink TUI
node packages/cli/dist/bin.js

# Or link globally so `skillbase` and `skb` work everywhere
pnpm --filter @skillbase/cli link --global
skillbase list
```

### Install the VS Code Extension

```bash
cd packages/vscode
npx @vscode/vsce package --no-dependencies --out /tmp/skillbase-vscode.vsix
code --install-extension /tmp/skillbase-vscode.vsix --force
```

When the VS Code extension activates, it installs and updates the bundled `skillbase-setup` (`v2.0.0`) **Companion Skill** at `~/.agents/skills/skillbase-setup/SKILL.md` (`skillbase.autoInstallCompanionSkill`, default `true`).

## Bundled Companion Skill (Zero API Keys)

SkillBase stays **100% local and deterministic** with no LLM SDKs, API keys, or network calls. It bundles one manual slash-command **Companion Skill** (`/skillbase-setup`, `v2.0.0`, `disable-model-invocation: true`) that runs inside Claude Code, Codex, Cursor, or Antigravity and populates both sidecar stores in one pass:

| Sidecar Store                     | CLI Validation Primitive                   | What `/skillbase-setup` Generates                                                                                                                                                                                                                              |
| --------------------------------- | ------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **`skillbase-explanations.json`** | `skillbase explain --status \| --validate` | Per-skill `summary`, `whenToUse`, `howItWorks`, **Workspace Doc References** (`docsRead`, `docsWritten` as `{ path, purpose }[]` for user-visible workspace `.md` files), `taskGroup`, `platformLimits`, `differences`, `examples`, plus **Namespace Guides**. |
| **`skillbase-graphs.json`**       | `skillbase graph --status \| --validate`   | Author `mentalModel`, semantic layout `layers`, evidence-backed typed `edges`, and prompt-led **Learning Journeys** (required `category`, `userPrompt`, `tagline`, and `steps[].prompt`).                                                                      |

### 3-Step Workflow

1. **Install once:** Automatic on VS Code activation, or run `skillbase setup-skill` in the CLI.
2. **Generate in your harness:** Run `/skillbase-setup` (or pass `<namespace>`, `<skill>`, `explanations only`, `graphs only`, or `--force`). Phase 1 caches per skill by SHA-256 `contentHash`, Phase 2 caches per namespace by `sourceHash`, and both stores validate via `skillbase explain --validate` and `skillbase graph --validate`.
3. **Explore live:** VS Code watches both sidecar files, resolves live workspace `.md` presence on disk, and refreshes the **Skill Inspector** and unified **Learn** **Namespace Guide** immediately.

## CLI Reference (`skillbase` / `skb`)

```bash
# Interactive TUI (default in a TTY)
skillbase

# Discover skills with namespaces, invocation modes, sets, and shadowing
skillbase list
skillbase list --namespace mattpocock --invocation user-only --json

# Toggle single skills, namespaces, or skill sets
skillbase disable mattpocock/* --invocation user-only
skillbase enable tdd --scope workspace
skillbase disable --set frontend
skillbase resolve tdd --keep active

# Preview or delete skills, namespaces, sets, or scopes
skillbase delete mattpocock/* --invocation user-only --dry-run
skillbase delete grill-me --scope workspace --yes
skillbase rm --set frontend --yes
skillbase delete --scope global --all --yes

# Manage manual namespaces, skill sets, custom scopes, and Git ignore rules
skillbase namespace set my-skill poteto
skillbase set create frontend
skillbase set add frontend react-compiler tdd
skillbase scope add team ~/team-skills
skillbase gitignore --local

# Companion skills, explanations, and mental-model skill graphs
skillbase setup-skill
skillbase explain --status
skillbase explain --validate
skillbase explain grill-me
skillbase explain mattpocock
skillbase graph --status
skillbase graph --validate
skillbase graph mattpocock
skillbase graph mattpocock --mermaid
```

## Invocation Filter

SkillBase parses `user-invocable` (default `true`), `disable-model-invocation` (default `false`), and `agents/openai.yaml` (`policy.allow_implicit_invocation`) to derive each skill's **Invocation Mode** (`both`, `user-only`, `model-only`, or `none`):

| Filter            | Matches                                                     | Typical Use                                                       |
| ----------------- | ----------------------------------------------------------- | ----------------------------------------------------------------- |
| `all`             | Every skill                                                 | Default full view                                                 |
| `user-only`       | `user-invocable: true` and `disable-model-invocation: true` | Manual slash commands only (for example, `/grill-me`, `/to-spec`) |
| `user-invocable`  | `user-invocable: true`                                      | Exclude background `model-only` skills                            |
| `model-invocable` | `disable-model-invocation: false`                           | Skills the agent can invoke automatically                         |

- **CLI:** Pass `--invocation <filter>` to `list`, `enable`, `disable`, or `delete`.
- **Interactive TUI:** Press `f` to cycle filters; `Space` on a group header toggles only visible skills.
- **VS Code Extension:** Click the filter icon in the Skills toolbar. The active filter persists per workspace (`workspaceState`), scopes inline group toggles, and keeps the Status Bar displaying total active skills.

## Scope & Directory Layout

SkillBase co-locates each **Scope**'s skills, **Disabled Directory**, lockfile, **Manifest**, **Explanation Store**, and **Skill Graph Store** in the same container directory. Global skills stay in `~/.agents/`, repository skills stay inside each repository's `.agents/` folder, and parent folders that only group multiple repositories need no `.agents/` directory of their own.

| Scope                | Container Path              | Typical Contents                                                                                                                    | Recommended Git Posture                                                                                             |
| -------------------- | --------------------------- | ----------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------- |
| **Global**           | `~/.agents/`                | Cross-repo skills and namespaces (`mattpocock/skills`, `addyosmani/agent-skills`, `cursor/plugins`, `skillbase-setup`)              | Machine-local (not tracked in a repo)                                                                               |
| **Workspace / Repo** | `<repo>/.agents/`           | Repository-specific skills (for example, `setup-repo` or team workflows)                                                            | Track `skills/`, `skills-lock.json`, `skillbase.json`, and `skillbase-explanations.json`; ignore `skills-disabled/` |
| **Nested**           | `<parent>/<child>/.agents/` | Same as Workspace / Repo for monorepo packages or child repositories under a multi-repo parent folder                               | Same as Workspace / Repo per child directory                                                                        |
| **Custom**           | `<parent>/<custom-dir>/`    | Non-standard skill directory registered via `skillbase scope add`; sidecar files sit in `<parent>/` beside `<custom-dir>-disabled/` | Managed by the directory owner                                                                                      |

```text
~/.agents/                              # Global Scope
├── skills/                             # Active global skills
├── skills-disabled/                    # Disabled Directory (toggled-off global skills)
├── .skill-lock.json                    # Lockfile provenance written by global skill installers
├── skillbase.json                      # Manifest (manual namespace overrides & Skill Sets)
├── skillbase-explanations.json         # Explanation Store (Skill Explanations & Namespace Guides)
└── skillbase-graphs.json               # Skill Graph Store (Skill Graphs & Learning Journeys)

<repo>/                                 # Workspace / Repo (or Nested) Scope
├── skills-lock.json                    # Lockfile provenance for external repo-level skills
└── .agents/
    ├── skills/                         # Active repo-specific skills (Git-tracked)
    ├── skills-disabled/                # Disabled Directory (Git-ignored via `skillbase gitignore`)
    ├── skillbase.json                  # Manifest (created on demand for overrides or Skill Sets)
    ├── skillbase-explanations.json     # Explanation Store (`contentHash`-tracked)
    └── skillbase-graphs.json           # Skill Graph Store (`sourceHash`-tracked)

<custom-parent>/                        # Custom Scope
├── <skills-dir>/                       # Active skills
├── <skills-dir>-disabled/              # Disabled Directory
├── .skill-lock.json (or skills-lock.json)
├── skillbase.json                      # Manifest
├── skillbase-explanations.json         # Explanation Store
└── skillbase-graphs.json               # Skill Graph Store
```

Namespace provenance resolves per scope in strict priority order: `skillbase.json` (`manifest`) → `skills-lock.json` / `.skill-lock.json` (`lockfile`) → `SKILL.md` frontmatter (`frontmatter`) → `unassigned`.

## Architecture

SkillBase is a `pnpm` TypeScript monorepo targeting Node.js 20+ on macOS and Windows:

```text
packages/
├── core/     Harness Adapter registry, multi-scope discovery, provenance & invocation parsers,
│             deterministic sidecar stores (skillbase.json, skillbase-explanations.json,
│             skillbase-graphs.json), bundled skillbase-setup companion skill, toggle & delete engines
├── cli/      Hybrid CLI (`skillbase` / `skb`) with interactive Ink (React) TUI and JSON subcommands
└── vscode/   Native Activity Bar Skills & Skill Sets views, FileDecorationProvider, drag-and-drop,
              aligned Skill Inspector, unified Learn Namespace Guide, live watcher
```

All sidecar stores are deterministic, key-sorted JSON files co-located with each scope's skills directory (see [Scope & Directory Layout](#scope--directory-layout)) so teams can commit or `.gitignore` each file independently.

## Development & Verification

Required build test levels are configured in [build-levels.json](build-levels.json) and enforced by [scripts/build.mjs](scripts/build.mjs):

```bash
pnpm install
pnpm typecheck     # Typecheck all packages and tests
pnpm lint          # ESLint across the monorepo
pnpm format:check  # Prettier formatting check
pnpm build         # Unit tests (>=90% coverage gate) -> Integration tests -> Compile
pnpm test:e2e      # Isolated E2E tests against compiled CLI binary and VS Code bundle
```

## Documentation

- [AGENTS.md](AGENTS.md) (`CLAUDE.md` symlink) — Working principles, commands, and hard constraints.
- [GLOSSARY.md](GLOSSARY.md) — Canonical domain vocabulary and terms to avoid.
- [CODING_STANDARDS.md](CODING_STANDARDS.md) — Implementation conventions and pre-PR checklist.
- [TESTING_STANDARDS.md](TESTING_STANDARDS.md) — Test levels, coverage gates, and regression-test rules.
- [docs/adr/](docs/adr/) — Accepted Architecture Decision Records (`ADR-0001` through [`ADR-0010`](docs/adr/0010-workspace-doc-references-and-editorial-learn-ux.md)).
- [docs/specs/](docs/specs/) — Feature specifications ([SkillBase v1](docs/specs/skillbase-v1.md), [Invocation Filter](docs/specs/invocation-filter.md), [Skill Deletion](docs/specs/skill-deletion.md), [Skill Explanations](docs/specs/skill-explanations.md), [Skill Graphs](docs/specs/skill-graph.md), [VS Code Enhanced Native Workbench](docs/specs/vscode-enhanced-native-workbench.md), [Unified `skillbase-setup` & Learn View](docs/specs/unified-setup-and-learn-view.md), [Workspace Doc References & Editorial Learn UX](docs/specs/workspace-doc-references-and-editorial-learn-ux.md)).
- [docs/ux-mocks/index.html](docs/ux-mocks/index.html) — Standalone 1:1 VS Code extension baseline mock powered directly by the real webview renderers and workspace data (regenerate with `node scripts/generate-ux-baseline.mjs`).
- [docs/agents/issue-tracker.md](docs/agents/issue-tracker.md) — Issue tracker, labels, branch, and PR conventions.

## License

[MIT](packages/vscode/LICENSE)
