import os from 'node:os';
import path from 'node:path';
import { AgentSkillsAdapter } from '../adapters/AgentSkillsAdapter.js';
import type { HarnessAdapter, LockfileEntry } from '../adapters/HarnessAdapter.js';
import { HarnessAdapterRegistry } from '../adapters/HarnessAdapter.js';
import type {
  ConflictResolution,
  DiscoverOptions,
  DomainError,
  Manifest,
  Result,
  Scope,
  Skill,
  SkillStatus,
  ToggleBatchResult,
  ToggleOutcome,
} from '../domain/types.js';
import { err, ok } from '../domain/types.js';
import type { FileSystem } from '../fs/FileSystem.js';
import { NodeFileSystem } from '../fs/NodeFileSystem.js';
import { ManifestStore } from '../manifest/ManifestStore.js';
import { parseSkillFrontmatter, type SkillFrontmatter } from '../provenance/FrontmatterParser.js';
import {
  matchesNamespace,
  normalizeNamespace,
  resolveProvenance,
} from '../provenance/ProvenanceResolver.js';
import { SkillToggler } from '../toggle/SkillToggler.js';

export interface SkillBaseServiceOptions {
  readonly fs?: FileSystem;
  readonly homeDir?: string;
  readonly cwd?: string;
  readonly registry?: HarnessAdapterRegistry;
}

export interface ScopeTargetOptions {
  readonly scopeFilter?: string;
  readonly workspaceRoots?: readonly string[];
}

export class SkillBaseService {
  readonly fs: FileSystem;
  readonly homeDir: string;
  readonly cwd: string;
  readonly registry: HarnessAdapterRegistry;
  protected readonly manifestStore: ManifestStore;
  protected readonly toggler: SkillToggler;

  constructor(options: SkillBaseServiceOptions = {}) {
    this.fs = options.fs ?? new NodeFileSystem();
    this.homeDir = path.resolve(options.homeDir ?? os.homedir());
    this.cwd = path.resolve(options.cwd ?? process.cwd());
    this.registry =
      options.registry ?? new HarnessAdapterRegistry([new AgentSkillsAdapter()]);
    this.manifestStore = new ManifestStore(this.fs);
    this.toggler = new SkillToggler(this.fs);
  }

  async listScopes(
    options: Pick<DiscoverOptions, 'workspaceRoots' | 'scopeFilter'> = {},
  ): Promise<Result<readonly Scope[], DomainError>> {
    const workspaceRoots =
      options.workspaceRoots !== undefined
        ? options.workspaceRoots.map((root) => path.resolve(root))
        : [this.cwd];

    const scopes: Scope[] = [];
    const adapters = this.registry.list();

    for (const adapter of adapters) {
      for (const root of workspaceRoots) {
        if (root === this.homeDir) {
          continue;
        }
        const label =
          workspaceRoots.length === 1
            ? 'workspace'
            : `workspace:${path.basename(root)}`;
        scopes.push(
          adapter.createScope({
            id: `workspace:${adapter.id}:${root}`,
            kind: 'workspace',
            label,
            rootDir: root,
          }),
        );
      }

      scopes.push(
        adapter.createScope({
          id: `global:${adapter.id}`,
          kind: 'global',
          label: 'global',
          rootDir: this.homeDir,
        }),
      );
    }

    const filtered =
      options.scopeFilter !== undefined
        ? scopes.filter((scope) => this.matchesScopeFilter(scope, options.scopeFilter!))
        : scopes;

    return ok(filtered);
  }

  async discoverSkills(options: DiscoverOptions = {}): Promise<Result<readonly Skill[], DomainError>> {
    const scopesResult = await this.listScopes(options);
    if (!scopesResult.ok) {
      return scopesResult;
    }

    const allSkills: Skill[] = [];
    for (const scope of scopesResult.value) {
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

    const filtered = allSkills.filter((skill) => {
      if (
        options.namespaceFilter !== undefined &&
        !matchesNamespace(skill.namespace, options.namespaceFilter)
      ) {
        return false;
      }
      if (options.setFilter !== undefined && !skill.sets.includes(options.setFilter)) {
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
    options: ScopeTargetOptions = {},
  ): Promise<Result<ToggleBatchResult, DomainError>> {
    return this.toggleNamespace(namespace, 'enable', options);
  }

  async disableNamespace(
    namespace: string,
    options: ScopeTargetOptions = {},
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

  private async toggleNamespace(
    namespace: string,
    mode: 'enable' | 'disable',
    options: ScopeTargetOptions,
  ): Promise<Result<ToggleBatchResult, DomainError>> {
    const discovered = await this.discoverSkills({
      ...options,
      namespaceFilter: namespace,
    });
    if (!discovered.ok) {
      return discovered;
    }
    if (discovered.value.length === 0) {
      return err({
        code: 'NamespaceNotFound',
        message: `No skills found matching namespace "${namespace}".`,
        details: { namespace },
      });
    }
    const batch = await this.toggler.toggleBatch(discovered.value, mode);
    return ok(batch);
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

      let frontmatter: SkillFrontmatter = {
        name: null,
        description: null,
        author: null,
        source: null,
      };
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
