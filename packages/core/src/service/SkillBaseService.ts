import os from 'node:os';
import path from 'node:path';
import { AgentSkillsAdapter } from '../adapters/AgentSkillsAdapter.js';
import type { HarnessAdapter, LockfileEntry } from '../adapters/HarnessAdapter.js';
import { HarnessAdapterRegistry } from '../adapters/HarnessAdapter.js';
import type {
  ActiveProvenanceEntry,
  BatchConflictStrategy,
  CompanionSkillInstallResult,
  CompanionSkillStatus,
  ConflictResolution,
  CustomScopeConfig,
  DeleteBatchResult,
  DeleteEntryFn,
  DiscoverOptions,
  DomainError,
  ExplanationStatus,
  ExplanationStatusEntry,
  GitIgnoreMode,
  GitIgnoreResult,
  GraphStatusEntry,
  InvocationFilter,
  Manifest,
  MoveBatchResult,
  MoveDirection,
  NamespaceGraphResult,
  NamespaceGuide,
  NamespaceGuideResult,
  NamespaceSkillGraph,
  NamespaceSource,
  ResolveBatchResult,
  ResolveOutcome,
  Result,
  Scope,
  Skill,
  SkillConflictKind,
  SkillPhysicalState,
  SkillSetStatus,
  SkillSetSummary,
  SkillStatus,
  ToggleBatchResult,
  ToggleOutcome,
  ValidateExplanationsResult,
  ValidateGraphsResult,
  WorkspaceDocPresence,
} from '../domain/types.js';
import {
  deriveInvocationMode,
  err,
  formatQualifiedSkillId,
  matchesInvocationFilter,
  ok,
  parseQualifiedSkillId,
  UNASSIGNED_NAMESPACE,
} from '../domain/types.js';
import { SkillDeleter } from '../delete/SkillDeleter.js';
import { SkillMover, type MoveSkillItem } from '../move/SkillMover.js';
import {
  BUNDLED_COMPANION_SKILLS,
  extractCompanionSkillVersion,
  SETUP_COMPANION_SKILL_NAME,
  type BundledCompanionSkillDefinition,
} from '../explanations/CompanionSkill.js';
import {
  computeSkillContentHash,
  ExplanationStore,
  parseOpenAiYamlAllowImplicitInvocation,
} from '../explanations/ExplanationStore.js';
import { WorkspaceDocResolver } from '../explanations/WorkspaceDocResolver.js';
import type { FileSystem } from '../fs/FileSystem.js';
import { NodeFileSystem } from '../fs/NodeFileSystem.js';
import { GitIgnoreHelper } from '../git/GitIgnoreHelper.js';
import { computeNamespaceGraphHash, SkillGraphStore } from '../graphs/SkillGraphStore.js';
import { ManifestStore } from '../manifest/ManifestStore.js';
import {
  DEFAULT_SKILL_FRONTMATTER,
  parseSkillFrontmatter,
  type SkillFrontmatter,
} from '../provenance/FrontmatterParser.js';
import {
  disabledSkillPath,
  matchesNamespace,
  normalizeNamespace,
  resolveProvenance,
} from '../provenance/ProvenanceResolver.js';
import { annotateShadowedSkills, ScopeDiscoverer } from '../scopes/ScopeDiscoverer.js';
import { moveSkillEntry, pruneEmptyParentDirs, SkillToggler } from '../toggle/SkillToggler.js';

const MAX_DISABLED_SCAN_DEPTH = 8;

export interface SkillBaseServiceOptions {
  readonly fs?: FileSystem;
  readonly homeDir?: string;
  readonly cwd?: string;
  readonly registry?: HarnessAdapterRegistry;
  readonly deleteEntry?: DeleteEntryFn;
}

export interface ScopeTargetOptions {
  readonly scopeFilter?: string;
  readonly namespaceFilter?: string;
  readonly physicalState?: SkillPhysicalState;
  readonly workspaceRoots?: readonly string[];
  readonly includeNested?: boolean;
}

export interface BatchToggleOptions extends ScopeTargetOptions {
  readonly invocationFilter?: InvocationFilter;
  readonly conflictStrategy?: BatchConflictStrategy;
  readonly conflictDecisions?: Readonly<Record<string, string | 'skip'>>;
}

export interface DeleteSkillOptions extends ScopeTargetOptions {
  readonly dryRun?: boolean;
}

export interface BatchDeleteOptions extends BatchToggleOptions {
  readonly dryRun?: boolean;
}

export interface ResolveConflictOptions extends ScopeTargetOptions {
  readonly dryRun?: boolean;
}

export interface ResolveNamespaceOptions extends ScopeTargetOptions {
  readonly dryRun?: boolean;
}

export interface MoveOptions extends ScopeTargetOptions {
  readonly fromScope?: string;
  readonly toScope?: string;
  readonly invocationFilter?: InvocationFilter;
  readonly replace?: boolean;
  readonly dryRun?: boolean;
}

interface ScannedPhysicalCopy {
  readonly name: string;
  readonly physicalState: SkillPhysicalState;
  readonly physicalDir: string;
  readonly isSymlink: boolean;
  readonly disabledNamespace: string | null;
}

function computeSetStatus(
  enabledCount: number,
  disabledCount: number,
  conflictCount: number,
  total: number,
): SkillSetStatus {
  if (total === 0) {
    return 'empty';
  }
  if (enabledCount === total) {
    return 'enabled';
  }
  if (disabledCount === total) {
    return 'disabled';
  }
  if (enabledCount > 0 || conflictCount > 0) {
    return 'partial';
  }
  return 'disabled';
}

export class SkillBaseService {
  readonly fs: FileSystem;
  readonly homeDir: string;
  readonly cwd: string;
  readonly registry: HarnessAdapterRegistry;
  readonly userConfigPath: string;
  protected readonly manifestStore: ManifestStore;
  protected readonly explanationStore: ExplanationStore;
  protected readonly graphStore: SkillGraphStore;
  protected readonly toggler: SkillToggler;
  protected readonly deleter: SkillDeleter;
  protected readonly mover: SkillMover;
  protected readonly scopeDiscoverer: ScopeDiscoverer;
  protected readonly gitIgnoreHelper: GitIgnoreHelper;
  protected readonly workspaceDocResolver: WorkspaceDocResolver;
  private readonly deleteEntry?: DeleteEntryFn;

  constructor(options: SkillBaseServiceOptions = {}) {
    this.fs = options.fs ?? new NodeFileSystem();
    this.homeDir = path.resolve(options.homeDir ?? os.homedir());
    this.cwd = path.resolve(options.cwd ?? process.cwd());
    this.userConfigPath = path.join(this.homeDir, '.skillbase', 'config.json');
    this.registry = options.registry ?? new HarnessAdapterRegistry([new AgentSkillsAdapter()]);
    this.deleteEntry = options.deleteEntry;
    this.manifestStore = new ManifestStore(this.fs);
    this.explanationStore = new ExplanationStore(this.fs);
    this.graphStore = new SkillGraphStore(this.fs);
    this.toggler = new SkillToggler(this.fs);
    this.deleter = new SkillDeleter(
      this.fs,
      this.manifestStore,
      this.explanationStore,
      options.deleteEntry,
      this.graphStore,
    );
    this.mover = new SkillMover(
      this.fs,
      this.manifestStore,
      this.explanationStore,
      this.graphStore,
    );
    this.scopeDiscoverer = new ScopeDiscoverer(this.fs);
    this.gitIgnoreHelper = new GitIgnoreHelper(this.fs);
    this.workspaceDocResolver = new WorkspaceDocResolver(this.fs);
  }

  async listScopes(
    options: Pick<
      DiscoverOptions,
      'workspaceRoots' | 'scopeFilter' | 'includeNested' | 'signal'
    > = {},
  ): Promise<Result<readonly Scope[], DomainError>> {
    const configResult = await this.manifestStore.readUserConfig(this.userConfigPath);
    if (!configResult.ok) {
      return configResult;
    }

    const workspaceRoots =
      options.workspaceRoots !== undefined
        ? options.workspaceRoots.map((root) => path.resolve(root))
        : [this.cwd];

    const scopes = await this.scopeDiscoverer.discover({
      adapters: this.registry.list(),
      workspaceRoots,
      homeDir: this.homeDir,
      customScopes: configResult.value.customScopes,
      includeNested: options.includeNested ?? true,
      signal: options.signal,
    });

    const filtered =
      options.scopeFilter !== undefined
        ? scopes.filter((scope) => this.matchesScopeFilter(scope, options.scopeFilter!))
        : scopes;

    return ok(filtered);
  }

  async discoverSkills(
    options: DiscoverOptions = {},
  ): Promise<Result<readonly Skill[], DomainError>> {
    const allScopesResult = await this.listScopes({
      workspaceRoots: options.workspaceRoots,
      includeNested: options.includeNested,
      signal: options.signal,
    });
    if (!allScopesResult.ok) {
      return allScopesResult;
    }

    const targetScopes =
      options.scopeFilter !== undefined
        ? allScopesResult.value.filter((scope) =>
            this.matchesScopeFilter(scope, options.scopeFilter!),
          )
        : allScopesResult.value;
    const targetScopeIds = new Set(targetScopes.map((scope) => scope.id));

    const allSkills: Skill[] = [];
    for (const scope of allScopesResult.value) {
      if (options.signal?.aborted) {
        break;
      }
      const adapter = this.registry.get(scope.harnessId);
      if (adapter === undefined) {
        continue;
      }
      const scopeResult = await this.scanScope(scope, adapter, options.signal);
      if (!scopeResult.ok) {
        return scopeResult;
      }
      allSkills.push(...scopeResult.value);
    }

    const annotated = annotateShadowedSkills(allSkills);

    const filtered = annotated.filter((skill) => {
      if (!targetScopeIds.has(skill.scopeId)) {
        return false;
      }
      if (
        options.namespaceFilter !== undefined &&
        !matchesNamespace(skill.namespace, options.namespaceFilter)
      ) {
        return false;
      }
      if (options.setFilter !== undefined && !skill.sets.includes(options.setFilter)) {
        return false;
      }
      if (
        options.invocationFilter !== undefined &&
        !matchesInvocationFilter(skill, options.invocationFilter)
      ) {
        return false;
      }
      return true;
    });

    filtered.sort((a, b) => {
      const scopeCompare = a.scopeLabel.localeCompare(b.scopeLabel);
      if (scopeCompare !== 0) {
        return scopeCompare;
      }
      const nameCompare = a.name.localeCompare(b.name);
      if (nameCompare !== 0) {
        return nameCompare;
      }
      const nsCompare = (a.namespace ?? UNASSIGNED_NAMESPACE).localeCompare(
        b.namespace ?? UNASSIGNED_NAMESPACE,
      );
      if (nsCompare !== 0) {
        return nsCompare;
      }
      return a.physicalState === b.physicalState ? 0 : a.physicalState === 'active' ? -1 : 1;
    });

    return ok(filtered);
  }

  async setNamespace(
    skillIdentifier: string,
    namespace: string,
    options: ScopeTargetOptions = {},
  ): Promise<Result<Skill, DomainError>> {
    const normalizedNs = normalizeNamespace(namespace);
    if (normalizedNs === null) {
      return err({
        code: 'InvalidArgument',
        message: 'Namespace must be a non-empty string.',
      });
    }

    const located = await this.locateSkillAndScope(skillIdentifier, options);
    if (!located.ok) {
      return located;
    }

    const { skill, scope } = located.value;
    const manifestResult = await this.manifestStore.readManifest(scope.manifestPath);
    if (!manifestResult.ok) {
      return manifestResult;
    }

    const newQualifiedId = formatQualifiedSkillId(
      normalizedNs === UNASSIGNED_NAMESPACE ? null : normalizedNs,
      skill.name,
    );

    if (skill.physicalState === 'disabled') {
      const targetDisabledPath = disabledSkillPath(
        scope.disabledDir,
        normalizedNs === UNASSIGNED_NAMESPACE ? null : normalizedNs,
        skill.name,
      );
      if (path.resolve(targetDisabledPath) !== path.resolve(skill.disabledPath)) {
        if (await this.fs.exists(targetDisabledPath)) {
          return err({
            code: 'SameNamespaceDuplicate',
            message: `Cannot move disabled skill "${skill.qualifiedId}" to "${newQualifiedId}": target already exists.`,
            details: { skillName: skill.name, targetPath: targetDisabledPath },
          });
        }
        await moveSkillEntry(this.fs, skill.disabledPath, targetDisabledPath);
        await pruneEmptyParentDirs(this.fs, skill.disabledPath, scope.disabledDir);
      }

      const updatedManifest = this.rewriteSetMemberId(
        manifestResult.value,
        skill.qualifiedId,
        newQualifiedId,
      );
      if (updatedManifest !== manifestResult.value) {
        await this.manifestStore.writeManifest(scope.manifestPath, updatedManifest);
      }

      const refreshed = await this.locateSkillAndScope(newQualifiedId, {
        ...options,
        scopeFilter: scope.id,
        physicalState: 'disabled',
      });
      return refreshed.ok ? ok(refreshed.value.skill) : refreshed;
    }

    const nextSets = this.rewriteSetMemberId(
      manifestResult.value,
      skill.qualifiedId,
      newQualifiedId,
    ).sets;
    const nextNamespaces = { ...manifestResult.value.namespaces };
    const nextActiveProvenance = { ...manifestResult.value.activeProvenance };
    if (normalizedNs === UNASSIGNED_NAMESPACE) {
      delete nextNamespaces[skill.name];
      nextActiveProvenance[skill.name] = {
        namespace: UNASSIGNED_NAMESPACE,
        contentHash: skill.contentHash,
      };
    } else {
      nextNamespaces[skill.name] = normalizedNs;
    }
    const updatedManifest: Manifest = {
      ...manifestResult.value,
      namespaces: nextNamespaces,
      activeProvenance: nextActiveProvenance,
      sets: nextSets,
    };
    await this.manifestStore.writeManifest(scope.manifestPath, updatedManifest);

    const refreshed = await this.locateSkillAndScope(newQualifiedId, {
      ...options,
      scopeFilter: scope.id,
      physicalState: 'active',
    });
    return refreshed.ok ? ok(refreshed.value.skill) : refreshed;
  }

  async clearNamespace(
    skillIdentifier: string,
    options: ScopeTargetOptions = {},
  ): Promise<Result<Skill, DomainError>> {
    const located = await this.locateSkillAndScope(skillIdentifier, options);
    if (!located.ok) {
      return located;
    }

    const { skill, scope } = located.value;
    const manifestResult = await this.manifestStore.readManifest(scope.manifestPath);
    if (!manifestResult.ok) {
      return manifestResult;
    }

    if (skill.physicalState === 'disabled') {
      const targetDisabledPath = disabledSkillPath(scope.disabledDir, null, skill.name);
      if (path.resolve(targetDisabledPath) !== path.resolve(skill.disabledPath)) {
        if (await this.fs.exists(targetDisabledPath)) {
          return err({
            code: 'SameNamespaceDuplicate',
            message: `Cannot clear namespace for disabled skill "${skill.qualifiedId}": unassigned copy already exists.`,
          });
        }
        await moveSkillEntry(this.fs, skill.disabledPath, targetDisabledPath);
        await pruneEmptyParentDirs(this.fs, skill.disabledPath, scope.disabledDir);
      }
      const clearedQualifiedId = formatQualifiedSkillId(null, skill.name);
      const updatedDisabledManifest = this.rewriteSetMemberId(
        manifestResult.value,
        skill.qualifiedId,
        clearedQualifiedId,
      );
      if (updatedDisabledManifest !== manifestResult.value) {
        await this.manifestStore.writeManifest(scope.manifestPath, updatedDisabledManifest);
      }
      const refreshed = await this.locateSkillAndScope(clearedQualifiedId, {
        ...options,
        scopeFilter: scope.id,
        physicalState: 'disabled',
      });
      return refreshed.ok ? ok(refreshed.value.skill) : refreshed;
    }

    const nextNamespaces = { ...manifestResult.value.namespaces };
    delete nextNamespaces[skill.name];
    const nextActiveProvenance = { ...manifestResult.value.activeProvenance };
    delete nextActiveProvenance[skill.name];

    const updatedManifest: Manifest = {
      ...manifestResult.value,
      namespaces: nextNamespaces,
      activeProvenance: nextActiveProvenance,
    };
    await this.manifestStore.writeManifest(scope.manifestPath, updatedManifest);

    const refreshed = await this.locateSkillAndScope(skill.name, {
      ...options,
      scopeFilter: scope.id,
      physicalState: 'active',
    });
    if (refreshed.ok && refreshed.value.skill.qualifiedId !== skill.qualifiedId) {
      const withRewrittenSets = this.rewriteSetMemberId(
        updatedManifest,
        skill.qualifiedId,
        refreshed.value.skill.qualifiedId,
      );
      if (withRewrittenSets !== updatedManifest) {
        await this.manifestStore.writeManifest(scope.manifestPath, withRewrittenSets);
      }
      const refreshedAgain = await this.locateSkillAndScope(refreshed.value.skill.qualifiedId, {
        ...options,
        scopeFilter: scope.id,
        physicalState: 'active',
      });
      return refreshedAgain.ok ? ok(refreshedAgain.value.skill) : refreshedAgain;
    }
    return refreshed.ok ? ok(refreshed.value.skill) : refreshed;
  }

  async enableSkill(
    skillIdentifier: string,
    options: ScopeTargetOptions = {},
  ): Promise<Result<ToggleOutcome, DomainError>> {
    const located = await this.locateSkillAndScope(skillIdentifier, options);
    if (!located.ok) {
      return located;
    }

    const { skill, scope } = located.value;
    const scopeSkills = await this.discoverSkills({
      workspaceRoots: options.workspaceRoots,
      includeNested: options.includeNested,
      scopeFilter: scope.id,
    });
    const activeRival = scopeSkills.ok
      ? scopeSkills.value.find(
          (candidate) =>
            candidate.name === skill.name &&
            candidate.physicalState === 'active' &&
            candidate.skillFilePath !== skill.skillFilePath,
        )
      : undefined;

    const outcome = await this.toggler.enableSkill(skill, scope.disabledDir, activeRival);
    if (!outcome.ok) {
      return outcome;
    }

    if (outcome.value.action === 'enabled') {
      await this.recordActiveProvenance(scope, skill.name, skill.namespace, skill.contentHash);
    }

    return outcome;
  }

  async disableSkill(
    skillIdentifier: string,
    options: ScopeTargetOptions = {},
  ): Promise<Result<ToggleOutcome, DomainError>> {
    const located = await this.locateSkillAndScope(skillIdentifier, options);
    if (!located.ok) {
      return located;
    }

    const { skill, scope } = located.value;
    const outcome = await this.toggler.disableSkill(skill);
    if (!outcome.ok) {
      return outcome;
    }

    if (outcome.value.action === 'disabled') {
      await this.clearActiveProvenance(scope, skill.name);
    }

    return outcome;
  }

  async enableNamespace(
    namespace: string,
    options: BatchToggleOptions = {},
  ): Promise<Result<ToggleBatchResult, DomainError>> {
    return this.toggleNamespace(namespace, 'enable', options);
  }

  async disableNamespace(
    namespace: string,
    options: BatchToggleOptions = {},
  ): Promise<Result<ToggleBatchResult, DomainError>> {
    return this.toggleNamespace(namespace, 'disable', options);
  }

  async resolveConflict(
    skillIdentifier: string,
    keep: ConflictResolution,
    options: ResolveConflictOptions = {},
  ): Promise<Result<ResolveOutcome, DomainError>> {
    const parsed = parseQualifiedSkillId(skillIdentifier);
    const bareName = parsed?.skillName ?? skillIdentifier;

    const scopesResult = await this.listScopes(options);
    if (!scopesResult.ok) {
      return scopesResult;
    }
    const allSkillsResult = await this.discoverSkills({
      workspaceRoots: options.workspaceRoots,
      includeNested: options.includeNested,
      scopeFilter: options.scopeFilter,
    });
    if (!allSkillsResult.ok) {
      return allSkillsResult;
    }

    const copiesByScope = new Map<string, Skill[]>();
    for (const skill of allSkillsResult.value) {
      if (skill.name !== bareName) {
        continue;
      }
      const list = copiesByScope.get(skill.scopeId) ?? [];
      list.push(skill);
      copiesByScope.set(skill.scopeId, list);
    }

    const targetGroup = [...copiesByScope.entries()].find(([, copies]) => {
      if (copies.length < 2) {
        return false;
      }
      if (options.namespaceFilter !== undefined) {
        return copies.some((c) => matchesNamespace(c.namespace, options.namespaceFilter!));
      }
      return true;
    });
    if (targetGroup === undefined) {
      const anyFound = copiesByScope.size > 0;
      return err({
        code: anyFound ? 'InvalidArgument' : 'SkillNotFound',
        message: anyFound
          ? `Skill "${bareName}" is not in conflict.`
          : `Skill "${bareName}" was not found.`,
        details: { skillName: bareName },
      });
    }

    const [scopeId, copies] = targetGroup;
    const scope = scopesResult.value.find((s) => s.id === scopeId);
    if (scope === undefined) {
      return err({ code: 'ScopeNotFound', message: `Scope "${scopeId}" was not found.` });
    }

    return this.resolveCopyGroup(scope, copies, keep, options.dryRun ?? false);
  }

  async resolveNamespaceConflicts(
    namespace: string,
    keep: ConflictResolution,
    options: ResolveNamespaceOptions = {},
  ): Promise<Result<ResolveBatchResult, DomainError>> {
    const scopesResult = await this.listScopes(options);
    if (!scopesResult.ok) {
      return scopesResult;
    }
    const skillsResult = await this.discoverSkills({
      workspaceRoots: options.workspaceRoots,
      includeNested: options.includeNested,
      scopeFilter: options.scopeFilter,
      namespaceFilter: namespace,
    });
    if (!skillsResult.ok) {
      return skillsResult;
    }
    if (skillsResult.value.length === 0) {
      return err({
        code: 'NamespaceNotFound',
        message: `No skills found matching namespace "${namespace}".`,
        details: { namespace },
      });
    }

    const groups = new Map<string, { scope: Scope; copies: Skill[] }>();
    const scopeMap = new Map(scopesResult.value.map((s) => [s.id, s]));
    for (const skill of skillsResult.value) {
      const scope = scopeMap.get(skill.scopeId);
      if (scope === undefined) {
        continue;
      }
      const key = `${skill.scopeId}\0${skill.name}`;
      const entry = groups.get(key);
      if (entry !== undefined) {
        entry.copies.push(skill);
      } else {
        groups.set(key, { scope, copies: [skill] });
      }
    }

    const resolved: ResolveOutcome[] = [];
    const skipped: ResolveOutcome[] = [];
    const warnings: string[] = [];
    const dryRun = options.dryRun ?? false;

    for (const { scope, copies } of groups.values()) {
      if (copies.length < 2) {
        continue;
      }
      const resolveResult = await this.resolveCopyGroup(scope, copies, keep, dryRun);
      if (resolveResult.ok) {
        if (resolveResult.value.action === 'resolved') {
          resolved.push(resolveResult.value);
        } else {
          skipped.push(resolveResult.value);
        }
        if (resolveResult.value.reason !== undefined) {
          warnings.push(resolveResult.value.reason);
        }
        if (resolveResult.value.warnings !== undefined) {
          warnings.push(...resolveResult.value.warnings);
        }
      } else {
        warnings.push(resolveResult.error.message);
      }
    }

    return ok({ dryRun, resolved, skipped, warnings });
  }

  async createSet(
    setName: string,
    options: ScopeTargetOptions = {},
  ): Promise<Result<SkillSetSummary, DomainError>> {
    const trimmed = setName.trim();
    if (trimmed.length === 0) {
      return err({ code: 'InvalidArgument', message: 'Skill set name cannot be empty.' });
    }

    const scopeResult = await this.resolvePrimaryScope(options);
    if (!scopeResult.ok) {
      return scopeResult;
    }
    const scope = scopeResult.value;

    const manifestResult = await this.manifestStore.readManifest(scope.manifestPath);
    if (!manifestResult.ok) {
      return manifestResult;
    }
    if (manifestResult.value.sets[trimmed] !== undefined) {
      return err({
        code: 'SetAlreadyExists',
        message: `Skill set "${trimmed}" already exists in ${scope.label}.`,
        details: { setName: trimmed, scopeId: scope.id },
      });
    }

    const updatedManifest: Manifest = {
      ...manifestResult.value,
      sets: {
        ...manifestResult.value.sets,
        [trimmed]: [],
      },
    };
    await this.manifestStore.writeManifest(scope.manifestPath, updatedManifest);

    return ok({
      name: trimmed,
      scopeId: scope.id,
      scopeLabel: scope.label,
      skills: [],
      enabledCount: 0,
      disabledCount: 0,
      conflictCount: 0,
      status: 'empty',
    });
  }

  async addToSet(
    setName: string,
    skillIdentifiers: readonly string[],
    options: ScopeTargetOptions = {},
  ): Promise<Result<SkillSetSummary, DomainError>> {
    const trimmed = setName.trim();
    if (skillIdentifiers.length === 0) {
      return err({ code: 'InvalidArgument', message: 'Provide at least one skill name.' });
    }

    const scopeResult = await this.resolvePrimaryScope(options);
    if (!scopeResult.ok) {
      return scopeResult;
    }
    const scope = scopeResult.value;

    const manifestResult = await this.manifestStore.readManifest(scope.manifestPath);
    if (!manifestResult.ok) {
      return manifestResult;
    }

    const existing = manifestResult.value.sets[trimmed];
    if (existing === undefined) {
      return err({
        code: 'SetNotFound',
        message: `Skill set "${trimmed}" was not found in ${scope.label}.`,
        details: { setName: trimmed, scopeId: scope.id },
      });
    }

    const scopeSkills = await this.discoverSkills({ ...options, scopeFilter: scope.id });
    const resolvedIds: string[] = [];
    for (const rawId of skillIdentifiers) {
      if (parseQualifiedSkillId(rawId) !== null) {
        resolvedIds.push(rawId.trim());
        continue;
      }
      const matches = scopeSkills.ok
        ? scopeSkills.value.filter((s) => s.name === rawId.trim())
        : [];
      const distinctIds = [...new Set(matches.map((m) => m.qualifiedId))];
      if (distinctIds.length > 1) {
        return err({
          code: 'AmbiguousSkill',
          message: `Skill "${rawId}" is ambiguous across namespaces (${distinctIds.join(', ')}). Pass <namespace>/<skill-name>.`,
          details: { skillName: rawId },
        });
      }
      resolvedIds.push(distinctIds[0] ?? formatQualifiedSkillId(null, rawId.trim()));
    }

    const nextSkills = [...new Set([...existing, ...resolvedIds])].sort((a, b) =>
      a.localeCompare(b),
    );
    const updatedManifest: Manifest = {
      ...manifestResult.value,
      sets: {
        ...manifestResult.value.sets,
        [trimmed]: nextSkills,
      },
    };
    await this.manifestStore.writeManifest(scope.manifestPath, updatedManifest);

    const summaries = await this.listSets({ ...options, scopeFilter: scope.id });
    if (!summaries.ok) {
      return summaries;
    }
    const found = summaries.value.find(
      (item) => item.name === trimmed && item.scopeId === scope.id,
    );
    if (found === undefined) {
      return err({ code: 'SetNotFound', message: `Skill set "${trimmed}" was not found.` });
    }
    return ok(found);
  }

  async removeFromSet(
    setName: string,
    skillIdentifiers: readonly string[],
    options: ScopeTargetOptions = {},
  ): Promise<Result<SkillSetSummary, DomainError>> {
    const trimmed = setName.trim();
    if (skillIdentifiers.length === 0) {
      return err({ code: 'InvalidArgument', message: 'Provide at least one skill name.' });
    }

    const scopeResult = await this.resolvePrimaryScope(options);
    if (!scopeResult.ok) {
      return scopeResult;
    }
    const scope = scopeResult.value;

    const manifestResult = await this.manifestStore.readManifest(scope.manifestPath);
    if (!manifestResult.ok) {
      return manifestResult;
    }

    const existing = manifestResult.value.sets[trimmed];
    if (existing === undefined) {
      return err({
        code: 'SetNotFound',
        message: `Skill set "${trimmed}" was not found in ${scope.label}.`,
        details: { setName: trimmed, scopeId: scope.id },
      });
    }

    const toRemove = new Set(skillIdentifiers);
    const nextSkills = existing.filter((member) => {
      if (toRemove.has(member)) {
        return false;
      }
      const parsed = parseQualifiedSkillId(member);
      if (parsed !== null && toRemove.has(parsed.skillName)) {
        return false;
      }
      return true;
    });

    const updatedManifest: Manifest = {
      ...manifestResult.value,
      sets: {
        ...manifestResult.value.sets,
        [trimmed]: nextSkills,
      },
    };
    await this.manifestStore.writeManifest(scope.manifestPath, updatedManifest);

    const summaries = await this.listSets({ ...options, scopeFilter: scope.id });
    if (!summaries.ok) {
      return summaries;
    }
    const found = summaries.value.find(
      (item) => item.name === trimmed && item.scopeId === scope.id,
    );
    if (found === undefined) {
      return err({ code: 'SetNotFound', message: `Skill set "${trimmed}" was not found.` });
    }
    return ok(found);
  }

  async deleteSet(
    setName: string,
    options: ScopeTargetOptions = {},
  ): Promise<Result<{ readonly name: string; readonly scopeId: string }, DomainError>> {
    const trimmed = setName.trim();
    const scopeResult = await this.resolvePrimaryScope(options);
    if (!scopeResult.ok) {
      return scopeResult;
    }
    const scope = scopeResult.value;

    const manifestResult = await this.manifestStore.readManifest(scope.manifestPath);
    if (!manifestResult.ok) {
      return manifestResult;
    }

    if (manifestResult.value.sets[trimmed] === undefined) {
      return err({
        code: 'SetNotFound',
        message: `Skill set "${trimmed}" was not found in ${scope.label}.`,
        details: { setName: trimmed, scopeId: scope.id },
      });
    }

    const nextSets = { ...manifestResult.value.sets };
    delete nextSets[trimmed];

    await this.manifestStore.writeManifest(scope.manifestPath, {
      ...manifestResult.value,
      sets: nextSets,
    });

    return ok({ name: trimmed, scopeId: scope.id });
  }

  async listSets(
    options: ScopeTargetOptions = {},
  ): Promise<Result<readonly SkillSetSummary[], DomainError>> {
    const scopesResult = await this.listScopes(options);
    if (!scopesResult.ok) {
      return scopesResult;
    }
    const skillsResult = await this.discoverSkills(options);
    if (!skillsResult.ok) {
      return skillsResult;
    }

    const summaries: SkillSetSummary[] = [];
    for (const scope of scopesResult.value) {
      const manifestResult = await this.manifestStore.readManifest(scope.manifestPath);
      if (!manifestResult.ok) {
        return manifestResult;
      }

      const scopeSkills = skillsResult.value.filter((skill) => skill.scopeId === scope.id);

      for (const setName of Object.keys(manifestResult.value.sets).sort((a, b) =>
        a.localeCompare(b),
      )) {
        const members = manifestResult.value.sets[setName] ?? [];
        let enabledCount = 0;
        let disabledCount = 0;
        let conflictCount = 0;

        for (const member of members) {
          const matched = scopeSkills.filter((skill) => skill.qualifiedId === member);
          if (matched.length === 0) {
            continue;
          }
          for (const skill of matched) {
            if (skill.physicalState === 'active') {
              enabledCount += 1;
            } else {
              disabledCount += 1;
            }
            if (skill.isConflicted) {
              conflictCount += 1;
            }
          }
        }

        const presentTotal = enabledCount + disabledCount;
        summaries.push({
          name: setName,
          scopeId: scope.id,
          scopeLabel: scope.label,
          skills: members,
          enabledCount,
          disabledCount,
          conflictCount,
          status: computeSetStatus(enabledCount, disabledCount, conflictCount, presentTotal),
        });
      }
    }

    return ok(summaries);
  }

  async enableSet(
    setName: string,
    options: BatchToggleOptions = {},
  ): Promise<Result<ToggleBatchResult, DomainError>> {
    return this.toggleSet(setName, 'enable', options);
  }

  async disableSet(
    setName: string,
    options: BatchToggleOptions = {},
  ): Promise<Result<ToggleBatchResult, DomainError>> {
    return this.toggleSet(setName, 'disable', options);
  }

  async deleteSkill(
    skillIdentifier: string,
    options: DeleteSkillOptions = {},
  ): Promise<Result<DeleteBatchResult, DomainError>> {
    const located = await this.locateSkillAndScope(skillIdentifier, options);
    if (!located.ok) {
      return located;
    }
    const result = await this.deleter.deleteSkills({
      items: [located.value],
      dryRun: options.dryRun ?? false,
    });
    return ok(result);
  }

  async moveSkill(
    skillIdentifier: string,
    options: MoveOptions = {},
  ): Promise<Result<MoveBatchResult, DomainError>> {
    return this.executeMoveSkill(skillIdentifier, 'move', options);
  }

  async promoteSkill(
    skillIdentifier: string,
    options: MoveOptions = {},
  ): Promise<Result<MoveBatchResult, DomainError>> {
    return this.executeMoveSkill(skillIdentifier, 'promote', options);
  }

  async demoteSkill(
    skillIdentifier: string,
    options: MoveOptions = {},
  ): Promise<Result<MoveBatchResult, DomainError>> {
    return this.executeMoveSkill(skillIdentifier, 'demote', options);
  }

  async moveNamespace(
    namespace: string,
    options: MoveOptions = {},
  ): Promise<Result<MoveBatchResult, DomainError>> {
    return this.executeMoveNamespace(namespace, 'move', options);
  }

  async promoteNamespace(
    namespace: string,
    options: MoveOptions = {},
  ): Promise<Result<MoveBatchResult, DomainError>> {
    return this.executeMoveNamespace(namespace, 'promote', options);
  }

  async demoteNamespace(
    namespace: string,
    options: MoveOptions = {},
  ): Promise<Result<MoveBatchResult, DomainError>> {
    return this.executeMoveNamespace(namespace, 'demote', options);
  }

  async moveSet(
    setName: string,
    options: MoveOptions = {},
  ): Promise<Result<MoveBatchResult, DomainError>> {
    return this.executeMoveSet(setName, 'move', options);
  }

  async promoteSet(
    setName: string,
    options: MoveOptions = {},
  ): Promise<Result<MoveBatchResult, DomainError>> {
    return this.executeMoveSet(setName, 'promote', options);
  }

  async demoteSet(
    setName: string,
    options: MoveOptions = {},
  ): Promise<Result<MoveBatchResult, DomainError>> {
    return this.executeMoveSet(setName, 'demote', options);
  }

  private static readonly SCOPE_PRECEDENCE_ORDER = {
    nested: 0,
    workspace: 1,
    global: 2,
  } as const;

  private resolveTargetScopeForMove(
    sourceScope: Scope,
    direction: MoveDirection,
    allScopes: readonly Scope[],
    explicitToScope: string | undefined,
  ): Result<Scope, DomainError> {
    if (explicitToScope !== undefined && explicitToScope.trim().length > 0) {
      const target = allScopes.find((s) => this.matchesScopeFilter(s, explicitToScope));
      if (target === undefined) {
        return err({
          code: 'ScopeNotFound',
          message: `Target scope "${explicitToScope}" was not found.`,
          details: { toScope: explicitToScope },
        });
      }
      if (direction === 'promote' || direction === 'demote') {
        const order = SkillBaseService.SCOPE_PRECEDENCE_ORDER;
        const invalidDirection =
          sourceScope.kind === 'custom' ||
          target.kind === 'custom' ||
          (direction === 'promote'
            ? order[target.kind] <= order[sourceScope.kind]
            : order[target.kind] >= order[sourceScope.kind]);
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

    // direction === 'demote'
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

  private async executeMoveSkill(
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
      this.listScopes(baseOpts),
      this.discoverSkills(baseOpts),
      this.locateSkillAndScope(skillIdentifier, { ...options, scopeFilter }),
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

    const result = await this.mover.moveSkills({
      items: [{ skill, sourceScope, targetScope: targetRes.value }],
      allSkills: allSkillsRes.value,
      replace: options.replace ?? false,
      dryRun: options.dryRun ?? false,
    });
    return ok(result);
  }

  private async executeMoveNamespace(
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
      this.listScopes(baseOpts),
      this.discoverSkills(baseOpts),
      this.discoverSkills({ ...baseOpts, scopeFilter, namespaceFilter: namespace }),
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

    const result = await this.mover.moveSkills({
      items,
      allSkills: allSkillsRes.value,
      replace: options.replace ?? false,
      dryRun: options.dryRun ?? false,
    });
    return ok(result);
  }

  private async executeMoveSet(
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
      this.listScopes(baseOpts),
      this.discoverSkills(baseOpts),
      this.listSets({ ...baseOpts, scopeFilter }),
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

    const result = await this.mover.moveSkills({
      items,
      allSkills: allSkillsRes.value,
      replace: options.replace ?? false,
      dryRun: options.dryRun ?? false,
      recreateSetName: trimmed,
    });
    return ok(result);
  }

  async deleteNamespace(
    namespace: string,
    options: BatchDeleteOptions = {},
  ): Promise<Result<DeleteBatchResult, DomainError>> {
    const scopeOnlyOptions: ScopeTargetOptions = {
      scopeFilter: options.scopeFilter,
      workspaceRoots: options.workspaceRoots,
      includeNested: options.includeNested,
    };
    const [scopesResult, allInNamespace] = await Promise.all([
      this.listScopes(scopeOnlyOptions),
      this.discoverSkills({ ...scopeOnlyOptions, namespaceFilter: namespace }),
    ]);
    if (!scopesResult.ok) {
      return scopesResult;
    }
    if (!allInNamespace.ok) {
      return allInNamespace;
    }
    if (allInNamespace.value.length === 0) {
      return err({
        code: 'NamespaceNotFound',
        message: `No skills found matching namespace "${namespace}".`,
        details: { namespace },
      });
    }

    const matching =
      options.invocationFilter !== undefined
        ? allInNamespace.value.filter((skill) =>
            matchesInvocationFilter(skill, options.invocationFilter!),
          )
        : allInNamespace.value;

    const scopeMap = new Map(scopesResult.value.map((scope) => [scope.id, scope]));
    const items = matching
      .map((skill) => {
        const scope = scopeMap.get(skill.scopeId);
        return scope !== undefined ? { skill, scope } : null;
      })
      .filter((entry): entry is { skill: Skill; scope: Scope } => entry !== null);

    const result = await this.deleter.deleteSkills({
      items,
      dryRun: options.dryRun ?? false,
    });
    return ok(result);
  }

  async deleteSetSkills(
    setName: string,
    options: BatchDeleteOptions = {},
  ): Promise<Result<DeleteBatchResult, DomainError>> {
    const trimmed = setName.trim();
    const scopeOnlyOptions: ScopeTargetOptions = {
      scopeFilter: options.scopeFilter,
      workspaceRoots: options.workspaceRoots,
      includeNested: options.includeNested,
    };
    const [scopesResult, setsResult] = await Promise.all([
      this.listScopes(scopeOnlyOptions),
      this.listSets(scopeOnlyOptions),
    ]);
    if (!scopesResult.ok) {
      return scopesResult;
    }
    if (!setsResult.ok) {
      return setsResult;
    }
    if (!setsResult.value.some((set) => set.name === trimmed)) {
      return err({
        code: 'SetNotFound',
        message: `Skill set "${trimmed}" was not found.`,
        details: { setName: trimmed },
      });
    }

    const skillsResult = await this.discoverSkills({
      ...scopeOnlyOptions,
      setFilter: trimmed,
      ...(options.invocationFilter !== undefined
        ? { invocationFilter: options.invocationFilter }
        : {}),
    });
    if (!skillsResult.ok) {
      return skillsResult;
    }

    const scopeMap = new Map(scopesResult.value.map((scope) => [scope.id, scope]));
    const items = skillsResult.value
      .map((skill) => {
        const scope = scopeMap.get(skill.scopeId);
        return scope !== undefined ? { skill, scope } : null;
      })
      .filter((entry): entry is { skill: Skill; scope: Scope } => entry !== null);

    const result = await this.deleter.deleteSkills({
      items,
      dryRun: options.dryRun ?? false,
    });
    return ok(result);
  }

  async deleteScopeSkills(
    scopeFilter: string,
    options: Omit<BatchDeleteOptions, 'scopeFilter'> = {},
  ): Promise<Result<DeleteBatchResult, DomainError>> {
    const scopeOnlyOptions: ScopeTargetOptions = {
      scopeFilter,
      workspaceRoots: options.workspaceRoots,
      includeNested: options.includeNested,
    };
    const scopesResult = await this.listScopes(scopeOnlyOptions);
    if (!scopesResult.ok) {
      return scopesResult;
    }
    if (scopesResult.value.length === 0) {
      return err({
        code: 'ScopeNotFound',
        message: `Scope "${scopeFilter}" was not found.`,
        details: { scopeFilter },
      });
    }

    const skillsResult = await this.discoverSkills({
      ...scopeOnlyOptions,
      ...(options.invocationFilter !== undefined
        ? { invocationFilter: options.invocationFilter }
        : {}),
    });
    if (!skillsResult.ok) {
      return skillsResult;
    }

    const scopeMap = new Map(scopesResult.value.map((scope) => [scope.id, scope]));
    const items = skillsResult.value
      .map((skill) => {
        const scope = scopeMap.get(skill.scopeId);
        return scope !== undefined ? { skill, scope } : null;
      })
      .filter((entry): entry is { skill: Skill; scope: Scope } => entry !== null);

    const result = await this.deleter.deleteSkills({
      items,
      dryRun: options.dryRun ?? false,
    });
    return ok(result);
  }

  async listCustomScopes(): Promise<Result<readonly CustomScopeConfig[], DomainError>> {
    const configResult = await this.manifestStore.readUserConfig(this.userConfigPath);
    if (!configResult.ok) {
      return configResult;
    }
    return ok(configResult.value.customScopes);
  }

  async addCustomScope(
    name: string,
    dirPath: string,
  ): Promise<Result<CustomScopeConfig, DomainError>> {
    const trimmedName = name.trim();
    const trimmedPath = dirPath.trim();
    if (trimmedName.length === 0 || trimmedPath.length === 0) {
      return err({
        code: 'InvalidArgument',
        message: 'Custom scope name and path must be non-empty.',
      });
    }

    const configResult = await this.manifestStore.readUserConfig(this.userConfigPath);
    if (!configResult.ok) {
      return configResult;
    }

    const entry: CustomScopeConfig = {
      name: trimmedName,
      path: path.resolve(trimmedPath),
    };
    const remaining = configResult.value.customScopes.filter(
      (item) => item.name.toLowerCase() !== trimmedName.toLowerCase(),
    );

    await this.manifestStore.writeUserConfig(this.userConfigPath, {
      schemaVersion: 1,
      customScopes: [...remaining, entry],
    });

    return ok(entry);
  }

  async removeCustomScope(name: string): Promise<Result<{ readonly name: string }, DomainError>> {
    const trimmedName = name.trim();
    const configResult = await this.manifestStore.readUserConfig(this.userConfigPath);
    if (!configResult.ok) {
      return configResult;
    }

    const existing = configResult.value.customScopes.find(
      (item) => item.name.toLowerCase() === trimmedName.toLowerCase(),
    );
    if (existing === undefined) {
      return err({
        code: 'ScopeNotFound',
        message: `Custom scope "${trimmedName}" was not found.`,
        details: { name: trimmedName },
      });
    }

    const remaining = configResult.value.customScopes.filter(
      (item) => item.name.toLowerCase() !== trimmedName.toLowerCase(),
    );
    await this.manifestStore.writeUserConfig(this.userConfigPath, {
      schemaVersion: 1,
      customScopes: remaining,
    });

    return ok({ name: existing.name });
  }

  async applyGitIgnore(
    mode: GitIgnoreMode = 'gitignore',
    options: ScopeTargetOptions = {},
  ): Promise<Result<GitIgnoreResult, DomainError>> {
    const scopeResult = await this.resolvePrimaryScope(options);
    if (!scopeResult.ok) {
      return scopeResult;
    }
    const scope = scopeResult.value;
    const adapter = this.registry.get(scope.harnessId);
    if (adapter === undefined) {
      return err({
        code: 'ScopeNotFound',
        message: `Harness adapter "${scope.harnessId}" is not registered.`,
      });
    }

    const pattern =
      scope.kind === 'custom'
        ? path.basename(scope.disabledDir)
        : `${adapter.relativeContainerDir}/${adapter.disabledDirName}`;

    return this.gitIgnoreHelper.ensureIgnored({
      rootDir: scope.kind === 'custom' ? path.dirname(scope.activeDir) : scope.rootDir,
      pattern,
      mode,
    });
  }

  async getCompanionSkillStatus(
    skillName: string = SETUP_COMPANION_SKILL_NAME,
  ): Promise<CompanionSkillStatus> {
    const def = this.resolveBundledCompanionSkill(skillName);
    const activePath = path.join(this.homeDir, '.agents', 'skills', def.name, 'SKILL.md');
    const disabledRoot = path.join(this.homeDir, '.agents', 'skills-disabled');
    const defaultDisabledPath = path.join(disabledRoot, UNASSIGNED_NAMESPACE, def.name, 'SKILL.md');
    const activeExists = await this.fs.exists(activePath);
    let disabledPath = defaultDisabledPath;
    let disabledExists = !activeExists && (await this.fs.exists(defaultDisabledPath));
    if (!activeExists && !disabledExists && (await this.fs.exists(disabledRoot))) {
      const scanned = await this.scanDisabledSkillDirectory(disabledRoot, 'SKILL.md');
      const match = scanned.find((entry) => entry.name === def.name);
      if (match !== undefined) {
        disabledPath = path.join(match.physicalDir, 'SKILL.md');
        disabledExists = true;
      }
    }
    const installPath = disabledExists ? disabledPath : activePath;

    if (!activeExists && !disabledExists) {
      return {
        name: def.name,
        installed: false,
        upToDate: false,
        installedVersion: null,
        bundledVersion: def.version,
        installPath,
      };
    }

    let installedVersion: string | null = null;
    try {
      const content = await this.fs.readFile(installPath);
      installedVersion = extractCompanionSkillVersion(content);
    } catch {
      installedVersion = null;
    }

    return {
      name: def.name,
      installed: true,
      upToDate: installedVersion === def.version,
      installedVersion,
      bundledVersion: def.version,
      installPath,
    };
  }

  async getCompanionSkillStatuses(): Promise<readonly CompanionSkillStatus[]> {
    const statuses: CompanionSkillStatus[] = [];
    for (const def of BUNDLED_COMPANION_SKILLS) {
      statuses.push(await this.getCompanionSkillStatus(def.name));
    }
    return statuses;
  }

  async installCompanionSkill(
    skillName: string = SETUP_COMPANION_SKILL_NAME,
  ): Promise<CompanionSkillInstallResult> {
    const def = this.resolveBundledCompanionSkill(skillName);
    const before = await this.getCompanionSkillStatus(def.name);
    if (before.installed && before.upToDate) {
      return { action: 'up-to-date', status: before };
    }

    await this.fs.writeFile(before.installPath, def.renderMarkdown());
    const after = await this.getCompanionSkillStatus(def.name);
    return {
      action: before.installed ? 'updated' : 'installed',
      status: after,
    };
  }

  async installAllCompanionSkills(): Promise<readonly CompanionSkillInstallResult[]> {
    const results: CompanionSkillInstallResult[] = [];
    for (const def of BUNDLED_COMPANION_SKILLS) {
      results.push(await this.installCompanionSkill(def.name));
    }
    return results;
  }

  private resolveBundledCompanionSkill(skillName: string): BundledCompanionSkillDefinition {
    return (
      BUNDLED_COMPANION_SKILLS.find((item) => item.name === skillName) ??
      BUNDLED_COMPANION_SKILLS[0]!
    );
  }

  async resolveWorkspaceDocPresence(
    patterns: readonly string[],
    options: DiscoverOptions = {},
  ): Promise<Readonly<Record<string, WorkspaceDocPresence>>> {
    const workspaceRoots =
      options.workspaceRoots !== undefined
        ? options.workspaceRoots.map((root) => path.resolve(root))
        : [this.cwd];
    return this.workspaceDocResolver.resolve(patterns, workspaceRoots, options.signal);
  }

  async getExplanationStatus(
    options: DiscoverOptions = {},
  ): Promise<Result<readonly ExplanationStatusEntry[], DomainError>> {
    const [scopesResult, skillsResult] = await Promise.all([
      this.listScopes(options),
      this.discoverSkills(options),
    ]);
    if (!scopesResult.ok) {
      return scopesResult;
    }
    if (!skillsResult.ok) {
      return skillsResult;
    }

    const scopeMap = new Map(scopesResult.value.map((s) => [s.id, s]));
    const entries: ExplanationStatusEntry[] = skillsResult.value.map((skill) => ({
      skillName: skill.name,
      qualifiedId: skill.qualifiedId,
      scopeId: skill.scopeId,
      scopeLabel: skill.scopeLabel,
      namespace: skill.namespace,
      status: skill.explanationStatus,
      contentHash: skill.contentHash,
      skillFilePath: skill.skillFilePath,
      explanationsPath: scopeMap.get(skill.scopeId)?.explanationsPath ?? '',
    }));

    return ok(entries);
  }

  async getSkillExplanation(
    skillIdentifier: string,
    options: ScopeTargetOptions = {},
  ): Promise<Result<Skill, DomainError>> {
    const located = await this.locateSkillAndScope(skillIdentifier, options);
    if (!located.ok) {
      return located;
    }
    return ok(located.value.skill);
  }

  async getNamespaceGuide(
    namespaceQuery: string,
    options: ScopeTargetOptions = {},
  ): Promise<Result<NamespaceGuideResult, DomainError>> {
    const [scopesResult, skillsResult] = await Promise.all([
      this.listScopes(options),
      this.discoverSkills({ ...options, namespaceFilter: namespaceQuery }),
    ]);
    if (!scopesResult.ok) {
      return scopesResult;
    }
    if (!skillsResult.ok) {
      return skillsResult;
    }
    if (skillsResult.value.length === 0) {
      return err({
        code: 'NamespaceNotFound',
        message: `No skills found matching namespace "${namespaceQuery}".`,
        details: { namespace: namespaceQuery },
      });
    }

    const canonicalNamespace = skillsResult.value[0]?.namespace ?? namespaceQuery;
    let foundGuide: NamespaceGuide | null = null;
    for (const scope of scopesResult.value) {
      const { document } = await this.explanationStore.readResilient(scope.explanationsPath);
      const exact = document.namespaces[canonicalNamespace];
      if (exact !== undefined) {
        foundGuide = exact;
        break;
      }
      for (const [nsKey, candidate] of Object.entries(document.namespaces)) {
        if (matchesNamespace(nsKey, namespaceQuery)) {
          foundGuide = candidate;
          break;
        }
      }
      if (foundGuide !== null) {
        break;
      }
    }

    return ok({
      namespace: canonicalNamespace,
      guide: foundGuide,
      skills: skillsResult.value,
    });
  }

  async getNamespaceGuides(
    options: ScopeTargetOptions = {},
  ): Promise<Result<Readonly<Record<string, NamespaceGuide>>, DomainError>> {
    const scopesResult = await this.listScopes(options);
    if (!scopesResult.ok) {
      return scopesResult;
    }

    const guides: Record<string, NamespaceGuide> = {};
    for (const scope of scopesResult.value) {
      const { document } = await this.explanationStore.readResilient(scope.explanationsPath);
      for (const [nsKey, guide] of Object.entries(document.namespaces)) {
        if (guides[nsKey] === undefined) {
          guides[nsKey] = guide;
        }
      }
    }
    return ok(guides);
  }

  async validateExplanations(
    options: ScopeTargetOptions = {},
  ): Promise<Result<readonly ValidateExplanationsResult[], DomainError>> {
    const scopesResult = await this.listScopes(options);
    if (!scopesResult.ok) {
      return scopesResult;
    }

    const results: ValidateExplanationsResult[] = [];
    for (const scope of scopesResult.value) {
      const check = await this.explanationStore.validateAndFormat(scope.explanationsPath);
      results.push({
        scopeId: scope.id,
        scopeLabel: scope.label,
        explanationsPath: scope.explanationsPath,
        exists: check.exists,
        valid: check.valid,
        errors: check.errors,
        formatted: check.formatted,
      });
    }

    return ok(results);
  }

  async getGraphStatus(
    options: DiscoverOptions = {},
  ): Promise<Result<readonly GraphStatusEntry[], DomainError>> {
    const [scopesResult, skillsResult] = await Promise.all([
      this.listScopes(options),
      this.discoverSkills(options),
    ]);
    if (!scopesResult.ok) {
      return scopesResult;
    }
    if (!skillsResult.ok) {
      return skillsResult;
    }

    const scopeMap = new Map(scopesResult.value.map((scope) => [scope.id, scope]));
    const graphDocsByScope = new Map<string, Readonly<Record<string, NamespaceSkillGraph>>>();
    for (const scope of scopesResult.value) {
      const { document } = await this.graphStore.readResilient(scope.graphsPath);
      graphDocsByScope.set(scope.id, document.namespaces);
    }

    const grouped = new Map<string, { scope: Scope; namespace: string; skills: Skill[] }>();
    for (const skill of skillsResult.value) {
      if (skill.namespace === null) {
        continue;
      }
      const scope = scopeMap.get(skill.scopeId);
      if (scope === undefined) {
        continue;
      }
      const key = `${scope.id}\0${skill.namespace}`;
      const existing = grouped.get(key);
      if (existing !== undefined) {
        // Deduplicate same-namespace duplicates by skill name (prefer active copy)
        const existingIdx = existing.skills.findIndex((s) => s.name === skill.name);
        if (existingIdx === -1) {
          existing.skills.push(skill);
        } else if (skill.physicalState === 'active') {
          existing.skills[existingIdx] = skill;
        }
      } else {
        grouped.set(key, { scope, namespace: skill.namespace, skills: [skill] });
      }
    }

    const entries: GraphStatusEntry[] = [];
    for (const { scope, namespace, skills } of grouped.values()) {
      const sourceHash = computeNamespaceGraphHash(skills);
      const stored = graphDocsByScope.get(scope.id)?.[namespace] ?? null;
      const status: ExplanationStatus =
        stored === null ? 'missing' : stored.sourceHash === sourceHash ? 'fresh' : 'stale';

      entries.push({
        namespace,
        scopeId: scope.id,
        scopeLabel: scope.label,
        status,
        sourceHash,
        skillCount: skills.length,
        graphsPath: scope.graphsPath,
        skills: skills.map((s) => ({
          skillName: s.name,
          scopeId: s.scopeId,
          status: s.status,
          invocationMode: s.invocationMode,
          contentHash: s.contentHash,
          skillFilePath: s.skillFilePath,
        })),
      });
    }

    entries.sort((a, b) => {
      const scopeCmp = a.scopeLabel.localeCompare(b.scopeLabel);
      if (scopeCmp !== 0) {
        return scopeCmp;
      }
      return a.namespace.localeCompare(b.namespace);
    });

    return ok(entries);
  }

  async getNamespaceGraph(
    namespaceQuery: string,
    options: ScopeTargetOptions = {},
  ): Promise<Result<NamespaceGraphResult, DomainError>> {
    const [scopesResult, skillsResult] = await Promise.all([
      this.listScopes(options),
      this.discoverSkills({ ...options, namespaceFilter: namespaceQuery }),
    ]);
    if (!scopesResult.ok) {
      return scopesResult;
    }
    if (!skillsResult.ok) {
      return skillsResult;
    }
    if (skillsResult.value.length === 0) {
      return err({
        code: 'NamespaceNotFound',
        message: `No skills found matching namespace "${namespaceQuery}".`,
        details: { namespace: namespaceQuery },
      });
    }

    const canonicalNamespace = skillsResult.value[0]?.namespace ?? namespaceQuery;
    const primaryScopeId = skillsResult.value[0]?.scopeId;
    const primaryScope = scopesResult.value.find((s) => s.id === primaryScopeId);

    let foundGraph: NamespaceSkillGraph | null = null;
    let foundScope: Scope | null = null;
    let graphsPath = primaryScope?.graphsPath ?? '';

    for (const scope of scopesResult.value) {
      const { document } = await this.graphStore.readResilient(scope.graphsPath);
      const exact = document.namespaces[canonicalNamespace];
      if (exact !== undefined) {
        foundGraph = exact;
        foundScope = scope;
        graphsPath = scope.graphsPath;
        break;
      }
      for (const [nsKey, candidate] of Object.entries(document.namespaces)) {
        if (matchesNamespace(nsKey, namespaceQuery)) {
          foundGraph = candidate;
          foundScope = scope;
          graphsPath = scope.graphsPath;
          break;
        }
      }
      if (foundGraph !== null) {
        break;
      }
    }

    const hashScopeId = foundScope?.id ?? primaryScopeId;
    const scopedRaw =
      hashScopeId !== undefined
        ? skillsResult.value.filter((s) => s.scopeId === hashScopeId)
        : skillsResult.value;
    const dedupedByName = new Map<string, Skill>();
    for (const skill of scopedRaw.length > 0 ? scopedRaw : skillsResult.value) {
      const existing = dedupedByName.get(skill.name);
      if (existing === undefined || skill.physicalState === 'active') {
        dedupedByName.set(skill.name, skill);
      }
    }
    const sourceHash = computeNamespaceGraphHash([...dedupedByName.values()]);

    const status: ExplanationStatus =
      foundGraph === null ? 'missing' : foundGraph.sourceHash === sourceHash ? 'fresh' : 'stale';

    return ok({
      namespace: canonicalNamespace,
      status,
      sourceHash,
      graphsPath,
      graph: foundGraph,
      skills: skillsResult.value,
    });
  }

  async validateGraphs(
    options: ScopeTargetOptions = {},
  ): Promise<Result<readonly ValidateGraphsResult[], DomainError>> {
    const scopesResult = await this.listScopes(options);
    if (!scopesResult.ok) {
      return scopesResult;
    }

    const results: ValidateGraphsResult[] = [];
    for (const scope of scopesResult.value) {
      const check = await this.graphStore.validateAndFormat(scope.graphsPath);
      results.push({
        scopeId: scope.id,
        scopeLabel: scope.label,
        graphsPath: scope.graphsPath,
        exists: check.exists,
        valid: check.valid,
        errors: check.errors,
        formatted: check.formatted,
      });
    }

    return ok(results);
  }

  private async resolveCopyGroup(
    scope: Scope,
    copies: readonly Skill[],
    keep: ConflictResolution,
    dryRun: boolean,
  ): Promise<Result<ResolveOutcome, DomainError>> {
    const skillName = copies[0]!.name;
    let winner: Skill | undefined;
    let tieWarning: string | undefined;

    if (keep === 'active') {
      winner = copies.find((c) => c.physicalState === 'active');
    } else if (keep === 'disabled') {
      const disabledCopies = copies.filter((c) => c.physicalState === 'disabled');
      if (disabledCopies.length === 1) {
        winner = disabledCopies[0];
      } else if (disabledCopies.length > 1) {
        return err({
          code: 'AmbiguousSkill',
          message: `Multiple disabled copies exist for "${skillName}" (${disabledCopies.map((c) => c.qualifiedId).join(', ')}). Specify --keep <namespace>, newer, or older.`,
        });
      }
    } else if (keep === 'newer' || keep === 'older') {
      const sorted = [...copies].sort((a, b) => {
        const diff =
          keep === 'newer' ? b.modifiedAtMs - a.modifiedAtMs : a.modifiedAtMs - b.modifiedAtMs;
        if (diff !== 0) {
          return diff;
        }
        return a.physicalState === 'active' ? -1 : 1;
      });
      if (sorted.length >= 2 && sorted[0]!.modifiedAtMs === sorted[1]!.modifiedAtMs) {
        tieWarning = `Modified timestamps for "${skillName}" are equal; kept ${sorted[0]!.qualifiedId} (${sorted[0]!.physicalState}).`;
      }
      winner = sorted[0];
    } else {
      const normalizedTarget = normalizeNamespace(keep);
      const matching = copies.filter(
        (c) =>
          c.qualifiedId === keep ||
          (normalizedTarget !== null && matchesNamespace(c.namespace, normalizedTarget)),
      );
      if (matching.length > 1) {
        return err({
          code: 'AmbiguousSkill',
          message: `Multiple copies match --keep "${keep}" for "${skillName}" (${matching.map((c) => `${c.qualifiedId} (${c.physicalState})`).join(', ')}). Specify --keep newer, older, active, or disabled.`,
        });
      }
      winner = matching[0];
    }

    if (winner === undefined) {
      return err({
        code: 'InvalidArgument',
        message: `Could not match --keep "${keep}" against copies of "${skillName}" (${copies.map((c) => c.qualifiedId).join(', ')}).`,
      });
    }

    const losers = copies.filter((c) => c.skillFilePath !== winner!.skillFilePath);
    const removedPaths: string[] = [];
    const pruneWarnings: string[] = [];

    for (const loser of losers) {
      const targetPath = loser.physicalState === 'active' ? loser.activePath : loser.disabledPath;
      const stat = await this.fs.lstat(targetPath);
      if (stat === null) {
        continue;
      }
      removedPaths.push(targetPath);
      if (!dryRun) {
        if (this.deleteEntry !== undefined) {
          await this.deleteEntry(targetPath, { isSymbolicLink: stat.isSymbolicLink });
        } else if (stat.isSymbolicLink) {
          await this.fs.rm(targetPath, { recursive: false, force: true });
        } else {
          await this.fs.rm(targetPath, { recursive: true, force: true });
        }
        if (loser.physicalState === 'disabled') {
          await pruneEmptyParentDirs(this.fs, targetPath, scope.disabledDir);
        } else {
          await this.clearActiveProvenance(scope, loser.name);
        }
      }
    }

    if (!dryRun) {
      const loserUniqueIds = new Set(
        losers.map((l) => l.qualifiedId).filter((id) => id !== winner!.qualifiedId),
      );
      if (loserUniqueIds.size > 0) {
        await this.explanationStore.pruneSkills(
          scope.explanationsPath,
          loserUniqueIds,
          pruneWarnings,
        );

        const deletedNamesByNamespace = new Map<string, Set<string>>();
        for (const loser of losers) {
          if (loser.qualifiedId !== winner!.qualifiedId && loser.namespace !== null) {
            const set = deletedNamesByNamespace.get(loser.namespace) ?? new Set<string>();
            set.add(loser.name);
            deletedNamesByNamespace.set(loser.namespace, set);
          }
        }
        if (deletedNamesByNamespace.size > 0) {
          await this.graphStore.pruneSkills(
            scope.graphsPath,
            new Set<string>(),
            pruneWarnings,
            deletedNamesByNamespace,
          );
        }

        if (await this.fs.exists(scope.manifestPath)) {
          const manifestRes = await this.manifestStore.readManifest(scope.manifestPath);
          if (manifestRes.ok) {
            let manifestChanged = false;
            const nextSets: Record<string, string[]> = {};
            for (const [setName, members] of Object.entries(manifestRes.value.sets)) {
              const filtered = members.filter((m) => !loserUniqueIds.has(m));
              if (filtered.length !== members.length) {
                manifestChanged = true;
              }
              nextSets[setName] = filtered;
            }
            if (manifestChanged) {
              await this.manifestStore.writeManifest(scope.manifestPath, {
                ...manifestRes.value,
                sets: nextSets,
              });
            }
          } else {
            pruneWarnings.push(
              `Could not prune manifest sets at ${scope.manifestPath}: ${manifestRes.error.message}`,
            );
          }
        }
      }
    }

    const keptPath = winner.physicalState === 'active' ? winner.activePath : winner.disabledPath;
    return ok({
      skillName,
      scopeId: scope.id,
      scopeLabel: scope.label,
      keptQualifiedId: winner.qualifiedId,
      keptPath,
      removedPaths,
      action: removedPaths.length > 0 ? 'resolved' : 'skipped',
      ...(tieWarning !== undefined ? { reason: tieWarning } : {}),
      ...(pruneWarnings.length > 0 ? { warnings: pruneWarnings } : {}),
    });
  }

  private async toggleNamespace(
    namespace: string,
    mode: 'enable' | 'disable',
    options: BatchToggleOptions,
  ): Promise<Result<ToggleBatchResult, DomainError>> {
    const scopeOnlyOptions: ScopeTargetOptions = {
      scopeFilter: options.scopeFilter,
      workspaceRoots: options.workspaceRoots,
      includeNested: options.includeNested,
    };
    const allInNamespace = await this.discoverSkills({
      ...scopeOnlyOptions,
      namespaceFilter: namespace,
    });
    if (!allInNamespace.ok) {
      return allInNamespace;
    }
    if (allInNamespace.value.length === 0) {
      return err({
        code: 'NamespaceNotFound',
        message: `No skills found matching namespace "${namespace}".`,
        details: { namespace },
      });
    }
    const matching =
      options.invocationFilter !== undefined
        ? allInNamespace.value.filter((skill) =>
            matchesInvocationFilter(skill, options.invocationFilter!),
          )
        : allInNamespace.value;

    return this.executeBatchToggle(matching, mode, options);
  }

  private async toggleSet(
    setName: string,
    mode: 'enable' | 'disable',
    options: BatchToggleOptions,
  ): Promise<Result<ToggleBatchResult, DomainError>> {
    const trimmed = setName.trim();
    const setsResult = await this.listSets(options);
    if (!setsResult.ok) {
      return setsResult;
    }

    const matchingSets = setsResult.value.filter((set) => set.name === trimmed);
    if (matchingSets.length === 0) {
      return err({
        code: 'SetNotFound',
        message: `Skill set "${trimmed}" was not found.`,
        details: { setName: trimmed },
      });
    }

    const skillsResult = await this.discoverSkills({
      ...options,
      setFilter: trimmed,
    });
    if (!skillsResult.ok) {
      return skillsResult;
    }

    return this.executeBatchToggle(skillsResult.value, mode, options);
  }

  private async executeBatchToggle(
    targets: readonly Skill[],
    mode: 'enable' | 'disable',
    options: BatchToggleOptions,
  ): Promise<Result<ToggleBatchResult, DomainError>> {
    const scopesResult = await this.listScopes(options);
    if (!scopesResult.ok) {
      return scopesResult;
    }
    const scopeMap = new Map(scopesResult.value.map((s) => [s.id, s]));

    if (mode === 'disable') {
      const succeeded: ToggleOutcome[] = [];
      const skipped: ToggleOutcome[] = [];
      const conflicts: ToggleOutcome[] = [];
      const warnings: string[] = [];

      const reportedSameNsConflict = new Set<string>();
      for (const skill of targets) {
        const scope = scopeMap.get(skill.scopeId);
        if (scope === undefined) {
          continue;
        }
        const dupKey = `${skill.scopeId}\0${skill.qualifiedId}`;
        if (
          skill.physicalState === 'disabled' &&
          skill.conflictKind === 'same-namespace' &&
          reportedSameNsConflict.has(dupKey)
        ) {
          continue;
        }
        const disableResult = await this.toggler.disableSkill(skill);
        if (disableResult.ok) {
          if (disableResult.value.action === 'skipped') {
            skipped.push(disableResult.value);
          } else {
            await this.clearActiveProvenance(scope, skill.name);
            succeeded.push(disableResult.value);
          }
        } else if (
          disableResult.error.code === 'SkillConflict' ||
          disableResult.error.code === 'SameNamespaceDuplicate'
        ) {
          reportedSameNsConflict.add(dupKey);
          conflicts.push({
            skillName: skill.name,
            qualifiedId: skill.qualifiedId,
            scopeId: skill.scopeId,
            action: 'conflict',
            reason: disableResult.error.message,
          });
          warnings.push(disableResult.error.message);
        } else {
          skipped.push({
            skillName: skill.name,
            qualifiedId: skill.qualifiedId,
            scopeId: skill.scopeId,
            action: 'skipped',
            reason: disableResult.error.message,
          });
        }
      }
      return ok({ succeeded, skipped, conflicts, warnings });
    }

    // Batch enable with conflict strategy
    const strategy: BatchConflictStrategy = options.conflictStrategy ?? 'prefer-target';
    const decisions = options.conflictDecisions ?? {};
    const allSkillsRes = await this.discoverSkills({
      workspaceRoots: options.workspaceRoots,
      includeNested: options.includeNested,
      scopeFilter: options.scopeFilter,
    });
    if (!allSkillsRes.ok) {
      return allSkillsRes;
    }

    const targetsByScopeAndName = new Map<string, Skill[]>();
    for (const target of targets) {
      const key = `${target.scopeId}\0${target.name}`;
      const list = targetsByScopeAndName.get(key) ?? [];
      list.push(target);
      targetsByScopeAndName.set(key, list);
    }

    const succeeded: ToggleOutcome[] = [];
    const skipped: ToggleOutcome[] = [];
    const conflicts: ToggleOutcome[] = [];
    const warnings: string[] = [];

    for (const [groupKey, groupTargets] of targetsByScopeAndName.entries()) {
      const [scopeId, skillName] = groupKey.split('\0') as [string, string];
      const scope = scopeMap.get(scopeId);
      if (scope === undefined) {
        continue;
      }

      const allCopiesForName = allSkillsRes.value.filter(
        (s) => s.scopeId === scopeId && s.name === skillName,
      );
      const activeCopy = allCopiesForName.find((s) => s.physicalState === 'active');

      // Case 1: per-skill-decisions explicitly provided (VS Code / TUI / interactive TTY CLI)
      const scopedDecision = decisions[groupKey] ?? decisions[skillName];
      if (strategy === 'per-skill-decisions' && scopedDecision !== undefined) {
        if (scopedDecision === 'skip') {
          skipped.push({
            skillName,
            qualifiedId: groupTargets[0]!.qualifiedId,
            scopeId,
            action: 'skipped',
            reason: 'Skipped by user conflict choice',
          });
          continue;
        }
        const chosenCopy = allCopiesForName.find((s) => s.qualifiedId === scopedDecision);
        if (chosenCopy === undefined) {
          skipped.push({
            skillName,
            qualifiedId: scopedDecision,
            scopeId,
            action: 'skipped',
            reason: `Chosen skill "${scopedDecision}" not found.`,
          });
          continue;
        }
        await this.applyBatchEnableCopy({
          scope,
          target: chosenCopy,
          activeCopy,
          succeeded,
          skipped,
          conflicts,
          warnings,
        });
        continue;
      }

      // Case 2a: Same-namespace duplicate inside this target group (active + disabled for same qualifiedId)
      const uniqueTargetQualifiedIds = new Set(groupTargets.map((t) => t.qualifiedId));
      const isSameNamespaceDuplicate =
        uniqueTargetQualifiedIds.size === 1 &&
        groupTargets.some((t) => t.conflictKind === 'same-namespace');
      if (isSameNamespaceDuplicate) {
        const sample = groupTargets[0]!;
        const reason = `Same-namespace duplicate conflict for "${sample.qualifiedId}" in ${sample.scopeLabel}: exists in both active and disabled directories. Run "skillbase resolve ${sample.name} --keep newer|older|active|disabled".`;
        conflicts.push({
          skillName,
          qualifiedId: sample.qualifiedId,
          scopeId,
          action: 'conflict',
          reason,
        });
        warnings.push(reason);
        continue;
      }

      // Case 2b: Intra-batch tie (e.g., Skill Set contains 2 different namespaces for same name)
      // OR --skip-conflicts on any conflicted skill -> disable active copy so 0 remain active + warn!
      const isIntraBatchTie = uniqueTargetQualifiedIds.size > 1;
      const hasExternalConflict = allCopiesForName.length > 1;

      if (isIntraBatchTie || (strategy === 'skip-conflicts' && hasExternalConflict)) {
        const disabledPeers: string[] = [];
        if (activeCopy !== undefined) {
          const disableResult = await this.toggler.disableSkill(activeCopy);
          if (disableResult.ok && disableResult.value.action === 'disabled') {
            await this.clearActiveProvenance(scope, activeCopy.name);
            disabledPeers.push(activeCopy.qualifiedId);
          } else if (!disableResult.ok) {
            warnings.push(disableResult.error.message);
          }
        }
        const candidates = [...new Set(allCopiesForName.map((c) => c.qualifiedId))].sort();
        const reason = isIntraBatchTie
          ? `Ambiguous conflict for "${skillName}" in batch (${candidates.join(', ')}); disabled conflicting copies so you can choose explicitly.`
          : `Skipped conflicted skill "${skillName}" (${candidates.join(', ')}); disabled active copy so you can choose explicitly.`;
        conflicts.push({
          skillName,
          qualifiedId: groupTargets[0]!.qualifiedId,
          scopeId,
          action: 'conflict',
          reason,
          disabledPeers,
        });
        warnings.push(reason);
        continue;
      }

      // Case 3: Single unambiguous target in this batch -> prefer-target (swap active rival if cross-namespace)
      await this.applyBatchEnableCopy({
        scope,
        target: groupTargets[0]!,
        activeCopy,
        succeeded,
        skipped,
        conflicts,
        warnings,
      });
    }

    return ok({ succeeded, skipped, conflicts, warnings });
  }

  private async applyBatchEnableCopy(params: {
    readonly scope: Scope;
    readonly target: Skill;
    readonly activeCopy: Skill | undefined;
    readonly succeeded: ToggleOutcome[];
    readonly skipped: ToggleOutcome[];
    readonly conflicts: ToggleOutcome[];
    readonly warnings: string[];
  }): Promise<void> {
    const { scope, target, activeCopy, succeeded, skipped, conflicts, warnings } = params;
    const rival =
      activeCopy !== undefined && activeCopy.skillFilePath !== target.skillFilePath
        ? activeCopy
        : undefined;
    const enableResult = await this.toggler.enableSkill(target, scope.disabledDir, rival);
    if (enableResult.ok) {
      if (enableResult.value.action === 'enabled') {
        await this.recordActiveProvenance(scope, target.name, target.namespace, target.contentHash);
        succeeded.push(enableResult.value);
        if (enableResult.value.swappedFrom !== undefined) {
          warnings.push(
            `Swapped ${target.name}: enabled ${target.qualifiedId}, disabled ${enableResult.value.swappedFrom}.`,
          );
        }
      } else {
        skipped.push(enableResult.value);
      }
    } else if (
      enableResult.error.code === 'SkillConflict' ||
      enableResult.error.code === 'SameNamespaceDuplicate'
    ) {
      conflicts.push({
        skillName: target.name,
        qualifiedId: target.qualifiedId,
        scopeId: target.scopeId,
        action: 'conflict',
        reason: enableResult.error.message,
      });
      warnings.push(enableResult.error.message);
    } else {
      skipped.push({
        skillName: target.name,
        qualifiedId: target.qualifiedId,
        scopeId: target.scopeId,
        action: 'skipped',
        reason: enableResult.error.message,
      });
    }
  }

  private async recordActiveProvenance(
    scope: Scope,
    skillName: string,
    namespace: string | null,
    contentHash: string,
  ): Promise<void> {
    const manifestResult = await this.manifestStore.readManifest(scope.manifestPath);
    if (!manifestResult.ok) {
      return;
    }
    const entry: ActiveProvenanceEntry = {
      namespace: namespace ?? UNASSIGNED_NAMESPACE,
      contentHash,
    };
    const nextNamespaces = { ...manifestResult.value.namespaces };
    if (nextNamespaces[skillName] !== undefined && nextNamespaces[skillName] !== entry.namespace) {
      delete nextNamespaces[skillName];
    }
    const updated: Manifest = {
      ...manifestResult.value,
      namespaces: nextNamespaces,
      activeProvenance: {
        ...manifestResult.value.activeProvenance,
        [skillName]: entry,
      },
    };
    await this.manifestStore.writeManifest(scope.manifestPath, updated);
  }

  private async clearActiveProvenance(scope: Scope, skillName: string): Promise<void> {
    if (!(await this.fs.exists(scope.manifestPath))) {
      return;
    }
    const manifestResult = await this.manifestStore.readManifest(scope.manifestPath);
    if (!manifestResult.ok) {
      return;
    }
    const hasActiveProv = manifestResult.value.activeProvenance[skillName] !== undefined;
    const hasManualNs = manifestResult.value.namespaces[skillName] !== undefined;
    if (!hasActiveProv && !hasManualNs) {
      return;
    }
    const nextActiveProvenance = { ...manifestResult.value.activeProvenance };
    delete nextActiveProvenance[skillName];
    const nextNamespaces = { ...manifestResult.value.namespaces };
    delete nextNamespaces[skillName];
    await this.manifestStore.writeManifest(scope.manifestPath, {
      ...manifestResult.value,
      namespaces: nextNamespaces,
      activeProvenance: nextActiveProvenance,
    });
  }

  private rewriteSetMemberId(manifest: Manifest, oldId: string, newId: string): Manifest {
    if (oldId === newId) {
      return manifest;
    }
    let changed = false;
    const nextSets: Record<string, string[]> = {};
    for (const [setName, members] of Object.entries(manifest.sets)) {
      if (members.includes(oldId)) {
        changed = true;
        nextSets[setName] = [...new Set(members.map((m) => (m === oldId ? newId : m)))].sort(
          (a, b) => a.localeCompare(b),
        );
      } else {
        nextSets[setName] = [...members];
      }
    }
    if (!changed) {
      return manifest;
    }
    return { ...manifest, sets: nextSets };
  }

  private async resolvePrimaryScope(
    options: ScopeTargetOptions,
  ): Promise<Result<Scope, DomainError>> {
    const scopesResult = await this.listScopes(options);
    if (!scopesResult.ok) {
      return scopesResult;
    }
    if (scopesResult.value.length === 0) {
      return err({
        code: 'ScopeNotFound',
        message:
          options.scopeFilter !== undefined
            ? `Scope "${options.scopeFilter}" was not found.`
            : 'No scopes available.',
      });
    }
    return ok(scopesResult.value[0]!);
  }

  protected async locateSkillAndScope(
    skillIdentifier: string,
    options: ScopeTargetOptions = {},
  ): Promise<Result<{ readonly skill: Skill; readonly scope: Scope }, DomainError>> {
    const scopesResult = await this.listScopes(options);
    if (!scopesResult.ok) {
      return scopesResult;
    }
    if (options.scopeFilter !== undefined && scopesResult.value.length === 0) {
      return err({
        code: 'ScopeNotFound',
        message: `Scope "${options.scopeFilter}" was not found.`,
        details: { scopeFilter: options.scopeFilter },
      });
    }

    const skillsResult = await this.discoverSkills({
      workspaceRoots: options.workspaceRoots,
      includeNested: options.includeNested,
      scopeFilter: options.scopeFilter,
    });
    if (!skillsResult.ok) {
      return skillsResult;
    }

    const parsed = parseQualifiedSkillId(skillIdentifier);
    let matches = skillsResult.value.filter((skill) => {
      if (parsed !== null) {
        const expectedNs = parsed.namespace === UNASSIGNED_NAMESPACE ? null : parsed.namespace;
        const nsMatches =
          expectedNs === null
            ? skill.namespace === null
            : skill.namespace !== null &&
              skill.namespace.toLowerCase() === expectedNs.toLowerCase();
        return skill.name === parsed.skillName && nsMatches;
      }
      if (skill.name !== skillIdentifier) {
        return false;
      }
      if (
        options.namespaceFilter !== undefined &&
        !matchesNamespace(skill.namespace, options.namespaceFilter)
      ) {
        return false;
      }
      return true;
    });

    if (options.physicalState !== undefined) {
      matches = matches.filter((skill) => skill.physicalState === options.physicalState);
    }

    if (matches.length === 0) {
      return err({
        code: 'SkillNotFound',
        message: `Skill "${skillIdentifier}" was not found.`,
        details: { skillName: skillIdentifier },
      });
    }

    // Group by primary matched scope (preserving prior behavior where first scope wins if same skill exists across scopes)
    const primaryScopeId = matches[0]!.scopeId;
    const inPrimaryScope = matches.filter((m) => m.scopeId === primaryScopeId);
    if (inPrimaryScope.length > 1) {
      const uniqueQualifiedIds = new Set(inPrimaryScope.map((m) => m.qualifiedId));
      if (uniqueQualifiedIds.size === 1) {
        const sample = inPrimaryScope[0]!;
        return err({
          code: 'SameNamespaceDuplicate',
          message: `Same-namespace duplicate conflict for "${sample.qualifiedId}" in ${sample.scopeLabel}: exists in both active and disabled directories. Run "skillbase resolve ${sample.name} --keep newer|older|active|disabled".`,
          details: {
            skillName: sample.name,
            qualifiedId: sample.qualifiedId,
            scopeId: sample.scopeId,
          },
        });
      }
      const optionsList = inPrimaryScope
        .map((m) => `${m.qualifiedId} (${m.physicalState})`)
        .join(', ');
      return err({
        code: 'AmbiguousSkill',
        message: `Skill "${skillIdentifier}" matches multiple copies in ${inPrimaryScope[0]!.scopeLabel}: ${optionsList}. Specify <namespace>/<skill-name> or --namespace.`,
        details: { skillName: skillIdentifier },
      });
    }

    const match = inPrimaryScope[0]!;
    const scope = scopesResult.value.find((candidate) => candidate.id === match.scopeId);
    if (scope === undefined) {
      return err({
        code: 'ScopeNotFound',
        message: `Scope "${match.scopeId}" was not found.`,
      });
    }

    return ok({ skill: match, scope });
  }

  protected matchesScopeFilter(scope: Scope, filter: string): boolean {
    const normalized = filter.trim().toLowerCase();
    return (
      scope.kind.toLowerCase() === normalized ||
      scope.label.toLowerCase() === normalized ||
      scope.id.toLowerCase() === normalized ||
      (scope.kind === 'custom' && scope.label.toLowerCase() === `custom:${normalized}`) ||
      (scope.kind === 'nested' && scope.label.toLowerCase() === `nested:${normalized}`) ||
      path.resolve(scope.rootDir).toLowerCase() === path.resolve(filter).toLowerCase()
    );
  }

  private async readLockfiles(
    scope: Scope,
    adapter: HarnessAdapter,
  ): Promise<Readonly<Record<string, LockfileEntry>>> {
    const merged: Record<string, LockfileEntry> = {};
    for (const lockfilePath of scope.lockfilePaths) {
      if (!(await this.fs.exists(lockfilePath))) {
        continue;
      }
      try {
        const content = await this.fs.readFile(lockfilePath);
        const parsed = adapter.parseLockfile(content);
        for (const [skillName, entry] of Object.entries(parsed)) {
          if (merged[skillName] === undefined) {
            merged[skillName] = entry;
          }
        }
      } catch {
        continue;
      }
    }
    return merged;
  }

  private async scanScope(
    scope: Scope,
    adapter: HarnessAdapter,
    signal?: AbortSignal,
  ): Promise<Result<Skill[], DomainError>> {
    const manifestResult = await this.manifestStore.readManifest(scope.manifestPath);
    if (!manifestResult.ok) {
      return manifestResult;
    }
    const manifest = manifestResult.value;
    const { document: explanationsDoc } = await this.explanationStore.readResilient(
      scope.explanationsPath,
    );
    const lockfileEntries = await this.readLockfiles(scope, adapter);

    const activeCopies = await this.scanActiveSkillDirectory(
      scope.activeDir,
      adapter.skillFileName,
    );
    const disabledCopies = await this.scanDisabledSkillDirectory(
      scope.disabledDir,
      adapter.skillFileName,
      signal,
    );
    const allCopies = [...activeCopies, ...disabledCopies];

    interface RawSkillRecord {
      readonly copy: ScannedPhysicalCopy;
      readonly namespace: string | null;
      readonly namespaceSource: NamespaceSource;
      readonly qualifiedId: string;
      readonly frontmatter: SkillFrontmatter;
      readonly disableModelInvocation: boolean;
      readonly contentHash: string;
      readonly modifiedAtMs: number;
      readonly skillFilePath: string;
    }

    const rawRecords: RawSkillRecord[] = [];
    for (const copy of allCopies) {
      const skillFilePath = path.join(copy.physicalDir, adapter.skillFileName);
      let skillMarkdown = '';
      let frontmatter: SkillFrontmatter = DEFAULT_SKILL_FRONTMATTER;
      let modifiedAtMs = 0;

      if (await this.fs.exists(skillFilePath)) {
        try {
          skillMarkdown = await this.fs.readFile(skillFilePath);
          frontmatter = parseSkillFrontmatter(skillMarkdown);
        } catch {
          // Keep empty frontmatter when file cannot be read.
        }
        try {
          const fileStat = await this.fs.stat(skillFilePath);
          modifiedAtMs = fileStat?.mtimeMs ?? 0;
        } catch {
          modifiedAtMs = 0;
        }
      }

      const openaiYamlPath = path.join(copy.physicalDir, 'agents', 'openai.yaml');
      let openaiYaml: string | null = null;
      let allowImplicitInvocation: boolean | null = null;
      if (await this.fs.exists(openaiYamlPath)) {
        try {
          openaiYaml = await this.fs.readFile(openaiYamlPath);
          allowImplicitInvocation = parseOpenAiYamlAllowImplicitInvocation(openaiYaml);
        } catch {
          openaiYaml = null;
        }
      }

      const disableModelInvocation =
        frontmatter.disableModelInvocation || allowImplicitInvocation === false;
      const contentHash = computeSkillContentHash(skillMarkdown, openaiYaml);

      let namespace: string | null;
      let namespaceSource: NamespaceSource;
      if (copy.physicalState === 'disabled') {
        namespace = copy.disabledNamespace;
        namespaceSource = copy.disabledNamespace !== null ? 'directory' : 'unassigned';
      } else {
        const provenance = resolveProvenance({
          skillName: copy.name,
          manifest,
          lockfileEntries,
          frontmatter,
          contentHash,
        });
        namespace = provenance.namespace;
        namespaceSource = provenance.source;
      }

      const qualifiedId = formatQualifiedSkillId(namespace, copy.name);
      rawRecords.push({
        copy,
        namespace,
        namespaceSource,
        qualifiedId,
        frontmatter,
        disableModelInvocation,
        contentHash,
        modifiedAtMs,
        skillFilePath,
      });
    }

    // Group by skill name within this scope to compute conflict metadata across all copies.
    const byName = new Map<string, RawSkillRecord[]>();
    for (const rec of rawRecords) {
      const list = byName.get(rec.copy.name) ?? [];
      list.push(rec);
      byName.set(rec.copy.name, list);
    }

    const skills: Skill[] = [];
    for (const rec of rawRecords) {
      const group = byName.get(rec.copy.name) ?? [rec];
      const peers = group.filter((other) => other !== rec);
      const isConflicted = peers.length > 0;
      const hasSameNamespacePeer = peers.some((other) => other.namespace === rec.namespace);
      const conflictKind: SkillConflictKind | null = !isConflicted
        ? null
        : hasSameNamespacePeer
          ? 'same-namespace'
          : 'cross-namespace';
      const conflictingPeerIds = peers
        .map((other) =>
          other.qualifiedId === rec.qualifiedId
            ? `${other.qualifiedId} (${other.copy.physicalState})`
            : other.qualifiedId,
        )
        .sort((a, b) => a.localeCompare(b));

      const status: SkillStatus = isConflicted
        ? 'conflict'
        : rec.copy.physicalState === 'active'
          ? 'enabled'
          : 'disabled';

      const activePath = path.join(scope.activeDir, rec.copy.name);
      const disabledPath =
        rec.copy.physicalState === 'disabled'
          ? rec.copy.physicalDir
          : disabledSkillPath(scope.disabledDir, rec.namespace, rec.copy.name);

      const explanation = explanationsDoc.skills[rec.qualifiedId] ?? null;
      const explanationStatus: ExplanationStatus =
        explanation === null
          ? 'missing'
          : explanation.contentHash === rec.contentHash
            ? 'fresh'
            : 'stale';

      const memberSets = Object.entries(manifest.sets)
        .filter(([, members]) => members.includes(rec.qualifiedId))
        .map(([setName]) => setName)
        .sort((a, b) => a.localeCompare(b));

      skills.push({
        name: rec.copy.name,
        qualifiedId: rec.qualifiedId,
        description: rec.frontmatter.description,
        status,
        physicalState: rec.copy.physicalState,
        isConflicted,
        conflictKind,
        conflictingPeerIds,
        modifiedAtMs: rec.modifiedAtMs,
        scopeId: scope.id,
        scopeKind: scope.kind,
        scopeLabel: scope.label,
        harnessId: scope.harnessId,
        namespace: rec.namespace,
        namespaceSource: rec.namespaceSource,
        userInvocable: rec.frontmatter.userInvocable,
        disableModelInvocation: rec.disableModelInvocation,
        invocationMode: deriveInvocationMode(
          rec.frontmatter.userInvocable,
          rec.disableModelInvocation,
        ),
        sets: memberSets,
        activePath,
        disabledPath,
        skillFilePath: rec.skillFilePath,
        isSymlink: rec.copy.isSymlink,
        shadowedBy: null,
        contentHash: rec.contentHash,
        explanation,
        explanationStatus,
      });
    }

    return ok(skills);
  }

  private async scanActiveSkillDirectory(
    dirPath: string,
    skillFileName: string,
  ): Promise<ScannedPhysicalCopy[]> {
    const entries = await this.fs.readdir(dirPath);
    const found: ScannedPhysicalCopy[] = [];

    for (const entry of entries) {
      if (entry.name.startsWith('.')) {
        continue;
      }
      const entryPath = path.join(dirPath, entry.name);
      const resolvedStat = await this.fs.stat(entryPath);
      if (resolvedStat === null || !resolvedStat.isDirectory) {
        continue;
      }
      const skillFile = path.join(entryPath, skillFileName);
      if (!(await this.fs.exists(skillFile))) {
        continue;
      }
      found.push({
        name: entry.name,
        physicalState: 'active',
        physicalDir: entryPath,
        isSymlink: entry.isSymbolicLink,
        disabledNamespace: null,
      });
    }

    return found;
  }

  private async scanDisabledSkillDirectory(
    disabledRootDir: string,
    skillFileName: string,
    signal?: AbortSignal,
  ): Promise<ScannedPhysicalCopy[]> {
    const found: ScannedPhysicalCopy[] = [];
    const rootResolved = path.resolve(disabledRootDir);

    const walk = async (currentDir: string, depth: number): Promise<void> => {
      if (signal?.aborted || depth > MAX_DISABLED_SCAN_DEPTH) {
        return;
      }
      const entries = await this.fs.readdir(currentDir);
      for (const entry of entries) {
        if (signal?.aborted) {
          return;
        }
        if (entry.name.startsWith('.')) {
          continue;
        }
        const entryPath = path.join(currentDir, entry.name);
        const lstat = await this.fs.lstat(entryPath);
        if (lstat === null) {
          continue;
        }
        const resolvedStat = await this.fs.stat(entryPath);
        const isDirOrSymlink = lstat.isSymbolicLink || (resolvedStat?.isDirectory ?? false);
        if (!isDirOrSymlink) {
          continue;
        }

        const skillFile = path.join(entryPath, skillFileName);
        if (await this.fs.exists(skillFile)) {
          const relParent = path
            .relative(rootResolved, currentDir)
            .replace(/\\/g, '/')
            .replace(/^\/+|\/+$/g, '');
          // Require nested namespace segment (skills-disabled/<namespace>/<skill-name>).
          if (relParent.length === 0) {
            continue;
          }
          const disabledNamespace = relParent === UNASSIGNED_NAMESPACE ? null : relParent;
          found.push({
            name: entry.name,
            physicalState: 'disabled',
            physicalDir: entryPath,
            isSymlink: entry.isSymbolicLink,
            disabledNamespace,
          });
          // Do not recurse inside a skill directory's internal folders.
          continue;
        }

        if (!lstat.isSymbolicLink && (resolvedStat?.isDirectory ?? false)) {
          await walk(entryPath, depth + 1);
        }
      }
    };

    await walk(rootResolved, 0);
    return found;
  }
}
