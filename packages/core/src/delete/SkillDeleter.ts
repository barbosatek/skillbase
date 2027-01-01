import type {
  ActiveProvenanceEntry,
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
import { pruneEmptyParentDirs } from '../toggle/SkillToggler.js';

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

interface ScopeDeleteBucket {
  readonly scope: Scope;
  readonly deletedQualifiedIds: Set<string>;
  readonly deletedActiveNames: Set<string>;
  readonly deletedUnconflictedNames: Set<string>;
  readonly deletedNamesByNamespace: Map<string, Set<string>>;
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
    const bucketsByScope = new Map<string, ScopeDeleteBucket>();

    // Track how many copies of a skill name / qualifiedId are being deleted per scope in this batch.
    const batchCountByScopeAndName = new Map<string, number>();
    const batchCountByScopeAndQualifiedId = new Map<string, number>();
    for (const { skill } of params.items) {
      const nameKey = `${skill.scopeId}\0${skill.name}`;
      batchCountByScopeAndName.set(nameKey, (batchCountByScopeAndName.get(nameKey) ?? 0) + 1);
      const qKey = `${skill.scopeId}\0${skill.qualifiedId}`;
      batchCountByScopeAndQualifiedId.set(
        qKey,
        (batchCountByScopeAndQualifiedId.get(qKey) ?? 0) + 1,
      );
    }

    for (const { skill, scope } of params.items) {
      const physicalPath = skill.physicalState === 'active' ? skill.activePath : skill.disabledPath;
      const stat = await this.fs.lstat(physicalPath);
      if (stat === null) {
        continue;
      }

      if (!params.dryRun) {
        await this.removePath(physicalPath, stat.isSymbolicLink);
        if (skill.physicalState === 'disabled') {
          await pruneEmptyParentDirs(this.fs, physicalPath, scope.disabledDir);
        }
      }

      pathsRemoved.push(physicalPath);
      deleted.push({
        skillName: skill.name,
        qualifiedId: skill.qualifiedId,
        scopeId: scope.id,
        scopeLabel: scope.label,
        status: skill.status,
        isSymlink: stat.isSymbolicLink,
        paths: [physicalPath],
      });

      let bucket = bucketsByScope.get(scope.id);
      if (bucket === undefined) {
        bucket = {
          scope,
          deletedQualifiedIds: new Set(),
          deletedActiveNames: new Set(),
          deletedUnconflictedNames: new Set(),
          deletedNamesByNamespace: new Map(),
        };
        bucketsByScope.set(scope.id, bucket);
      }

      const deletedSameQualifiedCount =
        batchCountByScopeAndQualifiedId.get(`${skill.scopeId}\0${skill.qualifiedId}`) ?? 1;
      const isQualifiedFullyDeleted =
        skill.conflictKind !== 'same-namespace' || deletedSameQualifiedCount >= 2;
      if (isQualifiedFullyDeleted) {
        bucket.deletedQualifiedIds.add(skill.qualifiedId);
        if (skill.namespace !== null) {
          const nsSet = bucket.deletedNamesByNamespace.get(skill.namespace) ?? new Set<string>();
          nsSet.add(skill.name);
          bucket.deletedNamesByNamespace.set(skill.namespace, nsSet);
        }
      }

      if (skill.physicalState === 'active') {
        bucket.deletedActiveNames.add(skill.name);
      }

      const totalCopiesForName =
        skill.conflictKind === 'same-namespace'
          ? 2 + skill.conflictingPeerIds.length
          : 1 + skill.conflictingPeerIds.length;
      const deletedCount = batchCountByScopeAndName.get(`${skill.scopeId}\0${skill.name}`) ?? 1;
      if (!skill.isConflicted || deletedCount >= totalCopiesForName) {
        bucket.deletedUnconflictedNames.add(skill.name);
      }
    }

    let manifestUpdated = false;
    let lockfileUpdated = false;

    if (!params.dryRun) {
      for (const bucket of bucketsByScope.values()) {
        const cleanedManifest = await this.pruneManifest(bucket, warnings);
        if (cleanedManifest) {
          manifestUpdated = true;
        }
        const cleanedLockfile = await this.pruneLockfiles(bucket, warnings);
        if (cleanedLockfile) {
          lockfileUpdated = true;
        }
        if (this.explanationStore !== undefined && bucket.deletedQualifiedIds.size > 0) {
          await this.explanationStore.pruneSkills(
            bucket.scope.explanationsPath,
            bucket.deletedQualifiedIds,
            warnings,
          );
        }
        if (
          this.graphStore !== undefined &&
          (bucket.deletedUnconflictedNames.size > 0 || bucket.deletedNamesByNamespace.size > 0)
        ) {
          await this.graphStore.pruneSkills(
            bucket.scope.graphsPath,
            bucket.deletedUnconflictedNames,
            warnings,
            bucket.deletedNamesByNamespace,
          );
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
      await this.fs.rm(targetPath, { recursive: false, force: true });
      return;
    }
    await this.fs.rm(targetPath, { recursive: true, force: true });
  }

  private async pruneManifest(bucket: ScopeDeleteBucket, warnings: string[]): Promise<boolean> {
    const { scope } = bucket;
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
      if (bucket.deletedUnconflictedNames.has(skillName)) {
        changed = true;
      } else {
        nextNamespaces[skillName] = ns;
      }
    }

    const nextActiveProvenance: Record<string, ActiveProvenanceEntry> = {};
    for (const [skillName, entry] of Object.entries(current.activeProvenance)) {
      if (bucket.deletedActiveNames.has(skillName)) {
        changed = true;
      } else {
        nextActiveProvenance[skillName] = entry;
      }
    }

    const nextSets: Record<string, string[]> = {};
    for (const [setName, members] of Object.entries(current.sets)) {
      const filtered = members.filter(
        (member) =>
          !bucket.deletedQualifiedIds.has(member) && !bucket.deletedUnconflictedNames.has(member),
      );
      if (filtered.length !== members.length) {
        changed = true;
      }
      nextSets[setName] = filtered;
    }

    if (!changed) {
      return false;
    }

    const updated: Manifest = {
      schemaVersion: 2,
      namespaces: nextNamespaces,
      activeProvenance: nextActiveProvenance,
      sets: nextSets,
    };
    await this.manifestStore.writeManifest(scope.manifestPath, updated);
    return true;
  }

  private async pruneLockfiles(bucket: ScopeDeleteBucket, warnings: string[]): Promise<boolean> {
    if (bucket.deletedUnconflictedNames.size === 0) {
      return false;
    }
    let anyUpdated = false;

    for (const lockfilePath of bucket.scope.lockfilePaths) {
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
        if (bucket.deletedUnconflictedNames.has(key)) {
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
