# Feature Spec: Mental-Model Skill Graphs & Bundled Companion Skill

## Goal

Reveal how installed skills inside a **Namespace** connect as a cohesive author mental model—workflows, runtime invocations, detours, setup prerequisites, alternatives, and playable end-to-end journeys—without adding runtime LLM SDKs, API keys, or external CDN dependencies to SkillBase.

## Architecture

Defined in [ADR-0008](../adr/0008-skill-graph-companion-skill-and-store.md).

### 1. Bundled Companion Skill (`skillbase-graph`)

- Stored in `packages/core/src/explanations/CompanionSkill.ts` (`GRAPH_COMPANION_SKILL_NAME = 'skillbase-graph'`, `GRAPH_COMPANION_SKILL_VERSION = '1.0.0'`), listed alongside `skillbase-explain` in `BUNDLED_COMPANION_SKILLS`.
- Frontmatter sets `disable-model-invocation: true` and `skillbase-companion-version: 1.0.0`.
- Installed and updated globally at `~/.agents/skills/skillbase-graph/SKILL.md` automatically on VS Code activation when `skillbase.autoInstallCompanionSkill` is `true` (default), or via `skillbase setup-skill` / `skillbase.setupCompanionSkill`. Disabled copies (`~/.agents/skills-disabled/skillbase-graph/SKILL.md`) update in place without creating an active conflict.
- Supports three invocation patterns:
  - `/skillbase-graph` — builds or refreshes all `missing` and `stale` namespaces in the active scope.
  - `/skillbase-graph <author/namespace>` — builds or refreshes one namespace.
  - `/skillbase-graph --force` — rebuilds even `fresh` namespaces.
- Instructs the harness LLM to inspect `SKILL.md` files strictly as data, extract only evidence-backed edges, write ASD-STE100 prose, and validate via `skillbase graph --validate`.

### 2. Skill Graph Store (`<container>/skillbase-graphs.json`)

- Per-scope sidecar file resolved by `HarnessAdapter.graphsFileName` (`.agents/skillbase-graphs.json` for workspace, `~/.agents/skillbase-graphs.json` for global).
- Schema version `1` with deterministic sorted namespace keys:
  - `mentalModel`: `headline`, `summary`, `routerSkill`, `setupSkill`, `principles`.
  - `layers`: semantic groups mapped to 5 layout bands (`left`, `spine`, `top`, `bottom`, `satellite`), with optional `defaultCollapsed: true` for large leaf layers.
  - `nodes`: every skill in the namespace with `id`, `layer`, `order`, and short `role`.
  - `edges`: typed connections (`flows-into`, `invokes`, `detour`, `requires`, `alternative-to`) with `label` and `evidence`.
  - `journeys`: playable multi-step walkthroughs (`id`, `title`, `steps: [{ node, invokes, note }]`).
  - `sourceHash`: SHA-256 over sorted `(skill.name, skill.contentHash)` pairs in the namespace; resolves graph status to `fresh`, `stale`, or `missing`.
- Referential-integrity validation (`skillbase graph --validate`) rejects invalid bands, invalid edge kinds, unknown layer references, dangling edges, and unknown journey nodes, and auto-formats valid files.
- `SkillDeleter` automatically prunes deleted skills from nodes, edges, journeys, `routerSkill`, and `setupSkill`.

### 3. Surface UX

- **CLI:**
  - `skillbase graph --status [--scope <scope>] [--json]` — reports `fresh`, `stale`, and `missing` namespaces with `sourceHash` and `graphsPath`.
  - `skillbase graph --validate [--scope <scope>] [--json]` — validates schema and referential integrity and formats deterministically.
  - `skillbase graph <namespace> [--mermaid] [--json]` — prints the mental model, journeys, and connections as Markdown, Mermaid flowchart, or JSON.
- **VS Code Extension:**
  - Opens as the **Skill Graph** tab inside the **Namespace Guide** `WebviewPanel` (default active when a graph exists; falls back to **Guide & Table** with a copyable `/skillbase-graph <namespace>` command when missing).
  - Pure zero-CDN SVG renderer themed with VS Code CSS variables and strict CSP nonces.
  - **Focus Reflow Mode (default):** Selecting any skill fades unrelated skills to zero opacity, glides connected skills into a zero-overlap constellation (`Before This`, `Detours & Alternatives`, `Center`, `Next Steps`, `Calls Under the Hood`), auto-fits the viewport beside the right Pivot Inspector drawer, and pivots directly into **Skill Inspector** (`openSkillInspector`).
  - Supports `Keep Map` toggle, `1-Hop` / `Full Chain` depth toggle, edge relation chips, search, collapsible bottom layers, playable animated **Walkthroughs**, and `Copy Mermaid`.
  - `WorkspaceWatcher` watches `**/.agents/skillbase-graphs.json` for instant live updates.
