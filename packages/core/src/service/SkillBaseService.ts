import os from 'node:os';
import path from 'node:path';
import { AgentSkillsAdapter } from '../adapters/AgentSkillsAdapter.js';
import type { HarnessAdapter, LockfileEntry } from '../adapters/HarnessAdapter.js';
import { HarnessAdapterRegistry } from '../adapters/HarnessAdapter.js';
import type {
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
  NamespaceGraphResult,
  NamespaceGuide,
  NamespaceGuideResult,
  NamespaceSkillGraph,
  Result,
  Scope,
  Skill,
  SkillSetStatus,
  SkillSetSummary,
  SkillStatus,
  ToggleBatchResult,
  ToggleOutcome,
  ValidateExplanationsResult,
  ValidateGraphsResult,
} from '../domain/types.js';
import {
  deriveInvocationMode,
  err,
  matchesInvocationFilter,
  ok,
} from '../domain/types.js';
import { SkillDeleter } from '../delete/SkillDeleter.js';
import {
  BUNDLED_COMPANION_SKILLS,
  extractCompanionSkillVersion,
  LEGACY_COMPANION_SKILL_NAMES,
  SETUP_COMPANION_SKILL_NAME,
  type BundledCompanionSkillDefinition,
} from '../explanations/CompanionSkill.js';
import {
  computeSkillContentHash,
  ExplanationStore,
  parseOpenAiYamlAllowImplicitInvocation,
} from '../explanations/ExplanationStore.js';
import type { FileSystem } from '../fs/FileSystem.js';
import { NodeFileSystem } from '../fs/NodeFileSystem.js';
import { GitIgnoreHelper } from '../git/GitIgnoreHelper.js';
import {
  computeNamespaceGraphHash,
  SkillGraphStore,
} from '../graphs/SkillGraphStore.js';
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
  protected readonly explanationStore: ExplanationStore;
  protected readonly graphStore: SkillGraphStore;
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

  async getCompanionSkillStatus(
    skillName: string = SETUP_COMPANION_SKILL_NAME,
  ): Promise<CompanionSkillStatus> {
    const def = this.resolveBundledCompanionSkill(skillName);
    const activePath = path.join(this.homeDir, '.agents', 'skills', def.name, 'SKILL.md');
    const disabledPath = path.join(
      this.homeDir,
      '.agents',
      'skills-disabled',
      def.name,
      'SKILL.md',
    );
    const activeExists = await this.fs.exists(activePath);
    const disabledExists = !activeExists && (await this.fs.exists(disabledPath));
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
    const removedLegacySkills = await this.cleanupLegacyCompanionSkills();
    const results: CompanionSkillInstallResult[] = [];
    for (let i = 0; i < BUNDLED_COMPANION_SKILLS.length; i += 1) {
      const def = BUNDLED_COMPANION_SKILLS[i]!;
      const result = await this.installCompanionSkill(def.name);
      results.push(i === 0 ? { ...result, removedLegacySkills } : result);
    }
    return results;
  }

  private async cleanupLegacyCompanionSkills(): Promise<readonly string[]> {
    const removed = new Set<string>();
    const roots = [
      path.join(this.homeDir, '.agents', 'skills'),
      path.join(this.homeDir, '.agents', 'skills-disabled'),
    ];

    for (const legacyName of LEGACY_COMPANION_SKILL_NAMES) {
      for (const rootDir of roots) {
        const skillDir = path.join(rootDir, legacyName);
        const dirStat = await this.fs.lstat(skillDir);
        if (dirStat === null || !dirStat.isDirectory || dirStat.isSymbolicLink) {
          continue;
        }
        const skillMdPath = path.join(skillDir, 'SKILL.md');
        const mdStat = await this.fs.lstat(skillMdPath);
        if (mdStat === null || !mdStat.isFile) {
          continue;
        }
        let content: string;
        try {
          content = await this.fs.readFile(skillMdPath);
        } catch {
          continue;
        }
        if (extractCompanionSkillVersion(content) === null) {
          continue;
        }
        await this.fs.rm(skillDir, { recursive: true, force: true });
        removed.add(legacyName);
      }
    }

    return [...removed].sort((a, b) => a.localeCompare(b));
  }

  private resolveBundledCompanionSkill(skillName: string): BundledCompanionSkillDefinition {
    return (
      BUNDLED_COMPANION_SKILLS.find((item) => item.name === skillName) ??
      BUNDLED_COMPANION_SKILLS[0]!
    );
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
    skillName: string,
    options: ScopeTargetOptions = {},
  ): Promise<Result<Skill, DomainError>> {
    const located = await this.locateSkillAndScope(skillName, options);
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
        existing.skills.push(skill);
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
    const sourceHash = computeNamespaceGraphHash(skillsResult.value);

    let foundGraph: NamespaceSkillGraph | null = null;
    let graphsPath = primaryScope?.graphsPath ?? '';

    for (const scope of scopesResult.value) {
      const { document } = await this.graphStore.readResilient(scope.graphsPath);
      const exact = document.namespaces[canonicalNamespace];
      if (exact !== undefined) {
        foundGraph = exact;
        graphsPath = scope.graphsPath;
        break;
      }
      for (const [nsKey, candidate] of Object.entries(document.namespaces)) {
        if (matchesNamespace(nsKey, namespaceQuery)) {
          foundGraph = candidate;
          graphsPath = scope.graphsPath;
          break;
        }
      }
      if (foundGraph !== null) {
        break;
      }
    }

    const status: ExplanationStatus =
      foundGraph === null
        ? 'missing'
        : foundGraph.sourceHash === sourceHash
          ? 'fresh'
          : 'stale';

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
    const { document: explanationsDoc } = await this.explanationStore.readResilient(
      scope.explanationsPath,
    );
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

      let skillMarkdown = '';
      let frontmatter: SkillFrontmatter = DEFAULT_SKILL_FRONTMATTER;
      if (await this.fs.exists(skillFilePath)) {
        try {
          skillMarkdown = await this.fs.readFile(skillFilePath);
          frontmatter = parseSkillFrontmatter(skillMarkdown);
        } catch {
          // Keep empty frontmatter when file cannot be read.
        }
      }

      const skillDir = status === 'disabled' ? disabledPath : activePath;
      const openaiYamlPath = path.join(skillDir, 'agents', 'openai.yaml');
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
      const explanation = explanationsDoc.skills[name] ?? null;
      const explanationStatus: ExplanationStatus =
        explanation === null
          ? 'missing'
          : explanation.contentHash === contentHash
            ? 'fresh'
            : 'stale';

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
        disableModelInvocation,
        invocationMode: deriveInvocationMode(frontmatter.userInvocable, disableModelInvocation),
        sets: memberSets,
        activePath,
        disabledPath,
        skillFilePath,
        isSymlink: primaryEntry.isSymlink,
        shadowedBy: null,
        contentHash,
        explanation,
        explanationStatus,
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
