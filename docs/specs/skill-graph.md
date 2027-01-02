# Feature Spec: Mental-Model Skill Graphs & Learning Journeys

> **Superseded in part by [ADR-0010](../adr/0010-workspace-doc-references-and-editorial-learn-ux.md):** See [Workspace Doc References, Pre-Release Schema Cleanup, and Editorial Learn UX](workspace-doc-references-and-editorial-learn-ux.md) for strictly required **Learning Journey** fields (`category`, `userPrompt`, `tagline`, `steps[].prompt`), `/skillbase-setup` `v2.0.0`, and the updated **Learn** canvas and editorial Coach UX.

## Goal

Reveal how installed skills inside a **Namespace** connect as a cohesive author mental model—prompt-led **Learning Journeys**, workflows, runtime invocations, detours, setup prerequisites, and alternatives—without adding runtime LLM SDKs, API keys, or external CDN dependencies to SkillBase.

## Architecture

Defined in [ADR-0008](../adr/0008-skill-graph-companion-skill-and-store.md) and extended by [ADR-0009](../adr/0009-unified-setup-companion-skill-and-learn-view.md) and [Unified Setup & Learn View Spec](unified-setup-and-learn-view.md).

### 1. Consolidated Companion Skill (`skillbase-setup`)

- Stored in `packages/core/src/explanations/CompanionSkill.ts` (`SETUP_COMPANION_SKILL_NAME = 'skillbase-setup'`, `SETUP_COMPANION_SKILL_VERSION = '1.0.0'`).
- Consolidates the legacy `skillbase-explain` and `skillbase-graph` **Companion Skills** into one global `/skillbase-setup` command (`disable-model-invocation: true`, `skillbase-companion-version: 1.0.0`).
- Installed and updated globally at `~/.agents/skills/skillbase-setup/SKILL.md` on VS Code activation when `skillbase.autoInstallCompanionSkill` is `true` (default), or via `skillbase setup-skill` / `skillbase.setupCompanionSkill`. Disabled copies update in place without creating a **Conflict**, and unmodified legacy `skillbase-explain` / `skillbase-graph` folders with SkillBase's version header are cleaned up safely on upgrade.
- Supports targeted graph runs:
  - `/skillbase-setup` — refreshes all `missing` and `stale` explanations and graphs in scope.
  - `/skillbase-setup <namespace>` — updates explanations and the **Skill Graph** for one **Namespace**.
  - `/skillbase-setup graphs only` — runs Phase 2 (`skillbase-graphs.json`) only.
  - `/skillbase-setup --force` — rebuilds even `fresh` namespaces.
- Instructs the harness LLM to inspect `SKILL.md` files strictly as data, extract evidence-backed edges and **Learning Journeys**, write ASD-STE100 prose, and validate via `skillbase graph --validate`.

### 2. Skill Graph Store (`<container>/skillbase-graphs.json`)

- Per-scope sidecar file resolved by `HarnessAdapter.graphsFileName` (`.agents/skillbase-graphs.json` for workspace, `~/.agents/skillbase-graphs.json` for global).
- Schema version `1` (`v1.1.0` backwards-compatible extension) with deterministic sorted namespace keys:
  - `mentalModel`: `headline`, `summary`, `routerSkill`, `setupSkill`, `principles`.
  - `layers`: semantic groups mapped to 5 layout bands (`left`, `spine`, `top`, `bottom`, `satellite`), with optional `defaultCollapsed: true` for large leaf layers.
  - `nodes`: every skill in the namespace with `id`, `layer`, `order`, and short `role`.
  - `edges`: typed connections (`flows-into`, `invokes`, `detour`, `requires`, `alternative-to`) with `label` and `evidence`.
  - `journeys`: prompt-led **Learning Journeys** with `id`, `title`, optional `category`, `userPrompt`, `tagline`, and `steps: [{ node, invokes, note, prompt? }]`. Existing `v1.0` files without optional fields remain valid.
  - `sourceHash`: SHA-256 over sorted `(skill.name, skill.contentHash)` pairs in the namespace; resolves graph status to `fresh`, `stale`, or `missing`.
- Referential-integrity validation (`skillbase graph --validate`) rejects invalid bands, invalid edge kinds, unknown layer references, dangling edges, and unknown journey nodes, and formats valid files deterministically.
- `SkillDeleter` prunes deleted skills from nodes, edges, journeys, `routerSkill`, and `setupSkill` while preserving valid optional journey fields on remaining steps.

### 3. Surface UX

- **CLI (deterministic primitives preserved):**
  - `skillbase graph --status [--scope <scope>] [--json]` — reports `fresh`, `stale`, and `missing` namespaces with `sourceHash` and `graphsPath`.
  - `skillbase graph --validate [--scope <scope>] [--json]` — validates schema and referential integrity and formats deterministically.
  - `skillbase graph <namespace> [--mermaid] [--json]` — prints the mental model, **Learning Journeys**, and connections as Markdown, Mermaid flowchart, or JSON. Missing-store hints point users to `/skillbase-setup`.
- **VS Code Extension (Unified Learn Namespace Guide):**
  - Renders inside the tabless unified **Learn** **Namespace Guide** `WebviewPanel` without separate `Graph` or `Skills` tabs.
  - **Editorial Hub:** Combines the namespace hero (`active/total`, `Enable All` / `Disable All`), flush search, `All | You invoke | Internal` text tabs, 2-column Guided Workflows strip (when `journeys.length > 0`), setup command banner (when graph is missing), and grouped Swiss Skills Directory with clickable inline status dots (`Conflict` opens **Skill Inspector**).
  - **Guided Workflows:** Split Narrative Coach and progressive 2-tier S-curve SVG constellation with continuous `<animateMotion>` vertex flow pulses, clickable `.md` doc nodes, helper popovers, and interactive `Alternative Paths` detours.
  - **Single-Skill Focus Graph:** Clicking any skill row in the Hub (or `Skill graph →` inside a popover) opens the same Coach + Constellation engine centered on that skill, displaying upstream (`BEFORE THIS`), downstream (`NEXT STEP`), runtime helpers below, detours/alternatives above, workspace `.md` docs, continuous flow pulses, and clickable neighbor pivoting with Coach breadcrumbs.
  - Styled with VS Code `--vscode-*` theme tokens and strict CSP nonces. UI state persists via `vscode.setState()`, skill enable/disable toggles sync incrementally via `postMessage` without resetting camera zoom, search filters, or step progress, and `WorkspaceWatcher` triggers a full live refresh when `**/.agents/skillbase-graphs.json` changes on disk.
