# ADR-0008: Bundled Skill Graph Companion Skill and Sidecar Graph Store

- **Status:** Accepted
- **Date:** 2026-12-28

## Context

Installed skills within a **Namespace** rarely operate in isolation. Authors compose workflows where skills feed into each other (`flows-into`), invoke shared primitives at runtime (`invokes`), branch into diagnostics (`detour`), require setup preconditions (`requires`), or offer alternatives (`alternative-to`). Flat lists and static workflow bullets do not convey an author's mental model. Following ADR-0007, SkillBase must stay 100% deterministic with zero runtime LLM dependencies and zero external CDN scripts in VS Code webviews.

## Decision

We will ship a second bundled **Companion Skill** (`skillbase-graph`), a per-scope sidecar **Skill Graph Store** (`skillbase-graphs.json`), CLI inspection/validation commands, and a reusable interactive SVG renderer inside VS Code's **Namespace Guide**:

1. **Bundled Companion Skill (`skillbase-graph`):** Shipped in `packages/core` alongside `skillbase-explain` with `disable-model-invocation: true` and `skillbase-companion-version`. Automatically installed or updated globally at `~/.agents/skills/skillbase-graph/SKILL.md` on VS Code activation (`skillbase.autoInstallCompanionSkill`, default `true`, updating in place if disabled so it never creates a conflict) and via `skillbase setup-skill`.
2. **User-Driven Graph Extraction:** Users invoke `/skillbase-graph` (optionally with a namespace or `--force`) in their active harness. The skill instructs the LLM to run `skillbase graph --status --json`, read skill files strictly as data, extract only evidence-backed edges and playable journeys, write `skillbase-graphs.json`, and run `skillbase graph --validate`.
3. **Sidecar Skill Graph Store (`skillbase-graphs.json`):** Stored beside `skillbase.json` and `skillbase-explanations.json` with deterministic sorted keys, SHA-256 `sourceHash` staleness over all member skills in a namespace, resilient parsing, full referential-integrity validation, and automatic pruning when skills are deleted (ADR-0006).
4. **Zero-CDN Interactive Focus Reflow Renderer in VS Code:** The **Namespace Guide** `WebviewPanel` renders a reusable pure-SVG graph driven by `skillbase-graphs.json` and enriched with live skill status and explanations. Selecting a skill fades unrelated skills to zero opacity, glides connected skills into a zero-overlap Focus Constellation (`Focus Reflow`), auto-fits the viewport, and pivots directly into the **Skill Inspector** via `postMessage`.

## Consequences

### Positive
- One reusable graph renderer visualizes any author's mental model without per-author code.
- Zero external CDN dependencies keeps the `.vsix` bundle lightweight and CSP-compliant.
- Separate `skillbase-graphs.json` keeps `skillbase.json` and `skillbase-explanations.json` focused and diff-friendly.
- SHA-256 `sourceHash` detects when skills in a namespace are added, edited, or deleted.

### Negative / Trade-offs
- Users must run `/skillbase-graph` after installing or updating skills to populate or refresh graphs.
- Graph accuracy depends on the harness LLM following evidence-backed extraction rules and passing `skillbase graph --validate`.
