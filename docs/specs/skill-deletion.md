# Spec: Confirmed Local Skill and Group Deletion

- **Status:** Implemented
- **Related ADRs:** ADR-0001, ADR-0002, ADR-0004, ADR-0005, ADR-0006

## Problem Statement

Developers reviewing installed skills across namespaces, skill sets, and scopes need a safe way to delete unwanted single skills or entire groups without manually deleting folders, editing `skillbase.json`, and cleaning stale entries in `skills-lock.json` / `.skill-lock.json`.

## Solution

SkillBase adds explicit, confirmed **Delete** support across `packages/core`, `packages/cli` (`skillbase delete` / `rm` and Ink TUI `d` hotkey), and `packages/vscode` (`skillbase.deleteSkill`, `skillbase.deleteSet`, `skillbase.deleteGroup`). VS Code moves deleted directories to the OS Trash (`useTrash: true`), while the CLI performs confirmed permanent deletion with `--dry-run`, interactive `y/N` prompts in a TTY, and mandatory `--yes` in non-TTY scripts.

## Key Decisions

- **Symlink Safety:** Deleting a symlinked skill removes only the symlink entry (`unlink` / non-recursive `rm`) and never touches its external target directory.
- **Conflict Deletion:** Deleting a conflicted skill removes both the active and disabled copies after displaying both paths in confirmation.
- **Metadata & Lockfile Cleanup:** Deleting skills prunes matching entries from `skillbase.json` (`namespaces` and `sets`) and `skills-lock.json` / `.skill-lock.json`, surfacing non-fatal warnings if a lockfile is malformed or unwritable.
- **Skill Set Distinction:** Skill Set groups offer two explicit actions: **Delete Skill Set (Keep Files)** (manifest only) and **Delete All Skills in Group** (removes skill files on disk).
- **Explicit Filter Disambiguation & Scope Guardrail:** When an **Invocation Filter** is active on interactive group deletion (VS Code or TUI), SkillBase explicitly asks whether to delete only the N visible filtered skills or all M skills in the group. Deleting an entire **Scope** group (especially **Global**) shows an extra warning naming the scope and count.

## Verification

- **Unit tests:** `tests/unit/core/SkillDeletion.test.ts`, `tests/unit/cli/DeleteCommand.test.ts`, `tests/unit/cli/InteractiveTui.test.tsx`, `tests/unit/vscode/VsCodeExtension.test.ts`.
- **Integration tests:** `tests/integration/core/DeletionIntegration.test.ts`, `tests/integration/vscode/VsCodeExtensionIntegration.test.ts`.
- **E2E tests:** `tests/e2e/CliBinaryE2e.test.ts`, `tests/e2e/VsCodeBundleE2e.test.ts`.
