# Spec: Scope Migration (Move, Promote, and Demote)

- **Status:** Approved
- **Related ADRs:** ADR-0001, ADR-0003, ADR-0004, ADR-0005, ADR-0006, ADR-0011, ADR-0012

## Problem Statement

Developers install skills across **Global**, **Workspace**, **Nested**, and **Custom** scopes using external installers such as `npx skills`, `git`, or manual copies. None of those tools support relocating an already-installed skill from one **Scope** to another.

When a developer tests a skill inside one repository and wants it available everywhere, or realizes a global skill belongs inside a specific Git-tracked repository, they must delete the skill from the source scope, reinstall it in the target scope, and manually migrate its **Disabled Directory** state, **Namespace** provenance, **Skill Set** memberships, **Explanation Store** entries, and **Skill Graph Store** entries. Doing this by hand is error-prone and frequently leaves skills `unassigned`, breaks relative symlinks, or drops generated explanations and graphs.

## Solution

SkillBase adds a single core **Move** engine across `packages/core`, `packages/cli` (subcommands and Ink TUI), and `packages/vscode`, with **Promote** (`nested` → `workspace` → `global`) and **Demote** (`global` → `workspace` → `nested`) as directional shortcuts. Moving a skill, **Namespace**, or **Skill Set** relocates its disk entry while preserving physical state (`active` or `disabled`), rewrites relative symlinks across directory depths, migrates lockfile and **Manifest** provenance plus sidecar explanations and graphs atomically, blocks unresolved **Conflicts** and accidental destination overwrites, and warns without mutating external harness directories when demoting out of **Global** scope.

## User Stories

1. As a developer, I want to promote a single active skill from a **Nested** repository to **Workspace** or **Global** scope, so that I can use a repo-tested skill across all my projects.
2. As a developer, I want to promote a single active skill from **Workspace** scope to **Global** scope in one command or click, so that I do not have to uninstall and reinstall it manually.
3. As a developer, I want to demote a single active skill from **Global** scope to **Workspace** or a specific **Nested** repository, so that I can pin and commit it in Git for my team.
4. As a developer, I want to demote a skill from **Workspace** scope into a chosen **Nested** repository, so that a monorepo package owns its own specialized skill.
5. As a developer, I want to move a skill directly between any two discovered **Scopes** (including **Custom** scopes), so that I am not limited to the default precedence ladder.
6. As a developer, I want to move an entire **Namespace** (`namespace/*`) from one **Scope** to another in one batch operation, so that I can relocate a whole author collection cleanly.
7. As a developer, I want to move an entire **Skill Set** (`--set <name>`) from one **Scope** to another, so that my curated workflow group moves together and is recreated in the target scope.
8. As a developer, I want to filter batch moves by **Invocation Filter** (`--invocation user-only`, `user-invocable`, `model-invocable`), so that I can promote only manual slash commands or only agent-invocable skills.
9. As a developer, I want to preview any move with `--dry-run`, so that I can verify exact source paths, destination paths, collisions, and warnings before modifying disk.
10. As a developer, I want a disabled skill to remain disabled in the target **Scope** under its namespaced **Disabled Directory** path, so that moving a skill never activates it unexpectedly.
11. As a developer, I want an active skill to remain active in the target **Scope**'s active skills directory, so that it stays immediately usable after relocation.
12. As a developer, I want SkillBase to block moving a skill that is currently in **Conflict** in the source **Scope**, so that unresolved conflicts never split across two scopes.
13. As a developer, I want SkillBase to block or skip a destination collision by default when the target **Scope** already has a skill with the same name (active or disabled), so that existing skills are never silently overwritten.
14. As a developer, I want an explicit `--replace` flag in the CLI and a confirmation dialog in VS Code when I intentionally want to overwrite a destination collision, so that destructive replacement is always deliberate.
15. As a developer, I want SkillBase to create a missing target `.agents/` container on demand and display the exact path in `--dry-run` or confirmation, so that promoting into an empty parent workspace works without manual directory setup.
16. As a developer, I want relative symlink skill entries to have their symlink targets rewritten for the new directory depth when moved, so that symlinked skills do not break after relocation.
17. As a developer, I want a non-blocking warning when demoting an active **Global** skill informing me that external harness symlinks may need refreshing, so that I know about potential dangling links without SkillBase mutating external harness folders.
18. As a developer, I want lockfile provenance (`skills-lock.json` / `.skill-lock.json`) and **Manifest** provenance (`namespaces` and `activeProvenance`) to migrate with each moved skill, so that moved skills never fall back to `unassigned`.
19. As a developer, I want per-skill **Skill Explanation** entries (`qualifiedId`-keyed) to move into the target **Explanation Store**, so that I do not have to re-run `/skillbase-setup` after relocating skills.
20. As a developer, I want the **Namespace Guide** and **Skill Graph** to be copied to the target scope if the source scope retains other members of that **Namespace**, and moved if the relocated skills were the last remaining members, so that both scopes keep accurate documentation.
21. As a developer, I want moved skills to be pruned from source **Skill Sets**, so that source manifests never hold dangling set references.
22. As a developer, I want CLI `move`, `promote`, and `demote` subcommands to support `--json` output and clear exit codes, so that scope migrations can be scripted and automated reliably.
23. As a developer, I want `demote` to require `--to <scope>` in the CLI (or show a scope picker in TUI and VS Code) whenever multiple **Nested** scopes exist, so that SkillBase never guesses the target repository.
24. As a developer using the Ink TUI, I want to press `m` on a selected skill, **Namespace**, or **Skill Set** row to open a scope picker and confirm the move, so that I can reorganize scopes from the terminal.
25. As a developer using VS Code, I want right-click context menu actions (**Promote to Global**, **Demote to Workspace**, and **Move to Scope…**) on skill, **Namespace**, and **Skill Set** nodes, so that I can relocate skills with one click.
26. As a developer using VS Code grouped by **Scope**, I want to drag and drop skills between scope group headers, so that promoting and demoting feels native inside the sidebar.
27. As a developer using VS Code, I want the Skills tree, Skill Sets tree, Status Bar, and any open Skill Inspector or Namespace Guide panels to refresh automatically after a move, so that UI state stays consistent with disk.
28. As a developer moving skills across mounted filesystems, I want SkillBase to fall back cleanly from rename to copy-and-remove on cross-device moves (`EXDEV`), so that moves between volumes do not fail.

## Implementation Decisions

- **Core Move Engine (`SkillMover` + `SkillBaseService`):** Add a dedicated mover module in `packages/core` orchestrated by `SkillBaseService`, exposing single-skill, namespace, and skill-set move operations plus directional `promote` and `demote` helpers that resolve the target scope along `nested` ↔ `workspace` ↔ `global`.
- **Clean v2-Only Contract (No Backwards-Compatibility Shims):** Because the extension has not been published yet, target only the current v2 **Manifest** (`schemaVersion: 2`), v2 **Explanation Store** (`schemaVersion: 2`, `qualifiedId`-keyed), v1 **Skill Graph Store**, and namespaced **Disabled Directory** layout (`<skills-dir>-disabled/<namespace>/<skill-name>`). Do not add v1 migration fallbacks or legacy compatibility branches.
- **Collision & Conflict Rules:**
  - Source **Conflict** check runs before any disk mutation and returns a typed domain error directing the user to resolve the conflict first.
  - Destination collision check inspects both active and disabled directories in the target scope. By default, collisions are recorded as skipped/blocked outcomes without modifying disk. With `replace: true`, the existing destination copy (and its manifest/lockfile/explanation references) is removed before moving the incoming skill.
- **Cross-Device & Symlink Handling:** Reuse the relative symlink target rewriting logic established in ADR-0011 when relocating symlinked skill entries. Implement a safe move helper that attempts atomic rename first and falls back to recursive copy plus source removal on `EXDEV`, preserving symlink entries without dereferencing targets.
- **On-Demand Container Creation & Empty-Parent Cleanup:** Create missing target `.agents/skills` or `.agents/skills-disabled/<namespace>` directories on demand during non-dry-run moves, and prune empty namespace folders left behind in the source **Disabled Directory**.
- **Provenance & Lockfile Migration:**
  - When the source scope lockfile (`skills-lock.json` or `.skill-lock.json`) contains an entry for a moved skill, remove it from the source lockfile and write it into the target scope's primary lockfile (creating the lockfile only if the source skill was lockfile-tracked).
  - Migrate matching `namespaces` and `activeProvenance` entries between source and target **Manifests** (`skillbase.json`).
  - Surface non-fatal warnings if a lockfile is malformed or unwritable, consistent with `SkillDeleter`.
- **Sidecar & Set Migration:**
  - Move matching `qualifiedId` entries from source to target **Explanation Store** (`skillbase-explanations.json`), preserving `contentHash` and `updatedAt`.
  - For each affected **Namespace**, check whether any member skills remain in the source scope after the move: if none remain, move the **Namespace Guide** and **Skill Graph** to the target scope; if members remain, copy them to the target scope while keeping the source copies intact.
  - Prune moved `qualifiedId` members from source **Skill Sets**. When invoked via `--set <name>` (or VS Code/TUI move on a set node), create or merge the set `<name>` in the target scope with the moved members.
- **Global Demote Warning:** When an active skill moves out of `global` scope, append a structured non-blocking warning stating that external harness symlinks (for example, Antigravity, Claude Code, or Cursor global links) are not modified by SkillBase and may need refreshing.
- **CLI Contract (`packages/cli`):**
  - Add `skillbase move <skill|namespace/*> --to <scope> [--from <scope>] [--set <name>] [--invocation <filter>] [--replace] [--dry-run] [--json]`.
  - Add `skillbase promote <skill|namespace/*> [--from <scope>] [--to <scope>] [--set <name>] [--invocation <filter>] [--replace] [--dry-run] [--json]`.
  - Add `skillbase demote <skill|namespace/*> [--from <scope>] [--to <scope>] [--set <name>] [--invocation <filter>] [--replace] [--dry-run] [--json]`.
  - Exit with code `0` when all matched skills move cleanly (or dry-run succeeds), and non-zero on domain errors, unresolved source conflicts, or blocked destination collisions.
- **Ink TUI Contract (`packages/cli`):** Bind `m` to open an inline scope-picker modal for the highlighted skill, **Namespace**, or **Skill Set** row, showing target path preview, collision count, and global-demote warning before confirming.
- **VS Code Extension Contract (`packages/vscode`):**
  - Register `skillbase.moveSkill` and `skillbase.moveGroup` (consolidated scope picker replacing separate Promote/Demote palette entries).
  - Expose context menu items (**Promote to Global**, **Demote to Workspace**, **Move to Scope…**) with `when` clauses scoped to eligible source scopes so invalid actions stay hidden.
  - Extend the Skills tree drag-and-drop controller to accept drops onto scope group headers when grouped by **Scope**, invoking the same move confirmation flow.

## Testing Decisions

A good test verifies observable external behavior (filesystem state, manifest/lockfile/sidecar JSON contents, CLI stdout/exit codes, rendered TUI frames, and VS Code tree/dialog/panel outputs) through public boundaries rather than asserting internal helper calls.

We will reuse SkillBase's 4 existing highest-level testing seams with zero new mock seams:

1. **Core Service Seam (Unit + Integration):** Test `SkillBaseService` move, promote, and demote flows using `InMemoryFileSystem` (unit) and `NodeFileSystem` on isolated temp directories (integration), mirroring prior art in `SkillDeletion` and `ToggleAndConflicts` tests. Cover active/disabled preservation, v2 namespaced disabled paths, relative symlink rewriting, `EXDEV` fallback, source conflict blocking, destination collision blocking vs. `--replace`, lockfile/manifest/explanation/graph/set migration, on-demand `.agents/` creation, and global-demote warnings.
2. **CLI Seam (Unit + E2E):** Test `runCli` with captured I/O (unit) and the compiled CLI binary in isolated temp workspaces (E2E), mirroring prior art in `DeleteCommand`, `InvocationCommand`, and `CliBinaryE2e` tests. Cover `move`, `promote`, `demote`, `--dry-run`, `--replace`, `--set`, `--invocation`, `--json`, ambiguous nested demote errors, and exit codes.
3. **Ink TUI Seam (Unit):** Test `<App />` via `ink-testing-library`, mirroring `InteractiveTui` tests. Cover pressing `m`, choosing a destination scope, confirming a move, and verifying live tree refresh.
4. **VS Code Extension Seam (Unit + Integration):** Test `SkillBaseExtension` against the fake VS Code host (unit) and real temp workspaces with `WorkspaceWatcher` (integration), mirroring `VsCodeExtension`, `EnhancedNativeWorkbench`, and `VsCodeExtensionIntegration` tests. Cover context menu commands, destination collision confirmation dialogs, scope-group drag-and-drop, and live sidebar/status-bar/panel refresh.

## Out of Scope

- **Copy mode** (duplicating a skill into two scopes simultaneously).
- **Mutating external harness directories** (`~/.claude/`, `~/.cursor/`, `~/.gemini/`, etc.) to create or remove harness symlinks.
- **Automatic Git staging or committing** after moving skills into or out of a repository.
- **Backwards compatibility with v1 manifests or v1 explanation stores.**
- **Installing or downloading skills from remote registries** (remains the job of external installers per ADR-0001).

## Further Notes

- Canonical terms **Move**, **Promote**, and **Demote** are recorded in `GLOSSARY.md`.
- Architectural trade-offs and constraints are recorded in `ADR-0012`.
- After moving skills into a Git-tracked repository, users can run `skillbase gitignore` if they want `<repo>/.agents/skills-disabled/` excluded from Git.
