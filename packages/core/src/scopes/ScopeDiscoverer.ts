import path from 'node:path';
import type { HarnessAdapter } from '../adapters/HarnessAdapter.js';
import type {
  CustomScopeConfig,
  Scope,
  ScopeKind,
  ShadowInfo,
  Skill,
} from '../domain/types.js';
import type { FileSystem } from '../fs/FileSystem.js';

const ALWAYS_SKIPPED_DIRS = new Set([
  '.git',
  'node_modules',
  'dist',
  'build',
  'out',
  'coverage',
  '.next',
  '.nuxt',
  '.turbo',
  '.nx',
  '.vscode-test',
  '.pnpm-store',
]);

const SCOPE_PRECEDENCE: Record<ScopeKind, number> = {
  nested: 3,
  workspace: 2,
  custom: 1,
  global: 0,
};

function parseSimpleGitIgnoreDirs(content: string): Set<string> {
  const ignored = new Set<string>();
  for (const rawLine of content.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (line.length === 0 || line.startsWith('#') || line.startsWith('!')) {
      continue;
    }
    const cleaned = line.replace(/^\//, '').replace(/\/$/, '');
    if (cleaned.length > 0 && !cleaned.includes('/') && !cleaned.includes('*')) {
      ignored.add(cleaned);
    }
  }
  return ignored;
}

export interface DiscoverScopesParams {
  readonly adapters: readonly HarnessAdapter[];
  readonly workspaceRoots: readonly string[];
  readonly homeDir: string;
  readonly customScopes: readonly CustomScopeConfig[];
  readonly includeNested: boolean;
  readonly maxNestedDepth?: number;
  readonly signal?: AbortSignal;
}

export class ScopeDiscoverer {
  constructor(private readonly fs: FileSystem) {}

  async discover(params: DiscoverScopesParams): Promise<readonly Scope[]> {
    const scopes: Scope[] = [];
    const seenIds = new Set<string>();
    const maxDepth = params.maxNestedDepth ?? 6;
    const normalizedHome = path.resolve(params.homeDir);

    const pushScope = (scope: Scope): void => {
      if (!seenIds.has(scope.id)) {
        seenIds.add(scope.id);
        scopes.push(scope);
      }
    };

    for (const adapter of params.adapters) {
      for (const rawRoot of params.workspaceRoots) {
        const root = path.resolve(rawRoot);
        if (root !== normalizedHome) {
          const label =
            params.workspaceRoots.length === 1
              ? 'workspace'
              : `workspace:${path.basename(root)}`;
          pushScope(
            adapter.createScope({
              id: `workspace:${adapter.id}:${root}`,
              kind: 'workspace',
              label,
              rootDir: root,
            }),
          );

          if (params.includeNested) {
            const nestedRoots = await this.findNestedSkillRoots(
              root,
              adapter,
              maxDepth,
              params.signal,
            );
            for (const nestedRoot of nestedRoots) {
              const rel = path.relative(root, nestedRoot).split(path.sep).join('/');
              pushScope(
                adapter.createScope({
                  id: `nested:${adapter.id}:${nestedRoot}`,
                  kind: 'nested',
                  label: `nested:${rel}`,
                  rootDir: nestedRoot,
                }),
              );
            }
          }
        }
      }

      for (const custom of params.customScopes) {
        const resolvedCustom = path.resolve(custom.path);
        pushScope(
          adapter.createScope({
            id: `custom:${adapter.id}:${custom.name}`,
            kind: 'custom',
            label: `custom:${custom.name}`,
            rootDir: resolvedCustom,
          }),
        );
      }

      pushScope(
        adapter.createScope({
          id: `global:${adapter.id}`,
          kind: 'global',
          label: 'global',
          rootDir: normalizedHome,
        }),
      );
    }

    return scopes;
  }

  private async findNestedSkillRoots(
    workspaceRoot: string,
    adapter: HarnessAdapter,
    maxDepth: number,
    signal?: AbortSignal,
  ): Promise<string[]> {
    const gitignorePath = path.join(workspaceRoot, '.gitignore');
    let extraIgnored = new Set<string>();
    if (await this.fs.exists(gitignorePath)) {
      try {
        extraIgnored = parseSimpleGitIgnoreDirs(await this.fs.readFile(gitignorePath));
      } catch {
        extraIgnored = new Set<string>();
      }
    }

    const found: string[] = [];

    const walk = async (currentDir: string, depth: number): Promise<void> => {
      if (signal?.aborted || depth > maxDepth) {
        return;
      }

      const entries = await this.fs.readdir(currentDir);
      for (const entry of entries) {
        if (signal?.aborted) {
          return;
        }
        if (!entry.isDirectory || entry.isSymbolicLink) {
          continue;
        }
        if (
          entry.name.startsWith('.') ||
          ALWAYS_SKIPPED_DIRS.has(entry.name) ||
          extraIgnored.has(entry.name)
        ) {
          continue;
        }

        const childDir = path.join(currentDir, entry.name);
        const containerDir = path.join(childDir, adapter.relativeContainerDir);
        const hasSkills =
          (await this.fs.exists(path.join(containerDir, adapter.activeDirName))) ||
          (await this.fs.exists(path.join(containerDir, adapter.disabledDirName))) ||
          (await this.fs.exists(path.join(containerDir, adapter.manifestFileName)));

        if (hasSkills) {
          found.push(childDir);
        }

        await walk(childDir, depth + 1);
      }
    };

    await walk(workspaceRoot, 1);
    return found.sort((a, b) => a.localeCompare(b));
  }
}

export function annotateShadowedSkills(skills: readonly Skill[]): Skill[] {
  const byName = new Map<string, Skill[]>();
  for (const skill of skills) {
    const existing = byName.get(skill.name);
    if (existing !== undefined) {
      existing.push(skill);
    } else {
      byName.set(skill.name, [skill]);
    }
  }

  const dominantByName = new Map<string, Skill>();
  for (const [name, group] of byName.entries()) {
    const activeCandidates = group.filter((skill) => skill.status !== 'disabled');
    if (activeCandidates.length === 0) {
      continue;
    }
    activeCandidates.sort((a, b) => {
      const rankDiff = SCOPE_PRECEDENCE[b.scopeKind] - SCOPE_PRECEDENCE[a.scopeKind];
      if (rankDiff !== 0) {
        return rankDiff;
      }
      return a.scopeLabel.localeCompare(b.scopeLabel);
    });
    dominantByName.set(name, activeCandidates[0]!);
  }

  return skills.map((skill) => {
    const dominant = dominantByName.get(skill.name);
    if (dominant === undefined || dominant.scopeId === skill.scopeId) {
      return skill;
    }
    if (SCOPE_PRECEDENCE[dominant.scopeKind] <= SCOPE_PRECEDENCE[skill.scopeKind]) {
      return skill;
    }
    const shadowedBy: ShadowInfo = {
      shadowedByScopeId: dominant.scopeId,
      shadowedByScopeLabel: dominant.scopeLabel,
      shadowedByScopeKind: dominant.scopeKind,
    };
    return {
      ...skill,
      shadowedBy,
    };
  });
}
