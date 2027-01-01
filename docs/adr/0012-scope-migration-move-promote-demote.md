# ADR-0012: Scope Migration (Move, Promote, and Demote)

- **Status:** Accepted
- **Date:** 2027-01-01

## Context

External skill installers (`npx skills`) install and remove skills per scope, but they provide no way to relocate already-installed skills between **Scopes**. Moving a skill manually across **Global**, **Workspace**, **Nested**, and **Custom** scopes risks losing its **Disabled Directory** state, **Namespace** provenance, **Skill Set** membership, **Explanation Store** entries, and **Skill Graph Store** entries.

SkillBase manages already-installed skills locally with zero network calls (ADR-0001). Adding scope migration must preserve SkillBase's hard constraints: never silently overwrite collisions, never mutate external harness directories, and keep relative symlinks valid across directory depths (ADR-0011).

## Decision

We will implement a single core **Move** engine in `packages/core` and expose **Promote** and **Demote** as directional shortcuts across the CLI, Ink TUI, and VS Code extension:

1. **Move-only core primitive:** **Move** relocates a skill from a source **Scope** to a target **Scope** and removes the source entry. We defer Copy mode to avoid creating unintended **Shadowed Skills** in v1.
2. **Scope targeting and precedence ladder:**
   - `move` targets any discovered **Scope** (`global`, `workspace`, `nested:*`, `custom:*`).
   - `promote` and `demote` step strictly along the precedence ladder (`nested` ↔ `workspace` ↔ `global`). Demoting into multiple nested scopes requires `--to` in the CLI or a scope picker in TUI/VS Code.
   - Missing target `.agents/` directories are created on demand, and `--dry-run` / confirmation prompts display the exact destination path before writing.
3. **Batch targets:** Scope migration supports single skills, `namespace/*`, and `--set <name>`, with `--invocation <filter>` and `--dry-run` matching `enable`, `disable`, and `delete`.
4. **Physical state and conflict safety:**
   - Active skills move to `<target-skills-dir>/<skill-name>`; disabled skills move to `<target-disabled-dir>/<namespace>/<skill-name>`.
   - Conflicted skills in the source scope are blocked until resolved (`resolve` first) so conflicts never split across scopes.
   - Destination collisions (active or disabled copy with the same name in the target scope) are blocked/skipped by default. Overwriting requires an explicit `--replace` flag (CLI) or confirmation dialog (VS Code).
5. **Symlinks and manager-only boundary:**
   - Relative symlink skill entries have their targets rewritten for the new directory depth on move (matching ADR-0011).
   - Demoting an active skill out of `global` emits a non-blocking warning that external harness symlinks (for example, `~/.gemini/antigravity/skills/` or `~/.claude/skills/`) may need refreshing, without mutating external harness directories.
6. **Atomic provenance and sidecar migration:**
   - Move matching lockfile entries (`skills-lock.json` / `.skill-lock.json`) into the target lockfile when present, and migrate `skillbase.json` `namespaces` and `activeProvenance` entries.
   - Move per-skill **Skill Explanation** entries (`qualifiedId`-keyed) to the target **Explanation Store**. Copy the **Namespace Guide** and **Skill Graph** if the source scope still retains other skills in that namespace, or move them if the moved skill(s) were the last remaining members.
   - Prune moved skills from source **Skill Sets**; when moving via `--set <name>`, recreate the set in the target scope with the moved members.
7. **All UI surfaces in v1:** Ship CLI (`skillbase move`, `promote`, `demote`), Ink TUI (`m` key with scope picker), and VS Code (context menu **Promote to Global**, **Demote to Workspace**, **Move to Scope…**, plus drag-and-drop between scope groups when grouped by **Scope**).

## Consequences

### Positive

- Users can promote repo-tested skills to global scope or demote global skills into a Git-tracked repository in one reversible, deterministic action.
- Provenance, explanations, graphs, and disabled state stay intact with zero manual JSON editing.
- External harness isolation (ADR-0001) and zero-silent-overwrite guarantees stay strictly enforced.

### Negative / Trade-offs

- Demoting an active `global` skill can leave dangling symlinks in external harnesses until the user re-syncs or removes them.
- Moving a skill into a Git-tracked repository creates uncommitted changes in `.agents/` and `skills-lock.json` that the user must review and commit.
- Supporting all three UI surfaces (CLI, TUI, VS Code) plus cross-device (`EXDEV`) move fallback increases initial test surface.

## Alternatives Considered

- **Move + Copy in v1:** Rejected to avoid introducing intentional **Shadowed Skills** and divergent copies before Move semantics are proven.
- **Manifest-only provenance (never write target lockfiles):** Rejected because moving an installer-tracked skill (for example, `mattpocock/skills`) to another scope should keep lockfile provenance consistent with `skills-lock.json` / `.skill-lock.json`.
- **Auto-clean external harness symlinks on global demote:** Rejected because mutating `~/.claude/`, `~/.cursor/`, or `~/.gemini/` directly violates ADR-0001's manager-only boundary.
