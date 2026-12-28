import os from 'node:os';
import path from 'node:path';
import { AgentSkillsAdapter } from '../adapters/AgentSkillsAdapter.js';
import type { HarnessAdapter, LockfileEntry } from '../adapters/HarnessAdapter.js';
import { HarnessAdapterRegistry } from '../adapters/HarnessAdapter.js';
import type {
  ConflictResolution,
  CustomScopeConfig,
  DeleteBatchResult,
  DeleteEntryFn,
  DiscoverOptions,
  DomainError,
  GitIgnoreMode,
  GitIgnoreResult,
  InvocationFilter,
  Manifest,
  Result,
  Scope,
  Skill,
  SkillSetStatus,
  SkillSetSummary,
  SkillStatus,
  ToggleBatchResult,
  ToggleOutcome,
} from '../domain/types.js';
import {
  deriveInvocationMode,
  err,
  matchesInvocationFilter,
  ok,
} from '../domain/types.js';
import { SkillDeleter } from '../delete/SkillDeleter.js';
import type { FileSystem } from '../fs/FileSystem.js';
import { NodeFileSystem } from '../fs/NodeFileSystem.js';
import { GitIgnoreHelper } from '../git/GitIgnoreHelper.js';
import { ManifestStore } from '../manifest/ManifestStore.js';
import {
  DEFAULT_SKILL_FRONTMATTER,
  parseSkillFrontmatter,
  type SkillFrontmatter,
} from '../provenance/FrontmatterParser.js';
import {
  matchesNamespace,
  normalizeNamespace,
  resolveProvenance,
} from '../provenance/ProvenanceResolver.js';
import { annotateShadowedSkills, ScopeDiscoverer } from '../scopes/ScopeDiscoverer.js';
import { SkillToggler } from '../toggle/SkillToggler.js';

export interface SkillBaseServiceOptions {
  readonly fs?: FileSystem;
  readonly homeDir?: string;
  readonly cwd?: string;
  readonly registry?: HarnessAdapterRegistry;
  readonly deleteEntry?: DeleteEntryFn;
}

export interface ScopeTargetOptions {
  readonly scopeFilter?: string;
  readonly workspaceRoots?: readonly string[];
  readonly includeNested?: boolean;
}

export interface BatchToggleOptions extends ScopeTargetOptions {
  readonly invocationFilter?: InvocationFilter;
}

export interface DeleteSkillOptions extends ScopeTargetOptions {
  readonly dryRun?: boolean;
}

export interface BatchDeleteOptions extends BatchToggleOptions {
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
  protected readonly toggler: SkillToggler;
  protected readonly deleter: SkillDeleter;
  protected readonly scopeDiscoverer: ScopeDiscoverer;
  protected readonly gitIgnoreHelper: GitIgnoreHelper;

  constructor(options: SkillBaseServiceOptions = {}) {
    this.fs = options.fs ?? new NodeFileSystem();
    this.homeDir = path.resolve(options.homeDir ?? os.homedir());
    this.cwd = path.resolve(options.cwd ?? process.cwd());
    this.userConfigPath = path.join(this.homeDir, '.skillbase', 'config.json');
    this.registry =
      options.registry ?? new HarnessAdapterRegistry([new AgentSkillsAdapter()]);
    this.manifestStore = new ManifestStore(this.fs);
    this.toggler = new SkillToggler(this.fs);
    this.deleter = new SkillDeleter(this.fs, this.manifestStore, options.deleteEntry);
    this.scopeDiscoverer = new ScopeDiscoverer(this.fs);
    this.gitIgnoreHelper = new GitIgnoreHelper(this.fs);
  }

  async listScopes(
    options: Pick<DiscoverOptions, 'workspaceRoots' | 'scopeFilter' | 'includeNested' | 'signal'> = {},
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

  async discoverSkills(options: DiscoverOptions = {}): Promise<Result<readonly Skill[], DomainError>> {
    // Discover across all scopes first so shadowing indicators remain accurate when scopeFilter is applied.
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
      const scopeResult = await this.scanScope(scope, adapter);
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
      return a.name.localeCompare(b.name);
    });

    return ok(filtered);
  }

  async setNamespace(
    skillName: string,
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

    const located = await this.locateSkillAndScope(skillName, options);
    if (!located.ok) {
      return located;
    }

    const { scope } = located.value;
    const manifestResult = await this.manifestStore.readManifest(scope.manifestPath);
    if (!manifestResult.ok) {
      return manifestResult;
    }

    const updatedManifest: Manifest = {
      ...manifestResult.value,
      namespaces: {
        ...manifestResult.value.namespaces,
        [skillName]: normalizedNs,
      },
    };
    await this.manifestStore.writeManifest(scope.manifestPath, updatedManifest);

    const refreshed = await this.locateSkillAndScope(skillName, {
      ...options,
      scopeFilter: scope.id,
    });
    if (!refreshed.ok) {
      return refreshed;
    }
    return ok(refreshed.value.skill);
  }

  async clearNamespace(
    skillName: string,
    options: ScopeTargetOptions = {},
  ): Promise<Result<Skill, DomainError>> {
    const located = await this.locateSkillAndScope(skillName, options);
    if (!located.ok) {
      return located;
    }

    const { scope } = located.value;
    const manifestResult = await this.manifestStore.readManifest(scope.manifestPath);
    if (!manifestResult.ok) {
      return manifestResult;
    }

    const nextNamespaces = { ...manifestResult.value.namespaces };
    delete nextNamespaces[skillName];

    const updatedManifest: Manifest = {
      ...manifestResult.value,
      namespaces: nextNamespaces,
    };
    await this.manifestStore.writeManifest(scope.manifestPath, updatedManifest);

    const refreshed = await this.locateSkillAndScope(skillName, {
      ...options,
      scopeFilter: scope.id,
    });
    if (!refreshed.ok) {
      return refreshed;
    }
    return ok(refreshed.value.skill);
  }

  async enableSkill(
    skillName: string,
    options: ScopeTargetOptions = {},
  ): Promise<Result<ToggleOutcome, DomainError>> {
    const located = await this.locateSkillAndScope(skillName, options);
    if (!located.ok) {
      return located;
    }
    return this.toggler.enableSkill(located.value.skill);
  }

  async disableSkill(
    skillName: string,
    options: ScopeTargetOptions = {},
  ): Promise<Result<ToggleOutcome, DomainError>> {
    const located = await this.locateSkillAndScope(skillName, options);
    if (!located.ok) {
      return located;
    }
    return this.toggler.disableSkill(located.value.skill);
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
    skillName: string,
    keep: ConflictResolution,
    options: ScopeTargetOptions = {},
  ): Promise<Result<Skill, DomainError>> {
    const located = await this.locateSkillAndScope(skillName, options);
    if (!located.ok) {
      return located;
    }

    const resolveResult = await this.toggler.resolveConflict(located.value.skill, keep);
    if (!resolveResult.ok) {
      return resolveResult;
    }

    const refreshed = await this.locateSkillAndScope(skillName, {
      ...options,
      scopeFilter: located.value.scope.id,
    });
    if (!refreshed.ok) {
      return refreshed;
    }
    return ok(refreshed.value.skill);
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
    skillNames: readonly string[],
    options: ScopeTargetOptions = {},
  ): Promise<Result<SkillSetSummary, DomainError>> {
    const trimmed = setName.trim();
    if (skillNames.length === 0) {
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

    const nextSkills = [...new Set([...existing, ...skillNames])].sort((a, b) =>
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
    const found = summaries.value.find((item) => item.name === trimmed && item.scopeId === scope.id);
    if (found === undefined) {
      return err({ code: 'SetNotFound', message: `Skill set "${trimmed}" was not found.` });
    }
    return ok(found);
  }

  async removeFromSet(
    setName: string,
    skillNames: readonly string[],
    options: ScopeTargetOptions = {},
  ): Promise<Result<SkillSetSummary, DomainError>> {
    const trimmed = setName.trim();
    if (skillNames.length === 0) {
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

    const toRemove = new Set(skillNames);
    const nextSkills = existing.filter((skill) => !toRemove.has(skill));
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
    const found = summaries.value.find((item) => item.name === trimmed && item.scopeId === scope.id);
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

      const scopeSkills = new Map(
        skillsResult.value
          .filter((skill) => skill.scopeId === scope.id)
          .map((skill) => [skill.name, skill]),
      );

      for (const setName of Object.keys(manifestResult.value.sets).sort((a, b) =>
        a.localeCompare(b),
      )) {
        const members = manifestResult.value.sets[setName] ?? [];
        let enabledCount = 0;
        let disabledCount = 0;
        let conflictCount = 0;

        for (const member of members) {
          const skill = scopeSkills.get(member);
          if (skill === undefined) {
            continue;
          }
          if (skill.status === 'enabled') {
            enabledCount += 1;
          } else if (skill.status === 'disabled') {
            disabledCount += 1;
          } else {
            conflictCount += 1;
          }
        }

        const presentTotal = enabledCount + disabledCount + conflictCount;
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
    skillName: string,
    options: DeleteSkillOptions = {},
  ): Promise<Result<DeleteBatchResult, DomainError>> {
    const located = await this.locateSkillAndScope(skillName, options);
    if (!located.ok) {
      return located;
    }
    const result = await this.deleter.deleteSkills({
      items: [located.value],
      dryRun: options.dryRun ?? false,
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
    const batch = await this.toggler.toggleBatch(matching, mode);
    return ok(batch);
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

    const batch = await this.toggler.toggleBatch(skillsResult.value, mode);
    return ok(batch);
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
    skillName: string,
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

    const skillsResult = await this.discoverSkills(options);
    if (!skillsResult.ok) {
      return skillsResult;
    }

    const match = skillsResult.value.find((skill) => skill.name === skillName);
    if (match === undefined) {
      return err({
        code: 'SkillNotFound',
        message: `Skill "${skillName}" was not found.`,
        details: { skillName },
      });
    }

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
  ): Promise<Result<Skill[], DomainError>> {
    const manifestResult = await this.manifestStore.readManifest(scope.manifestPath);
    if (!manifestResult.ok) {
      return manifestResult;
    }
    const manifest = manifestResult.value;
    const lockfileEntries = await this.readLockfiles(scope, adapter);

    const activeEntries = await this.scanSkillDirectory(scope.activeDir, adapter.skillFileName);
    const disabledEntries = await this.scanSkillDirectory(scope.disabledDir, adapter.skillFileName);

    const names = new Set([...activeEntries.keys(), ...disabledEntries.keys()]);
    const skills: Skill[] = [];

    for (const name of [...names].sort((a, b) => a.localeCompare(b))) {
      const activeEntry = activeEntries.get(name);
      const disabledEntry = disabledEntries.get(name);

      let status: SkillStatus;
      if (activeEntry !== undefined && disabledEntry !== undefined) {
        status = 'conflict';
      } else if (activeEntry !== undefined) {
        status = 'enabled';
      } else {
        status = 'disabled';
      }

      const primaryEntry = activeEntry ?? disabledEntry!;
      const activePath = path.join(scope.activeDir, name);
      const disabledPath = path.join(scope.disabledDir, name);
      const skillFilePath = path.join(
        status === 'disabled' ? disabledPath : activePath,
        adapter.skillFileName,
      );

      let frontmatter: SkillFrontmatter = DEFAULT_SKILL_FRONTMATTER;
      if (await this.fs.exists(skillFilePath)) {
        try {
          const markdown = await this.fs.readFile(skillFilePath);
          frontmatter = parseSkillFrontmatter(markdown);
        } catch {
          // Keep empty frontmatter when file cannot be read.
        }
      }

      const provenance = resolveProvenance({
        skillName: name,
        manifest,
        lockfileEntries,
        frontmatter,
      });

      const memberSets = Object.entries(manifest.sets)
        .filter(([, members]) => members.includes(name))
        .map(([setName]) => setName)
        .sort((a, b) => a.localeCompare(b));

      skills.push({
        name,
        description: frontmatter.description,
        status,
        scopeId: scope.id,
        scopeKind: scope.kind,
        scopeLabel: scope.label,
        harnessId: scope.harnessId,
        namespace: provenance.namespace,
        namespaceSource: provenance.source,
        userInvocable: frontmatter.userInvocable,
        disableModelInvocation: frontmatter.disableModelInvocation,
        invocationMode: deriveInvocationMode(
          frontmatter.userInvocable,
          frontmatter.disableModelInvocation,
        ),
        sets: memberSets,
        activePath,
        disabledPath,
        skillFilePath,
        isSymlink: primaryEntry.isSymlink,
        shadowedBy: null,
      });
    }

    return ok(skills);
  }

  private async scanSkillDirectory(
    dirPath: string,
    skillFileName: string,
  ): Promise<Map<string, { isSymlink: boolean }>> {
    const entries = await this.fs.readdir(dirPath);
    const found = new Map<string, { isSymlink: boolean }>();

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
      found.set(entry.name, { isSymlink: entry.isSymbolicLink });
    }

    return found;
  }
}
