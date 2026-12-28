import type {
  DeleteBatchResult,
  DeleteEntryFn,
  DeleteOutcome,
  Manifest,
  Scope,
  Skill,
} from '../domain/types.js';
import type { ExplanationStore } from '../explanations/ExplanationStore.js';
import type { FileSystem } from '../fs/FileSystem.js';
import type { SkillGraphStore } from '../graphs/SkillGraphStore.js';
import type { ManifestStore } from '../manifest/ManifestStore.js';

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

export class SkillDeleter {
  constructor(
    private readonly fs: FileSystem,
    private readonly manifestStore: ManifestStore,
    private readonly explanationStore?: ExplanationStore,
    private readonly deleteEntry?: DeleteEntryFn,
    private readonly graphStore?: SkillGraphStore,
  ) {}

  async deleteSkills(params: {
    readonly items: readonly { readonly skill: Skill; readonly scope: Scope }[];
    readonly dryRun: boolean;
  }): Promise<DeleteBatchResult> {
    const deleted: DeleteOutcome[] = [];
    const pathsRemoved: string[] = [];
    const warnings: string[] = [];
    const skillNamesByScope = new Map<string, { scope: Scope; names: Set<string> }>();

    for (const { skill, scope } of params.items) {
      const candidatePaths = [skill.activePath, skill.disabledPath];
      const existingPaths: Array<{ path: string; isSymbolicLink: boolean }> = [];

      for (const candidate of candidatePaths) {
        const stat = await this.fs.lstat(candidate);
        if (stat !== null) {
          existingPaths.push({ path: candidate, isSymbolicLink: stat.isSymbolicLink });
        }
      }

      if (existingPaths.length === 0) {
        continue;
      }

      if (!params.dryRun) {
        for (const entry of existingPaths) {
          await this.removePath(entry.path, entry.isSymbolicLink);
        }
      }

      const removedForSkill = existingPaths.map((entry) => entry.path);
      pathsRemoved.push(...removedForSkill);
      deleted.push({
        skillName: skill.name,
        scopeId: scope.id,
        scopeLabel: scope.label,
        status: skill.status,
        isSymlink: existingPaths.some((entry) => entry.isSymbolicLink),
        paths: removedForSkill,
      });

      const bucket = skillNamesByScope.get(scope.id);
      if (bucket !== undefined) {
        bucket.names.add(skill.name);
      } else {
        skillNamesByScope.set(scope.id, { scope, names: new Set([skill.name]) });
      }
    }

    let manifestUpdated = false;
    let lockfileUpdated = false;

    if (!params.dryRun) {
      for (const { scope, names } of skillNamesByScope.values()) {
        const cleanedManifest = await this.pruneManifest(scope, names, warnings);
        if (cleanedManifest) {
          manifestUpdated = true;
        }
        const cleanedLockfile = await this.pruneLockfiles(scope, names, warnings);
        if (cleanedLockfile) {
          lockfileUpdated = true;
        }
        if (this.explanationStore !== undefined) {
          await this.explanationStore.pruneSkills(scope.explanationsPath, names, warnings);
        }
        if (this.graphStore !== undefined) {
          await this.graphStore.pruneSkills(scope.graphsPath, names, warnings);
        }
      }
    }

    return {
      dryRun: params.dryRun,
      deleted,
      pathsRemoved,
      manifestUpdated,
      lockfileUpdated,
      warnings,
    };
  }

  private async removePath(targetPath: string, isSymbolicLink: boolean): Promise<void> {
    if (this.deleteEntry !== undefined) {
      await this.deleteEntry(targetPath, { isSymbolicLink });
      return;
    }
    if (isSymbolicLink) {
      // Remove only the symlink entry; never dereference or delete the target.
      await this.fs.rm(targetPath, { recursive: false, force: true });
      return;
    }
    await this.fs.rm(targetPath, { recursive: true, force: true });
  }

  private async pruneManifest(
    scope: Scope,
    deletedNames: ReadonlySet<string>,
    warnings: string[],
  ): Promise<boolean> {
    if (!(await this.fs.exists(scope.manifestPath))) {
      return false;
    }
    const manifestResult = await this.manifestStore.readManifest(scope.manifestPath);
    if (!manifestResult.ok) {
      warnings.push(
        `Could not clean manifest at ${scope.manifestPath}: ${manifestResult.error.message}`,
      );
      return false;
    }

    const current = manifestResult.value;
    let changed = false;

    const nextNamespaces: Record<string, string> = {};
    for (const [skillName, ns] of Object.entries(current.namespaces)) {
      if (deletedNames.has(skillName)) {
        changed = true;
      } else {
        nextNamespaces[skillName] = ns;
      }
    }

    const nextSets: Record<string, string[]> = {};
    for (const [setName, members] of Object.entries(current.sets)) {
      const filtered = members.filter((member) => !deletedNames.has(member));
      if (filtered.length !== members.length) {
        changed = true;
      }
      nextSets[setName] = filtered;
    }

    if (!changed) {
      return false;
    }

    const updated: Manifest = {
      schemaVersion: 1,
      namespaces: nextNamespaces,
      sets: nextSets,
    };
    await this.manifestStore.writeManifest(scope.manifestPath, updated);
    return true;
  }

  private async pruneLockfiles(
    scope: Scope,
    deletedNames: ReadonlySet<string>,
    warnings: string[],
  ): Promise<boolean> {
    let anyUpdated = false;

    for (const lockfilePath of scope.lockfilePaths) {
      if (!(await this.fs.exists(lockfilePath))) {
        continue;
      }

      let raw: string;
      try {
        raw = await this.fs.readFile(lockfilePath);
      } catch {
        warnings.push(`Could not read lockfile at ${lockfilePath} for cleanup.`);
        continue;
      }

      let parsed: unknown;
      try {
        parsed = JSON.parse(raw);
      } catch {
        warnings.push(`Skipped lockfile cleanup at ${lockfilePath}: invalid JSON.`);
        continue;
      }

      if (!isRecord(parsed) || !isRecord(parsed.skills)) {
        continue;
      }

      let changed = false;
      const nextSkills: Record<string, unknown> = {};
      for (const key of Object.keys(parsed.skills).sort((a, b) => a.localeCompare(b))) {
        if (deletedNames.has(key)) {
          changed = true;
        } else {
          nextSkills[key] = parsed.skills[key];
        }
      }

      if (!changed) {
        continue;
      }

      const nextDoc = { ...parsed, skills: nextSkills };
      try {
        await this.fs.writeFile(lockfilePath, `${JSON.stringify(nextDoc, null, 2)}\n`);
        anyUpdated = true;
      } catch {
        warnings.push(`Could not update lockfile at ${lockfilePath}.`);
      }
    }

    return anyUpdated;
  }
}
