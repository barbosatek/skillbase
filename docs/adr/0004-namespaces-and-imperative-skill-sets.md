# ADR-0004: Orthogonal Namespaces and Imperative Skill Sets

- **Status:** Accepted
- **Date:** 2026-12-27

## Context

Users need two distinct ways to organize skills: knowing who authored or published a skill (for example, `mattpocock` vs `poteto`), and grouping skills across authors by workflow or project need (for example, `react`, `writing`, `work`). When a skill belongs to multiple groups, toggling a group can behave either imperatively or declaratively.

## Decision

We will model **Namespace** and **Skill Set** as two orthogonal dimensions:
- Every skill has at most one **Namespace** representing its author or source.
- Every skill can belong to zero or more **Skill Sets** (many-to-many).

We will use **imperative** toggle semantics for both namespaces and skill sets:
- Disabling a namespace or skill set moves every currently active skill in it to the **Disabled Directory**.
- Enabling a namespace or skill set moves every currently disabled skill in it back to the active directory.

## Consequences

### Positive
- Separates provenance (`Namespace`) from workflow grouping (`Skill Set`) so users never have to choose between grouping by author or by task.
- Imperative toggles are predictable and stateless: the filesystem itself remains the single source of truth for whether a skill is enabled or disabled.
- Avoids hidden reference-counting bugs when a skill belongs to overlapping sets.

### Negative / Trade-offs
- Disabling `frontend` also disables a skill shared with `work`; the user must re-enable `work` or the individual skill if they still want it active.
- Skill sets do not maintain an independent "active set" state; a set's UI status is derived dynamically (all enabled, partially enabled, or all disabled).

## Alternatives Considered

- **Single flat group per skill:** Rejected because users cannot simultaneously track author provenance and organize cross-author workflow sets.
- **Declarative / reference-counted active sets:** Rejected because keeping a skill enabled while "at least one set is active" adds hidden state that drifts whenever external tools or individual toggles modify disk state.
