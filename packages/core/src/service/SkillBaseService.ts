import os from 'node:os';
import path from 'node:path';
import { AgentSkillsAdapter } from '../adapters/AgentSkillsAdapter.js';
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
  ExplanationStatusEntry,
  GitIgnoreMode,
  GitIgnoreResult,
  GraphStatusEntry,
  InvocationFilter,
  Manifest,
  MoveBatchResult,
  NamespaceGraphResult,
  NamespaceGuide,
  NamespaceGuideResult,
  ResolveBatchResult,
  ResolveOutcome,
  Result,
  Scope,
  Skill,
  SkillPhysicalState,
  SkillSetStatus,
  SkillSetSummary,
  ToggleBatchResult,
  ToggleOutcome,
  ValidateExplanationsResult,
  ValidateGraphsResult,
  WorkspaceDocPresence,
} from '../domain/types.js';
import {
  err,
  formatQualifiedSkillId,
  matchesInvocationFilter,
  ok,
  parseQualifiedSkillId,
  UNASSIGNED_NAMESPACE,
} from '../domain/types.js';
import { SkillDeleter } from '../delete/SkillDeleter.js';
import { SkillMover } from '../move/SkillMover.js';
import { SETUP_COMPANION_SKILL_NAME } from '../explanations/CompanionSkill.js';
import { ExplanationStore } from '../explanations/ExplanationStore.js';
import { WorkspaceDocResolver } from '../explanations/WorkspaceDocResolver.js';
import type { FileSystem } from '../fs/FileSystem.js';
import { NodeFileSystem } from '../fs/NodeFileSystem.js';
import { GitIgnoreHelper } from '../git/GitIgnoreHelper.js';
import { SkillGraphStore } from '../graphs/SkillGraphStore.js';
import { ManifestStore } from '../manifest/ManifestStore.js';
import {
  disabledSkillPath,
  matchesNamespace,
  normalizeNamespace,
} from '../provenance/ProvenanceResolver.js';
import { annotateShadowedSkills, ScopeDiscoverer } from '../scopes/ScopeDiscoverer.js';
import { moveSkillEntry, pruneEmptyParentDirs, SkillToggler } from '../toggle/SkillToggler.js';
import { SkillDiscoveryCoordinator } from './SkillDiscoveryCoordinator.js';
import { SkillMetadataCoordinator } from './SkillMetadataCoordinator.js';
import { SkillMigrationCoordinator } from './SkillMigrationCoordinator.js';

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
  private readonly discoveryCoordinator: SkillDiscoveryCoordinator;
  private readonly metadataCoordinator: SkillMetadataCoordinator;
  private readonly migrationCoordinator: SkillMigrationCoordinator;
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
    this.discoveryCoordinator = new SkillDiscoveryCoordinator({
      fs: this.fs,
      manifestStore: this.manifestStore,
      explanationStore: this.explanationStore,
    });
    this.metadataCoordinator = new SkillMetadataCoordinator({
      fs: this.fs,
      homeDir: this.homeDir,
      cwd: this.cwd,
      explanationStore: this.explanationStore,
      graphStore: this.graphStore,
      workspaceDocResolver: this.workspaceDocResolver,
      listScopes: (opts) => this.listScopes(opts),
      discoverSkills: (opts) => this.discoverSkills(opts),
      locateSkillAndScope: (id, opts) => this.locateSkillAndScope(id, opts),
      scanDisabledSkillDirectory: (dir, file) =>
        this.discoveryCoordinator.scanDisabledSkillDirectory(dir, file),
    });
    this.migrationCoordinator = new SkillMigrationCoordinator({
      mover: this.mover,
      listScopes: (opts) => this.listScopes(opts),
      discoverSkills: (opts) => this.discoverSkills(opts),
      listSets: (opts) => this.listSets(opts),
      locateSkillAndScope: (id, opts) => this.locateSkillAndScope(id, opts),
      matchesScopeFilter: (scope, filter) => this.matchesScopeFilter(scope, filter),
    });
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
      const scopeResult = await this.discoveryCoordinator.scanScope(scope, adapter, options.signal);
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
    return this.migrationCoordinator.executeMoveSkill(skillIdentifier, 'move', options);
  }

  async promoteSkill(
    skillIdentifier: string,
    options: MoveOptions = {},
  ): Promise<Result<MoveBatchResult, DomainError>> {
    return this.migrationCoordinator.executeMoveSkill(skillIdentifier, 'promote', options);
  }

  async demoteSkill(
    skillIdentifier: string,
    options: MoveOptions = {},
  ): Promise<Result<MoveBatchResult, DomainError>> {
    return this.migrationCoordinator.executeMoveSkill(skillIdentifier, 'demote', options);
  }

  async moveNamespace(
    namespace: string,
    options: MoveOptions = {},
  ): Promise<Result<MoveBatchResult, DomainError>> {
    return this.migrationCoordinator.executeMoveNamespace(namespace, 'move', options);
  }

  async promoteNamespace(
    namespace: string,
    options: MoveOptions = {},
  ): Promise<Result<MoveBatchResult, DomainError>> {
    return this.migrationCoordinator.executeMoveNamespace(namespace, 'promote', options);
  }

  async demoteNamespace(
    namespace: string,
    options: MoveOptions = {},
  ): Promise<Result<MoveBatchResult, DomainError>> {
    return this.migrationCoordinator.executeMoveNamespace(namespace, 'demote', options);
  }

  async moveSet(
    setName: string,
    options: MoveOptions = {},
  ): Promise<Result<MoveBatchResult, DomainError>> {
    return this.migrationCoordinator.executeMoveSet(setName, 'move', options);
  }

  async promoteSet(
    setName: string,
    options: MoveOptions = {},
  ): Promise<Result<MoveBatchResult, DomainError>> {
    return this.migrationCoordinator.executeMoveSet(setName, 'promote', options);
  }

  async demoteSet(
    setName: string,
    options: MoveOptions = {},
  ): Promise<Result<MoveBatchResult, DomainError>> {
    return this.migrationCoordinator.executeMoveSet(setName, 'demote', options);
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
    return this.metadataCoordinator.getCompanionSkillStatus(skillName);
  }

  async getCompanionSkillStatuses(): Promise<readonly CompanionSkillStatus[]> {
    return this.metadataCoordinator.getCompanionSkillStatuses();
  }

  async installCompanionSkill(
    skillName: string = SETUP_COMPANION_SKILL_NAME,
  ): Promise<CompanionSkillInstallResult> {
    return this.metadataCoordinator.installCompanionSkill(skillName);
  }

  async installAllCompanionSkills(): Promise<readonly CompanionSkillInstallResult[]> {
    return this.metadataCoordinator.installAllCompanionSkills();
  }

  async resolveWorkspaceDocPresence(
    patterns: readonly string[],
    options: DiscoverOptions = {},
  ): Promise<Readonly<Record<string, WorkspaceDocPresence>>> {
    return this.metadataCoordinator.resolveWorkspaceDocPresence(patterns, options);
  }

  async getExplanationStatus(
    options: DiscoverOptions = {},
  ): Promise<Result<readonly ExplanationStatusEntry[], DomainError>> {
    return this.metadataCoordinator.getExplanationStatus(options);
  }

  async getSkillExplanation(
    skillIdentifier: string,
    options: ScopeTargetOptions = {},
  ): Promise<Result<Skill, DomainError>> {
    return this.metadataCoordinator.getSkillExplanation(skillIdentifier, options);
  }

  async getNamespaceGuide(
    namespaceQuery: string,
    options: ScopeTargetOptions = {},
  ): Promise<Result<NamespaceGuideResult, DomainError>> {
    return this.metadataCoordinator.getNamespaceGuide(namespaceQuery, options);
  }

  async getNamespaceGuides(
    options: ScopeTargetOptions = {},
  ): Promise<Result<Readonly<Record<string, NamespaceGuide>>, DomainError>> {
    return this.metadataCoordinator.getNamespaceGuides(options);
  }

  async validateExplanations(
    options: ScopeTargetOptions = {},
  ): Promise<Result<readonly ValidateExplanationsResult[], DomainError>> {
    return this.metadataCoordinator.validateExplanations(options);
  }

  async getGraphStatus(
    options: DiscoverOptions = {},
  ): Promise<Result<readonly GraphStatusEntry[], DomainError>> {
    return this.metadataCoordinator.getGraphStatus(options);
  }

  async getNamespaceGraph(
    namespaceQuery: string,
    options: ScopeTargetOptions = {},
  ): Promise<Result<NamespaceGraphResult, DomainError>> {
    return this.metadataCoordinator.getNamespaceGraph(namespaceQuery, options);
  }

  async validateGraphs(
    options: ScopeTargetOptions = {},
  ): Promise<Result<readonly ValidateGraphsResult[], DomainError>> {
    return this.metadataCoordinator.validateGraphs(options);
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
}
