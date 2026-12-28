import os from 'node:os';
import path from 'node:path';
import { AgentSkillsAdapter } from '../adapters/AgentSkillsAdapter.js';
import type { HarnessAdapter } from '../adapters/HarnessAdapter.js';
import { HarnessAdapterRegistry } from '../adapters/HarnessAdapter.js';
import type {
  DiscoverOptions,
  DomainError,
  Result,
  Scope,
  Skill,
  SkillStatus,
} from '../domain/types.js';
import { ok } from '../domain/types.js';
import type { FileSystem } from '../fs/FileSystem.js';
import { NodeFileSystem } from '../fs/NodeFileSystem.js';
import { parseSkillFrontmatter } from '../provenance/FrontmatterParser.js';

export interface SkillBaseServiceOptions {
  readonly fs?: FileSystem;
  readonly homeDir?: string;
  readonly cwd?: string;
  readonly registry?: HarnessAdapterRegistry;
}

export class SkillBaseService {
  readonly fs: FileSystem;
  readonly homeDir: string;
  readonly cwd: string;
  readonly registry: HarnessAdapterRegistry;

  constructor(options: SkillBaseServiceOptions = {}) {
    this.fs = options.fs ?? new NodeFileSystem();
    this.homeDir = path.resolve(options.homeDir ?? os.homedir());
    this.cwd = path.resolve(options.cwd ?? process.cwd());
    this.registry =
      options.registry ?? new HarnessAdapterRegistry([new AgentSkillsAdapter()]);
  }

  async listScopes(options: Pick<DiscoverOptions, 'workspaceRoots' | 'scopeFilter'> = {}): Promise<Result<readonly Scope[], DomainError>> {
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
      const scopeSkills = await this.scanScope(scope, adapter);
      allSkills.push(...scopeSkills);
    }

    allSkills.sort((a, b) => {
      const scopeCompare = a.scopeLabel.localeCompare(b.scopeLabel);
      if (scopeCompare !== 0) {
        return scopeCompare;
      }
      return a.name.localeCompare(b.name);
    });

    return ok(allSkills);
  }

  private matchesScopeFilter(scope: Scope, filter: string): boolean {
    const normalized = filter.trim().toLowerCase();
    return (
      scope.kind.toLowerCase() === normalized ||
      scope.label.toLowerCase() === normalized ||
      scope.id.toLowerCase() === normalized ||
      path.resolve(scope.rootDir).toLowerCase() === path.resolve(filter).toLowerCase()
    );
  }

  private async scanScope(scope: Scope, adapter: HarnessAdapter): Promise<Skill[]> {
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

      let description: string | null = null;
      if (await this.fs.exists(skillFilePath)) {
        try {
          const markdown = await this.fs.readFile(skillFilePath);
          const frontmatter = parseSkillFrontmatter(markdown);
          description = frontmatter.description;
        } catch {
          description = null;
        }
      }

      skills.push({
        name,
        description,
        status,
        scopeId: scope.id,
        scopeKind: scope.kind,
        scopeLabel: scope.label,
        harnessId: scope.harnessId,
        namespace: null,
        namespaceSource: 'unassigned',
        sets: [],
        activePath,
        disabledPath,
        skillFilePath,
        isSymlink: primaryEntry.isSymlink,
        shadowedBy: null,
      });
    }

    return skills;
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
