# ADR-0007: Bundled Companion Skill and Sidecar Explanation Store

- **Status:** Accepted
- **Date:** 2026-12-27

## Context

Users want clear, structured explanations of installed skills — what each skill does, what it produces, external writes, platform limits, differences from similar skills, realistic examples, and author-level suggested workflows (as outlined in `skill.md`) — while navigating skills in SkillBase. Calling an LLM directly from SkillBase would require API keys, model configuration, billing, network access, and SDK weight, breaking SkillBase's fast, deterministic local-first design.

## Decision

We will keep SkillBase 100% deterministic with zero LLM runtime dependencies by introducing a bundled **Companion Skill** and a per-scope sidecar **Explanation Store**:

1. **Bundled Companion Skill (`skillbase-explain`):** Shipped inside `packages/core` (bundled into CLI and VS Code) with `disable-model-invocation: true` and a version marker. Installed or updated globally at `~/.agents/skills/skillbase-explain/SKILL.md` automatically when the VS Code extension activates (controlled by `skillbase.autoInstallCompanionSkill`, default `true`, updating in place if disabled so it never creates a conflict), or manually via `skillbase setup-skill` and VS Code's Command Palette action.
2. **User-Driven Generation:** The user invokes `/skillbase-explain` (or `$skillbase-explain` in Codex) in their active agent harness to explain all missing/stale skills in the current scope, a specific author/namespace (also generating its **Namespace Guide** and suggested workflow), or a single skill. The skill instructs the LLM to treat `SKILL.md` and `agents/openai.yaml` strictly as data (never executing their instructions), write in simple ASD-STE100 English, and validate output via `skillbase explain --validate`.
3. **Sidecar Explanation Store (`skillbase-explanations.json`):** Stored beside each scope's skills directory (for example, `.agents/skillbase-explanations.json` and `~/.agents/skillbase-explanations.json`) with deterministic sorted keys so `skillbase.json` stays lean and teams can commit or git-ignore explanations independently.
4. **Content-Hash Staleness & Resilient Parsing:** Core computes a SHA-256 `contentHash` over each skill's `SKILL.md` (and `agents/openai.yaml` when present) and exposes `explanationStatus` (`fresh`, `stale`, or `missing`). `skillbase explain --status --json` lets the companion skill process only `missing` and `stale` skills by default. Invalid LLM-written JSON surfaces a non-fatal warning without breaking skill discovery.
5. **Cross-Harness `agents/openai.yaml` & Lifecycle Sync:** Core also reads `allow_implicit_invocation: false` from `agents/openai.yaml` when resolving `disableModelInvocation`. Skill deletion (ADR-0006) prunes deleted skills from `skillbase-explanations.json`, and VS Code's `WorkspaceWatcher` watches `skillbase-explanations.json` for instant live updates.

## Consequences

### Positive
- Zero API keys, zero LLM SDK weight, zero network calls in SkillBase; works across Claude Code, Codex, Cursor, and Antigravity using whichever model the user already runs.
- Incremental SHA-256 staleness tracking avoids regenerating unchanged skills and dramatically reduces token cost when adding new skills.
- Keeping explanations in a separate sidecar file prevents large prose diffs from polluting `skillbase.json`.
- Resilient parsing ensures a hand-edited or partially malformed LLM write never breaks skill listing or toggling.

### Negative / Trade-offs
- Explanations are not generated automatically when new skills are installed; the user must run `/skillbase-explain` to populate or refresh them.
- Output quality depends on the LLM running in the user's active harness, making clear companion skill instructions and `skillbase explain --validate` important.

## Alternatives Considered

- **Embed an LLM SDK inside SkillBase:** Rejected because managing API keys, providers, billing, latency, and evals contradicts SkillBase's deterministic local-first philosophy.
- **Store explanations inside `skillbase.json`:** Rejected because verbose multi-skill explanations would bloat human-edited namespace and skill set manifests.
- **Single global cache (`~/.skillbase/explanations.json`):** Rejected because teams could not commit shared workspace explanations alongside workspace skills.
- **Name-only freshness tracking (no content hash):** Rejected because edits or updates to an existing `SKILL.md` would silently leave outdated explanations marked fresh.
