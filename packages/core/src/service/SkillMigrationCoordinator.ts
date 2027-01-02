import type {
  DiscoverOptions,
  DomainError,
  MoveBatchResult,
  MoveDirection,
  Result,
  Scope,
  Skill,
  SkillSetSummary,
} from '../domain/types.js';
import { err, matchesInvocationFilter, ok } from '../domain/types.js';
import type { MoveSkillItem, SkillMover } from '../move/SkillMover.js';
import type { MoveOptions, ScopeTargetOptions } from './SkillBaseService.js';

export interface MigrationCoordinatorDeps {
  readonly mover: SkillMover;
  readonly listScopes: (
    options?: Pick<DiscoverOptions, 'workspaceRoots' | 'scopeFilter' | 'includeNested' | 'signal'>,
  ) => Promise<Result<readonly Scope[], DomainError>>;
  readonly discoverSkills: (
    options?: DiscoverOptions,
  ) => Promise<Result<readonly Skill[], DomainError>>;
  readonly listSets: (
    options?: DiscoverOptions,
  ) => Promise<Result<readonly SkillSetSummary[], DomainError>>;
  readonly locateSkillAndScope: (
    skillIdentifier: string,
    options?: ScopeTargetOptions,
  ) => Promise<Result<{ readonly skill: Skill; readonly scope: Scope }, DomainError>>;
  readonly matchesScopeFilter: (scope: Scope, filter: string) => boolean;
}

const SCOPE_PRECEDENCE_ORDER = {
  nested: 0,
  workspace: 1,
  global: 2,
} as const;

export class SkillMigrationCoordinator {
  constructor(private readonly deps: MigrationCoordinatorDeps) {}

  resolveTargetScopeForMove(
    sourceScope: Scope,
    direction: MoveDirection,
    allScopes: readonly Scope[],
    explicitToScope: string | undefined,
  ): Result<Scope, DomainError> {
    if (explicitToScope !== undefined && explicitToScope.trim().length > 0) {
      const target = allScopes.find((s) => this.deps.matchesScopeFilter(s, explicitToScope));
      if (target === undefined) {
        return err({
          code: 'ScopeNotFound',
          message: `Target scope "${explicitToScope}" was not found.`,
          details: { toScope: explicitToScope },
        });
      }
      if (direction === 'promote' || direction === 'demote') {
        const invalidDirection =
          sourceScope.kind === 'custom' ||
          target.kind === 'custom' ||
          (direction === 'promote'
            ? SCOPE_PRECEDENCE_ORDER[target.kind] <= SCOPE_PRECEDENCE_ORDER[sourceScope.kind]
            : SCOPE_PRECEDENCE_ORDER[target.kind] >= SCOPE_PRECEDENCE_ORDER[sourceScope.kind]);
        if (invalidDirection) {
          return err({
            code: 'InvalidTargetScope',
            message: `Cannot ${direction} from ${sourceScope.label} to ${target.label}. Use "move" for arbitrary scope targets.`,
            details: { fromScope: sourceScope.label, toScope: target.label },
          });
        }
      }
      return ok(target);
    }

    if (direction === 'move') {
      return err({
        code: 'InvalidArgument',
        message: 'Target scope (--to <scope>) is required for move.',
      });
    }

    if (direction === 'promote') {
      if (sourceScope.kind === 'nested') {
        const workspaceScope = allScopes.find((s) => s.kind === 'workspace');
        if (workspaceScope !== undefined) {
          return ok(workspaceScope);
        }
        const globalScope = allScopes.find((s) => s.kind === 'global');
        if (globalScope !== undefined) {
          return ok(globalScope);
        }
      }
      if (sourceScope.kind === 'workspace') {
        const globalScope = allScopes.find((s) => s.kind === 'global');
        if (globalScope !== undefined) {
          return ok(globalScope);
        }
      }
      return err({
        code: 'InvalidTargetScope',
        message: `Cannot promote from ${sourceScope.label}: already at highest scope or custom scope.`,
        details: { fromScope: sourceScope.label },
      });
    }

    if (sourceScope.kind === 'global') {
      const workspaceScope = allScopes.find((s) => s.kind === 'workspace');
      if (workspaceScope !== undefined) {
        return ok(workspaceScope);
      }
    }
    if (sourceScope.kind === 'workspace') {
      const nestedScopes = allScopes.filter((s) => s.kind === 'nested');
      if (nestedScopes.length === 1 && nestedScopes[0] !== undefined) {
        return ok(nestedScopes[0]);
      }
      if (nestedScopes.length > 1) {
        return err({
          code: 'AmbiguousTargetScope',
          message: `Multiple nested scopes available (${nestedScopes.map((s) => s.label).join(', ')}). Specify --to <scope>.`,
          details: { candidates: nestedScopes.map((s) => s.label).join(', ') },
        });
      }
    }
    return err({
      code: 'InvalidTargetScope',
      message: `Cannot demote from ${sourceScope.label}: no narrower target scope available.`,
      details: { fromScope: sourceScope.label },
    });
  }

  async executeMoveSkill(
    skillIdentifier: string,
    direction: MoveDirection,
    options: MoveOptions,
  ): Promise<Result<MoveBatchResult, DomainError>> {
    const scopeFilter = options.fromScope ?? options.scopeFilter;
    const baseOpts: ScopeTargetOptions = {
      workspaceRoots: options.workspaceRoots,
      includeNested: options.includeNested,
    };
    const [allScopesRes, allSkillsRes, located] = await Promise.all([
      this.deps.listScopes(baseOpts),
      this.deps.discoverSkills(baseOpts),
      this.deps.locateSkillAndScope(skillIdentifier, { ...options, scopeFilter }),
    ]);
    if (!allScopesRes.ok) {
      return allScopesRes;
    }
    if (!allSkillsRes.ok) {
      return allSkillsRes;
    }
    if (!located.ok) {
      return located;
    }

    const { skill, scope: sourceScope } = located.value;
    if (skill.isConflicted) {
      return err({
        code: 'SkillConflict',
        message: `Skill "${skill.qualifiedId}" is conflicted in ${sourceScope.label}. Resolve the conflict before moving.`,
        details: { skillName: skill.name, qualifiedId: skill.qualifiedId, scopeId: sourceScope.id },
      });
    }

    const targetRes = this.resolveTargetScopeForMove(
      sourceScope,
      direction,
      allScopesRes.value,
      options.toScope,
    );
    if (!targetRes.ok) {
      return targetRes;
    }

    const result = await this.deps.mover.moveSkills({
      items: [{ skill, sourceScope, targetScope: targetRes.value }],
      allSkills: allSkillsRes.value,
      replace: options.replace ?? false,
      dryRun: options.dryRun ?? false,
    });
    return ok(result);
  }

  async executeMoveNamespace(
    namespace: string,
    direction: MoveDirection,
    options: MoveOptions,
  ): Promise<Result<MoveBatchResult, DomainError>> {
    const scopeFilter = options.fromScope ?? options.scopeFilter;
    const baseOpts: ScopeTargetOptions = {
      workspaceRoots: options.workspaceRoots,
      includeNested: options.includeNested,
    };
    const [allScopesRes, allSkillsRes, nsSkillsRes] = await Promise.all([
      this.deps.listScopes(baseOpts),
      this.deps.discoverSkills(baseOpts),
      this.deps.discoverSkills({ ...baseOpts, scopeFilter, namespaceFilter: namespace }),
    ]);
    if (!allScopesRes.ok) {
      return allScopesRes;
    }
    if (!allSkillsRes.ok) {
      return allSkillsRes;
    }
    if (!nsSkillsRes.ok) {
      return nsSkillsRes;
    }
    if (nsSkillsRes.value.length === 0) {
      return err({
        code: 'NamespaceNotFound',
        message: `No skills found matching namespace "${namespace}".`,
        details: { namespace },
      });
    }

    const matching =
      options.invocationFilter !== undefined
        ? nsSkillsRes.value.filter((s) => matchesInvocationFilter(s, options.invocationFilter!))
        : nsSkillsRes.value;

    const conflicted = matching.find((s) => s.isConflicted);
    if (conflicted !== undefined) {
      return err({
        code: 'SkillConflict',
        message: `Skill "${conflicted.qualifiedId}" is conflicted in ${conflicted.scopeLabel}. Resolve the conflict before moving.`,
        details: {
          skillName: conflicted.name,
          qualifiedId: conflicted.qualifiedId,
          scopeId: conflicted.scopeId,
        },
      });
    }

    const scopeMap = new Map(allScopesRes.value.map((s) => [s.id, s]));
    const items: MoveSkillItem[] = [];
    for (const skill of matching) {
      const sourceScope = scopeMap.get(skill.scopeId);
      if (sourceScope === undefined) {
        continue;
      }
      const targetRes = this.resolveTargetScopeForMove(
        sourceScope,
        direction,
        allScopesRes.value,
        options.toScope,
      );
      if (!targetRes.ok) {
        return targetRes;
      }
      items.push({ skill, sourceScope, targetScope: targetRes.value });
    }

    const result = await this.deps.mover.moveSkills({
      items,
      allSkills: allSkillsRes.value,
      replace: options.replace ?? false,
      dryRun: options.dryRun ?? false,
    });
    return ok(result);
  }

  async executeMoveSet(
    setName: string,
    direction: MoveDirection,
    options: MoveOptions,
  ): Promise<Result<MoveBatchResult, DomainError>> {
    const trimmed = setName.trim();
    const scopeFilter = options.fromScope ?? options.scopeFilter;
    const baseOpts: ScopeTargetOptions = {
      workspaceRoots: options.workspaceRoots,
      includeNested: options.includeNested,
    };
    const [allScopesRes, allSkillsRes, setsRes] = await Promise.all([
      this.deps.listScopes(baseOpts),
      this.deps.discoverSkills(baseOpts),
      this.deps.listSets({ ...baseOpts, scopeFilter }),
    ]);
    if (!allScopesRes.ok) {
      return allScopesRes;
    }
    if (!allSkillsRes.ok) {
      return allSkillsRes;
    }
    if (!setsRes.ok) {
      return setsRes;
    }

    const matchingSets = setsRes.value.filter((s) => s.name === trimmed);
    if (matchingSets.length === 0) {
      return err({
        code: 'SetNotFound',
        message: `Skill set "${trimmed}" does not exist.`,
        details: { setName: trimmed },
      });
    }

    const scopeMap = new Map(allScopesRes.value.map((s) => [s.id, s]));
    const items: MoveSkillItem[] = [];
    for (const setSummary of matchingSets) {
      const sourceScope = scopeMap.get(setSummary.scopeId);
      if (sourceScope === undefined) {
        continue;
      }
      const targetRes = this.resolveTargetScopeForMove(
        sourceScope,
        direction,
        allScopesRes.value,
        options.toScope,
      );
      if (!targetRes.ok) {
        return targetRes;
      }
      const members = new Set(setSummary.skills);
      const scopeSkills = allSkillsRes.value.filter(
        (s) => s.scopeId === sourceScope.id && members.has(s.qualifiedId),
      );
      const filtered =
        options.invocationFilter !== undefined
          ? scopeSkills.filter((s) => matchesInvocationFilter(s, options.invocationFilter!))
          : scopeSkills;
      for (const skill of filtered) {
        if (skill.isConflicted) {
          return err({
            code: 'SkillConflict',
            message: `Skill "${skill.qualifiedId}" is conflicted in ${sourceScope.label}. Resolve the conflict before moving.`,
            details: {
              skillName: skill.name,
              qualifiedId: skill.qualifiedId,
              scopeId: sourceScope.id,
            },
          });
        }
        items.push({ skill, sourceScope, targetScope: targetRes.value });
      }
    }

    const result = await this.deps.mover.moveSkills({
      items,
      allSkills: allSkillsRes.value,
      replace: options.replace ?? false,
      dryRun: options.dryRun ?? false,
      recreateSetName: trimmed,
    });
    return ok(result);
  }
}
