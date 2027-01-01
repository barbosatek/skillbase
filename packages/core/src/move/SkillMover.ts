import path from 'node:path';
import type {
  ActiveProvenanceEntry,
  ExplanationsDocument,
  Manifest,
  MoveBatchResult,
  MoveOutcome,
  Scope,
  Skill,
  SkillGraphsDocument,
} from '../domain/types.js';
import { serializeExplanations, type ExplanationStore } from '../explanations/ExplanationStore.js';
import type { FileSystem } from '../fs/FileSystem.js';
import { serializeSkillGraphs, type SkillGraphStore } from '../graphs/SkillGraphStore.js';
import type { ManifestStore } from '../manifest/ManifestStore.js';
import { disabledSkillPath } from '../provenance/ProvenanceResolver.js';
import { moveSkillEntry, pruneEmptyParentDirs } from '../toggle/SkillToggler.js';

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

export interface MoveSkillItem {
  readonly skill: Skill;
  readonly sourceScope: Scope;
  readonly targetScope: Scope;
}

export class SkillMover {
  constructor(
    private readonly fs: FileSystem,
    private readonly manifestStore: ManifestStore,
    private readonly explanationStore?: ExplanationStore,
    private readonly graphStore?: SkillGraphStore,
  ) {}

  async moveSkills(params: {
    readonly items: readonly MoveSkillItem[];
    readonly allSkills: readonly Skill[];
    readonly replace: boolean;
    readonly dryRun: boolean;
    readonly recreateSetName?: string;
  }): Promise<MoveBatchResult> {
    const moved: MoveOutcome[] = [];
    const skipped: MoveOutcome[] = [];
    const blocked: MoveOutcome[] = [];
    const warnings: string[] = [];

    const movedItems: {
      readonly skill: Skill;
      readonly sourceScope: Scope;
      readonly targetScope: Scope;
      readonly replacedTargetSkills: readonly Skill[];
    }[] = [];

    const globalDemotedActiveNames: string[] = [];

    for (const { skill, sourceScope, targetScope } of params.items) {
      const sourcePath = skill.physicalState === 'active' ? skill.activePath : skill.disabledPath;
      const targetPath =
        skill.physicalState === 'active'
          ? path.join(targetScope.activeDir, skill.name)
          : disabledSkillPath(targetScope.disabledDir, skill.namespace, skill.name);
      const buildOutcome = (
        action: MoveOutcome['action'],
        isSymlink: boolean,
        reason?: string,
      ): MoveOutcome => ({
        skillName: skill.name,
        qualifiedId: skill.qualifiedId,
        sourceScopeId: sourceScope.id,
        sourceScopeLabel: sourceScope.label,
        targetScopeId: targetScope.id,
        targetScopeLabel: targetScope.label,
        sourcePath,
        targetPath,
        physicalState: skill.physicalState,
        isSymlink,
        action,
        ...(reason !== undefined ? { reason } : {}),
      });

      if (sourceScope.id === targetScope.id) {
        skipped.push(buildOutcome('skipped', skill.isSymlink, `Already in ${targetScope.label}`));
        continue;
      }

      if (skill.isConflicted) {
        blocked.push(
          buildOutcome(
            'blocked',
            skill.isSymlink,
            `Skill "${skill.qualifiedId}" is conflicted in ${sourceScope.label}. Resolve the conflict first.`,
          ),
        );
        continue;
      }

      const stat = await this.fs.lstat(sourcePath);
      if (stat === null) {
        skipped.push(buildOutcome('skipped', skill.isSymlink, 'Source path not found on disk'));
        continue;
      }

      const targetMatches = params.allSkills.filter(
        (s) => s.scopeId === targetScope.id && s.name === skill.name,
      );
      const targetPathExists = (await this.fs.lstat(targetPath)) !== null;
      const hasCollision = targetMatches.length > 0 || targetPathExists;

      if (hasCollision && !params.replace) {
        blocked.push(
          buildOutcome(
            'blocked',
            stat.isSymbolicLink,
            `Destination collision: "${skill.name}" already exists in ${targetScope.label}. Pass --replace to overwrite.`,
          ),
        );
        continue;
      }

      if (!params.dryRun) {
        if (hasCollision && params.replace) {
          for (const existing of targetMatches) {
            const existingPath =
              existing.physicalState === 'active' ? existing.activePath : existing.disabledPath;
            const exStat = await this.fs.lstat(existingPath);
            if (exStat !== null) {
              await this.fs.rm(existingPath, {
                recursive: !exStat.isSymbolicLink,
                force: true,
              });
              if (existing.physicalState === 'disabled') {
                await pruneEmptyParentDirs(this.fs, existingPath, targetScope.disabledDir);
              }
            }
          }
          const leftover = await this.fs.lstat(targetPath);
          if (leftover !== null) {
            await this.fs.rm(targetPath, {
              recursive: !leftover.isSymbolicLink,
              force: true,
            });
          }
        }

        await moveSkillEntry(this.fs, sourcePath, targetPath);
        if (skill.physicalState === 'disabled') {
          await pruneEmptyParentDirs(this.fs, sourcePath, sourceScope.disabledDir);
        }
      }

      if (sourceScope.kind === 'global' && skill.physicalState === 'active') {
        globalDemotedActiveNames.push(skill.name);
      }

      moved.push(buildOutcome(hasCollision ? 'replaced' : 'moved', stat.isSymbolicLink));

      movedItems.push({
        skill,
        sourceScope,
        targetScope,
        replacedTargetSkills: targetMatches,
      });
    }

    if (globalDemotedActiveNames.length > 0) {
      warnings.push(
        `Demoted ${globalDemotedActiveNames.length} active global skill(s) (${globalDemotedActiveNames.join(', ')}): external harness symlinks (for example, ~/.gemini/antigravity/skills/ or ~/.claude/skills/) are not modified by SkillBase and may need refreshing.`,
      );
    }

    let manifestUpdated = false;
    let lockfileUpdated = false;
    let explanationsUpdated = false;
    let graphsUpdated = false;

    if (!params.dryRun && movedItems.length > 0) {
      // Group moved items by (sourceScope, targetScope) pairs
      const pairs = new Map<
        string,
        {
          readonly sourceScope: Scope;
          readonly targetScope: Scope;
          readonly items: typeof movedItems;
        }
      >();
      for (const item of movedItems) {
        const key = `${item.sourceScope.id}\0${item.targetScope.id}`;
        const existing = pairs.get(key);
        if (existing === undefined) {
          pairs.set(key, {
            sourceScope: item.sourceScope,
            targetScope: item.targetScope,
            items: [item],
          });
        } else {
          existing.items.push(item);
        }
      }

      const movedQualifiedByScope = new Map<string, Set<string>>();
      for (const item of movedItems) {
        const set = movedQualifiedByScope.get(item.sourceScope.id) ?? new Set<string>();
        set.add(item.skill.qualifiedId);
        movedQualifiedByScope.set(item.sourceScope.id, set);
      }

      for (const pair of pairs.values()) {
        const { sourceScope, targetScope, items } = pair;

        if (
          await this.migrateManifests(
            sourceScope,
            targetScope,
            items,
            params.recreateSetName,
            warnings,
          )
        ) {
          manifestUpdated = true;
        }

        if (await this.migrateLockfiles(sourceScope, targetScope, items, warnings)) {
          lockfileUpdated = true;
        }

        // Compute which namespaces still have remaining skills in sourceScope after this batch
        const movedIdsInSource = movedQualifiedByScope.get(sourceScope.id) ?? new Set<string>();
        const remainingNamespacesInSource = new Set<string>();
        for (const s of params.allSkills) {
          if (
            s.scopeId === sourceScope.id &&
            s.namespace !== null &&
            !movedIdsInSource.has(s.qualifiedId)
          ) {
            remainingNamespacesInSource.add(s.namespace);
          }
        }

        if (
          await this.migrateExplanations(
            sourceScope,
            targetScope,
            items,
            remainingNamespacesInSource,
            warnings,
          )
        ) {
          explanationsUpdated = true;
        }

        if (
          await this.migrateGraphs(
            sourceScope,
            targetScope,
            items,
            remainingNamespacesInSource,
            warnings,
          )
        ) {
          graphsUpdated = true;
        }
      }
    }

    return {
      dryRun: params.dryRun,
      moved,
      skipped,
      blocked,
      manifestUpdated,
      lockfileUpdated,
      explanationsUpdated,
      graphsUpdated,
      warnings,
    };
  }

  private async migrateManifests(
    sourceScope: Scope,
    targetScope: Scope,
    items: readonly {
      readonly skill: Skill;
      readonly replacedTargetSkills: readonly Skill[];
    }[],
    recreateSetName: string | undefined,
    warnings: string[],
  ): Promise<boolean> {
    const srcRead = await this.manifestStore.readManifest(sourceScope.manifestPath);
    const dstRead = await this.manifestStore.readManifest(targetScope.manifestPath);
    if (!srcRead.ok) {
      warnings.push(`Skipped source manifest migration: ${srcRead.error.message}`);
      return false;
    }
    if (!dstRead.ok) {
      warnings.push(`Skipped target manifest migration: ${dstRead.error.message}`);
      return false;
    }

    const srcManifest = srcRead.value;
    const dstManifest = dstRead.value;

    const srcNamespaces: Record<string, string> = { ...srcManifest.namespaces };
    const srcActiveProv: Record<string, ActiveProvenanceEntry> = {
      ...(srcManifest.activeProvenance ?? {}),
    };
    const srcSets: Record<string, string[]> = {};
    for (const [setName, members] of Object.entries(srcManifest.sets)) {
      srcSets[setName] = [...members];
    }

    const dstNamespaces: Record<string, string> = { ...dstManifest.namespaces };
    const dstActiveProv: Record<string, ActiveProvenanceEntry> = {
      ...(dstManifest.activeProvenance ?? {}),
    };
    const dstSets: Record<string, string[]> = {};
    for (const [setName, members] of Object.entries(dstManifest.sets)) {
      dstSets[setName] = [...members];
    }

    let srcChanged = false;
    let dstChanged = false;
    const movedQualifiedIds = new Set<string>();

    for (const { skill, replacedTargetSkills } of items) {
      movedQualifiedIds.add(skill.qualifiedId);

      // Clear stale target provenance and set references for replaced destination copies
      for (const rep of replacedTargetSkills) {
        if (dstNamespaces[rep.name] !== undefined) {
          delete dstNamespaces[rep.name];
          dstChanged = true;
        }
        if (dstActiveProv[rep.name] !== undefined) {
          delete dstActiveProv[rep.name];
          dstChanged = true;
        }
        if (rep.qualifiedId !== skill.qualifiedId) {
          for (const setName of Object.keys(dstSets)) {
            const next = (dstSets[setName] ?? []).filter((m) => m !== rep.qualifiedId);
            if (next.length !== (dstSets[setName] ?? []).length) {
              dstSets[setName] = next;
              dstChanged = true;
            }
          }
        }
      }

      // Migrate manual namespace override
      if (srcNamespaces[skill.name] !== undefined) {
        dstNamespaces[skill.name] = srcNamespaces[skill.name]!;
        delete srcNamespaces[skill.name];
        srcChanged = true;
        dstChanged = true;
      }

      // Migrate activeProvenance entry
      if (srcActiveProv[skill.name] !== undefined) {
        dstActiveProv[skill.name] = srcActiveProv[skill.name]!;
        delete srcActiveProv[skill.name];
        srcChanged = true;
        dstChanged = true;
      } else if (
        skill.physicalState === 'active' &&
        skill.namespace !== null &&
        skill.namespaceSource !== 'lockfile' &&
        skill.namespaceSource !== 'frontmatter' &&
        dstNamespaces[skill.name] === undefined
      ) {
        dstActiveProv[skill.name] = {
          namespace: skill.namespace,
          contentHash: skill.contentHash,
        };
        dstChanged = true;
      }
    }

    // Prune moved qualifiedIds from source sets
    for (const setName of Object.keys(srcSets)) {
      const prev = srcSets[setName] ?? [];
      const next = prev.filter((member) => !movedQualifiedIds.has(member));
      if (next.length !== prev.length) {
        srcSets[setName] = next;
        srcChanged = true;
      }
    }

    // Recreate set in target scope when moving via --set <name>
    if (recreateSetName !== undefined && movedQualifiedIds.size > 0) {
      const prevTargetMembers = dstSets[recreateSetName] ?? [];
      const merged = [...new Set([...prevTargetMembers, ...movedQualifiedIds])].sort((a, b) =>
        a.localeCompare(b),
      );
      dstSets[recreateSetName] = merged;
      dstChanged = true;
    }

    if (srcChanged) {
      const nextSrc: Manifest = {
        schemaVersion: 2,
        namespaces: srcNamespaces,
        activeProvenance: srcActiveProv,
        sets: srcSets,
      };
      await this.manifestStore.writeManifest(sourceScope.manifestPath, nextSrc);
    }

    if (dstChanged) {
      const nextDst: Manifest = {
        schemaVersion: 2,
        namespaces: dstNamespaces,
        activeProvenance: dstActiveProv,
        sets: dstSets,
      };
      await this.manifestStore.writeManifest(targetScope.manifestPath, nextDst);
    }

    return srcChanged || dstChanged;
  }

  private async migrateLockfiles(
    sourceScope: Scope,
    targetScope: Scope,
    items: readonly {
      readonly skill: Skill;
      readonly replacedTargetSkills: readonly Skill[];
    }[],
    warnings: string[],
  ): Promise<boolean> {
    const movedNames = new Set(items.map((i) => i.skill.name));
    const replacedNames = new Set<string>();
    for (const item of items) {
      for (const rep of item.replacedTargetSkills) {
        replacedNames.add(rep.name);
      }
    }
    const extractedEntries: Record<string, unknown> = {};
    let updated = false;

    for (const lockfilePath of sourceScope.lockfilePaths) {
      if (!(await this.fs.exists(lockfilePath))) {
        continue;
      }
      try {
        const raw = await this.fs.readFile(lockfilePath);
        const parsed: unknown = JSON.parse(raw);
        if (!isRecord(parsed) || !isRecord(parsed.skills)) {
          continue;
        }
        const skillsMap = { ...parsed.skills };
        let changed = false;
        for (const name of movedNames) {
          if (Object.prototype.hasOwnProperty.call(skillsMap, name)) {
            if (extractedEntries[name] === undefined) {
              extractedEntries[name] = skillsMap[name];
            }
            delete skillsMap[name];
            changed = true;
          }
        }
        if (changed) {
          const nextDoc = { ...parsed, skills: skillsMap };
          await this.fs.writeFile(lockfilePath, `${JSON.stringify(nextDoc, null, 2)}\n`);
          updated = true;
        }
      } catch (lockErr) {
        const msg = lockErr instanceof Error ? lockErr.message : String(lockErr);
        warnings.push(`Could not update source lockfile at ${lockfilePath}: ${msg}`);
      }
    }

    // Prune replaced target lockfile entries that are not being replaced by an incoming lockfile entry
    for (const targetLockPath of targetScope.lockfilePaths) {
      if (!(await this.fs.exists(targetLockPath))) {
        continue;
      }
      try {
        const raw = await this.fs.readFile(targetLockPath);
        const parsed: unknown = JSON.parse(raw);
        if (!isRecord(parsed) || !isRecord(parsed.skills)) {
          continue;
        }
        const skillsMap = { ...parsed.skills };
        let changed = false;
        for (const name of replacedNames) {
          if (
            extractedEntries[name] === undefined &&
            Object.prototype.hasOwnProperty.call(skillsMap, name)
          ) {
            delete skillsMap[name];
            changed = true;
          }
        }
        if (changed) {
          await this.fs.writeFile(
            targetLockPath,
            `${JSON.stringify({ ...parsed, skills: skillsMap }, null, 2)}\n`,
          );
          updated = true;
        }
      } catch (lockErr) {
        const msg = lockErr instanceof Error ? lockErr.message : String(lockErr);
        warnings.push(`Could not update target lockfile at ${targetLockPath}: ${msg}`);
      }
    }

    if (Object.keys(extractedEntries).length === 0) {
      return updated;
    }

    // Write extracted entries into target scope's primary lockfile
    const targetLockPath = targetScope.lockfilePaths[0];
    if (targetLockPath === undefined) {
      return updated;
    }

    try {
      let targetDoc: Record<string, unknown> = { version: 2, skills: {} };
      if (await this.fs.exists(targetLockPath)) {
        const raw = await this.fs.readFile(targetLockPath);
        const parsed: unknown = JSON.parse(raw);
        if (isRecord(parsed) && isRecord(parsed.skills)) {
          targetDoc = { ...parsed, skills: { ...parsed.skills } };
        }
      }
      const nextTargetSkills = { ...(targetDoc.skills as Record<string, unknown>) };
      for (const [name, entry] of Object.entries(extractedEntries)) {
        nextTargetSkills[name] = entry;
      }
      const sortedTargetSkills: Record<string, unknown> = {};
      for (const k of Object.keys(nextTargetSkills).sort((a, b) => a.localeCompare(b))) {
        sortedTargetSkills[k] = nextTargetSkills[k];
      }
      const nextTargetDoc = { ...targetDoc, skills: sortedTargetSkills };
      await this.fs.mkdir(path.dirname(targetLockPath), { recursive: true });
      await this.fs.writeFile(targetLockPath, `${JSON.stringify(nextTargetDoc, null, 2)}\n`);
      return true;
    } catch (lockErr) {
      const msg = lockErr instanceof Error ? lockErr.message : String(lockErr);
      warnings.push(`Could not update target lockfile at ${targetLockPath}: ${msg}`);
      return updated;
    }
  }

  private async migrateExplanations(
    sourceScope: Scope,
    targetScope: Scope,
    items: readonly {
      readonly skill: Skill;
      readonly replacedTargetSkills: readonly Skill[];
    }[],
    remainingNamespacesInSource: ReadonlySet<string>,
    warnings: string[],
  ): Promise<boolean> {
    if (this.explanationStore === undefined) {
      return false;
    }
    const srcExists = await this.fs.exists(sourceScope.explanationsPath);
    const dstExists = await this.fs.exists(targetScope.explanationsPath);
    const hasReplaced = items.some((i) => i.replacedTargetSkills.length > 0);
    if (!srcExists && !(dstExists && hasReplaced)) {
      return false;
    }

    const srcRead = srcExists
      ? await this.explanationStore.readResilient(sourceScope.explanationsPath)
      : { document: { schemaVersion: 2 as const, skills: {}, namespaces: {} }, warning: null };
    if (srcRead.warning !== null) {
      warnings.push(srcRead.warning);
      return false;
    }
    const dstRead = dstExists
      ? await this.explanationStore.readResilient(targetScope.explanationsPath)
      : { document: { schemaVersion: 2 as const, skills: {}, namespaces: {} }, warning: null };
    if (dstRead.warning !== null) {
      warnings.push(dstRead.warning);
    }

    const srcSkills = { ...srcRead.document.skills };
    const srcNamespaces = { ...srcRead.document.namespaces };
    const dstSkills = { ...dstRead.document.skills };
    const dstNamespaces = { ...dstRead.document.namespaces };

    let srcChanged = false;
    let dstChanged = false;
    const affectedNamespaces = new Set<string>();

    for (const { skill, replacedTargetSkills } of items) {
      for (const rep of replacedTargetSkills) {
        if (dstSkills[rep.qualifiedId] !== undefined) {
          delete dstSkills[rep.qualifiedId];
          dstChanged = true;
        }
      }
      if (skill.namespace !== null) {
        affectedNamespaces.add(skill.namespace);
      }
      const entry = srcSkills[skill.qualifiedId];
      if (entry !== undefined) {
        dstSkills[skill.qualifiedId] = entry;
        delete srcSkills[skill.qualifiedId];
        srcChanged = true;
        dstChanged = true;
      }
    }

    for (const ns of affectedNamespaces) {
      const guide = srcNamespaces[ns];
      if (guide !== undefined) {
        dstNamespaces[ns] = guide;
        dstChanged = true;
        if (!remainingNamespacesInSource.has(ns)) {
          delete srcNamespaces[ns];
          srcChanged = true;
        }
      }
    }

    if (srcChanged) {
      const nextSrc: ExplanationsDocument = {
        schemaVersion: 2,
        skills: srcSkills,
        namespaces: srcNamespaces,
      };
      await this.fs.mkdir(path.dirname(sourceScope.explanationsPath), { recursive: true });
      await this.fs.writeFile(sourceScope.explanationsPath, serializeExplanations(nextSrc));
    }
    if (dstChanged) {
      const nextDst: ExplanationsDocument = {
        schemaVersion: 2,
        skills: dstSkills,
        namespaces: dstNamespaces,
      };
      await this.fs.mkdir(path.dirname(targetScope.explanationsPath), { recursive: true });
      await this.fs.writeFile(targetScope.explanationsPath, serializeExplanations(nextDst));
    }

    return srcChanged || dstChanged;
  }

  private async migrateGraphs(
    sourceScope: Scope,
    targetScope: Scope,
    items: readonly { readonly skill: Skill }[],
    remainingNamespacesInSource: ReadonlySet<string>,
    warnings: string[],
  ): Promise<boolean> {
    if (this.graphStore === undefined) {
      return false;
    }
    if (!(await this.fs.exists(sourceScope.graphsPath))) {
      return false;
    }

    const srcRead = await this.graphStore.readResilient(sourceScope.graphsPath);
    if (srcRead.warning !== null) {
      warnings.push(srcRead.warning);
      return false;
    }
    const dstRead = await this.graphStore.readResilient(targetScope.graphsPath);
    if (dstRead.warning !== null) {
      warnings.push(dstRead.warning);
    }

    const srcNamespaces = { ...srcRead.document.namespaces };
    const dstNamespaces = { ...dstRead.document.namespaces };
    const affectedNamespaces = new Set<string>();
    for (const { skill } of items) {
      if (skill.namespace !== null) {
        affectedNamespaces.add(skill.namespace);
      }
    }

    let srcChanged = false;
    let dstChanged = false;
    for (const ns of affectedNamespaces) {
      const graph = srcNamespaces[ns];
      if (graph !== undefined) {
        dstNamespaces[ns] = graph;
        dstChanged = true;
        if (!remainingNamespacesInSource.has(ns)) {
          delete srcNamespaces[ns];
          srcChanged = true;
        }
      }
    }

    if (srcChanged) {
      const nextSrc: SkillGraphsDocument = {
        schemaVersion: 1,
        namespaces: srcNamespaces,
      };
      await this.fs.mkdir(path.dirname(sourceScope.graphsPath), { recursive: true });
      await this.fs.writeFile(sourceScope.graphsPath, serializeSkillGraphs(nextSrc));
    }
    if (dstChanged) {
      const nextDst: SkillGraphsDocument = {
        schemaVersion: 1,
        namespaces: dstNamespaces,
      };
      await this.fs.mkdir(path.dirname(targetScope.graphsPath), { recursive: true });
      await this.fs.writeFile(targetScope.graphsPath, serializeSkillGraphs(nextDst));
    }

    return srcChanged || dstChanged;
  }
}
