# ADR-0002: In-Place Disable via Sibling Directory

- **Status:** Amended by [ADR-0011](0011-namespaced-disabled-directory-and-switchable-conflicts.md)
- **Date:** 2026-12-27

## Context

SkillBase must disable and re-enable skills without deleting user files, breaking external installers, or causing agent harnesses to accidentally load disabled skills. Tools like `npx skills` also create relative symlinks to skill directories, which break if moved to a different directory depth.

## Decision

We will toggle skills in place by moving them between `<skills-dir>/<name>` and a sibling **Disabled Directory** at `<skills-dir>-disabled/<name>` (for example, `.agents/skills/` ↔ `.agents/skills-disabled/`).

We will store the scope's **Manifest** alongside the skills directory (for example, `.agents/skillbase.json`) with deterministic sorted keys. We will never silently overwrite a skill when the same name exists in both the active directory and the disabled directory; instead, SkillBase will flag a **Conflict** and require explicit resolution.

## Consequences

### Positive

- Placing the disabled directory as a sibling prevents harnesses that recursively scan `<skills-dir>/**` from loading disabled `SKILL.md` files.
- Keeping the active and disabled directories at the exact same directory depth preserves relative symlinks without rewriting link targets.
- Never mutating or deleting skill files keeps external installers and Git diffs predictable.
- Deterministic `skillbase.json` lets teams commit metadata while optionally ignoring `skills-disabled/` via `.gitignore` or `.git/info/exclude`.

### Negative / Trade-offs

- Moving an active skill that another harness symlinks to can leave a dangling symlink in that other harness until an adapter for that harness manages it.
- Reinstalling a disabled skill through an external tool creates a **Conflict** (present in both active and disabled folders) that the user must resolve.

## Alternatives Considered

- **Canonical store (`~/.skillbase/`) + symlinks into harness folders:** Rejected because SkillBase is manager-only and should not take ownership of skill installation paths or introduce Windows symlink friction.
- **Nested `.disabled/` folder inside `<skills-dir>` (`.agents/skills/.disabled/`):** Rejected because recursive skill scanners can still discover `SKILL.md` files inside hidden subdirectories, and the extra directory depth breaks relative symlinks.
- **Central disabled directory per machine (`~/.skillbase/disabled/`):** Rejected because moving files across filesystems or out of a workspace breaks relative symlinks and makes workspace state opaque.
