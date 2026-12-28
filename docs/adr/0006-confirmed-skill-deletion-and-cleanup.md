# ADR-0006: Confirmed Local Skill Deletion, Hybrid Trash, and Lockfile Cleanup

- **Status:** Accepted
- **Date:** 2026-12-27

## Context

SkillBase originally operated strictly without deleting skill files (ADR-0001), offering only reversible **Disable** moves to `<skills-dir>-disabled/`. In practice, developers who review large skill packs across namespaces, skill sets, and scopes want to remove unwanted single skills or groups directly from SkillBase without manually hunting folders, editing `skillbase.json`, and pruning `skills-lock.json`.

## Decision

We will extend SkillBase to support explicit, confirmed **Delete** operations for single skills, **Namespace** groups, **Skill Set** groups, and **Scope** groups while remaining installer-free (no remote install or update).

We will enforce the following deletion contract:
1. **Hybrid removal mechanism:** VS Code moves deleted entries to the OS Trash (`useTrash: true`) via an injected deletion hook on the core boundary; the CLI and core default perform confirmed permanent removal (`rm`).
2. **Symlink safety:** Deleting a symlinked skill removes only the symlink entry itself and never dereferences or deletes the external target directory.
3. **Conflict deletion:** Deleting a skill in **Conflict** removes both active and disabled copies after displaying both paths in the confirmation prompt.
4. **Metadata and lockfile cleanup:** Deleting a skill removes its entries from the scope's `skillbase.json` (`namespaces` and `sets`) and prunes its matching key from `skills-lock.json` / `.skill-lock.json` when present, preserving all other entries.
5. **Distinct Skill Set group actions:** Deleting a **Skill Set** offers two explicit operations: **Delete Skill Set** (manifest definition only, keeps skill files on disk) and **Delete Skills in Set** (deletes matching skill files from disk).
6. **Explicit filter disambiguation & guardrails:** When an **Invocation Filter** is active during interactive group deletion (VS Code or TUI), SkillBase explicitly asks the user whether to delete only the N visible filtered skills or all M skills in the group. Deleting an entire **Scope** group (especially **Global**) requires an explicit strong confirmation naming the scope and exact skill count. CLI `skillbase delete` (`rm`) requires `--yes` (`-y`) in non-TTY scripts, prompts `y/N` in an interactive TTY, and supports `--dry-run`.

## Consequences

### Positive
- Developers can cleanly prune unwanted skills or entire author packs from CLI, TUI, or VS Code in one workflow.
- OS Trash in VS Code gives graphical users a safety net without adding brittle OS-specific trash dependencies to the cross-platform Node CLI.
- Cleaning up `skillbase.json` and `skills-lock.json` together prevents orphaned metadata and stale lockfile entries.
- Asking explicitly when an Invocation Filter is active eliminates accidental over-deletion or surprise under-deletion.

### Negative / Trade-offs
- SkillBase now modifies external `skills-lock.json` / `.skill-lock.json` files on deletion; malformed or read-only lockfiles must be handled non-destructively (reporting a warning without failing or corrupting the lockfile).
- CLI permanent deletion is irreversible once confirmed, making `--dry-run`, `--yes` enforcement in non-TTY, and explicit target previews critical.

## Alternatives Considered

- **Permanent deletion everywhere:** Rejected because VS Code already provides native cross-platform OS Trash (`vscode.workspace.fs.delete({ useTrash: true })`) at zero dependency cost.
- **OS Trash in CLI as well:** Rejected to avoid native/OS-specific trash binaries and inconsistent behavior across macOS, Windows, and headless Linux/SSH sessions.
- **Leave external `skills-lock.json` untouched:** Rejected because orphaned lockfile entries cause external installers (`skills install` / `skills update`) and provenance displays to drift from disk state.
- **Silently apply active Invocation Filter on interactive group delete:** Rejected because destructive actions warrant explicit user disambiguation between filtered subset vs full group.
