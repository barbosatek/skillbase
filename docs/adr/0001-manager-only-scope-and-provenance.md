# ADR-0001: Manager-Only Lifecycle with Auto-Detected Provenance

- **Status:** Accepted
- **Date:** 2026-12-27

## Context

Developers install AI agent skills using existing tools such as `npx skills` (`skills.sh`) or manual Git clones. Those tools place skills into flat directories without author namespaces, making it difficult to tell which author or source provided each skill or to toggle groups of skills on and off.

## Decision

We will build SkillBase strictly as a **manager-only** tool. SkillBase discovers, namespaces, groups, toggles, and (as amended by [ADR-0006](0006-confirmed-skill-deletion-and-cleanup.md)) supports explicit confirmed local deletion of already-installed skills without installing or updating remote packages.

We will resolve each skill's **Namespace** through a layered provenance strategy:
1. Auto-detect from harness lockfiles (for example, `skills-lock.json` and `.skill-lock.json`).
2. Fall back to `SKILL.md` YAML frontmatter metadata when lockfile entries are absent.
3. Allow manual namespace assignment or overrides persisted in the scope's `skillbase.json` **Manifest**.

## Consequences

### Positive
- Avoids duplicating package-resolution, registry, and security-audit logic already maintained by installers such as `npx skills`.
- Works immediately on any existing skill directory regardless of how the user installed the skills.
- Gives users deterministic control over namespaces even for locally authored or unindexed skills.

### Negative / Trade-offs
- Provenance quality for unmanaged skills depends on lockfile presence or `SKILL.md` metadata; skills without either start unassigned until the user sets a namespace.
- External tools can install or update skills out of band, requiring SkillBase to detect external changes and handle active/disabled conflicts safely.

## Alternatives Considered

- **Full lifecycle installer + manager:** Rejected because rebuilding remote fetching, version resolution, and registry integration adds heavy scope without solving the core organization and toggling problem.
- **Wrapper around `npx skills`:** Rejected because coupling to a single installer's CLI surface makes SkillBase fragile and less useful for manually cloned or custom skills.
- **Manual organization only:** Rejected because auto-detecting from `skills-lock.json` and `SKILL.md` eliminates repetitive tagging for the majority of installed skills.
