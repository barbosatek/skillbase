import path from 'node:path';
import type {
  DomainError,
  Result,
  Skill,
  ToggleBatchResult,
  ToggleOutcome,
} from '../domain/types.js';
import { err, ok } from '../domain/types.js';
import type { FileSystem } from '../fs/FileSystem.js';

export async function moveSkillEntry(
  fs: FileSystem,
  oldPath: string,
  newPath: string,
): Promise<void> {
  const linkInfo = await fs.lstat(oldPath);
  if (linkInfo?.isSymbolicLink) {
    const rawTarget = await fs.readlink(oldPath);
    if (
      !path.isAbsolute(rawTarget) &&
      path.dirname(path.resolve(oldPath)) !== path.dirname(path.resolve(newPath))
    ) {
      const resolvedTarget = path.resolve(path.dirname(oldPath), rawTarget);
      let adjustedTarget = path.relative(path.dirname(newPath), resolvedTarget);
      if (rawTarget.includes('/') && !rawTarget.includes('\\')) {
        adjustedTarget = adjustedTarget.replace(/\\/g, '/');
      }
      await fs.symlink(adjustedTarget, newPath);
      await fs.rm(oldPath, { recursive: false, force: true });
      return;
    }
  }
  await fs.rename(oldPath, newPath);
}

export async function pruneEmptyParentDirs(
  fs: FileSystem,
  childPath: string,
  stopAtRootDir: string,
): Promise<void> {
  const rootResolved = path.resolve(stopAtRootDir);
  let current = path.resolve(path.dirname(childPath));
  while (current !== rootResolved && current.startsWith(`${rootResolved}${path.sep}`)) {
    const entries = await fs.readdir(current);
    if (entries.length > 0) {
      break;
    }
    await fs.rm(current, { recursive: true, force: true });
    const parent = path.dirname(current);
    if (parent === current) {
      break;
    }
    current = parent;
  }
}

export class SkillToggler {
  constructor(private readonly fs: FileSystem) {}

  async enableSkill(
    skill: Skill,
    disabledRootDir: string = path.dirname(skill.disabledPath),
    activeRival?: Skill,
  ): Promise<Result<ToggleOutcome, DomainError>> {
    if (skill.physicalState === 'active') {
      const activeExists = await this.fs.exists(skill.activePath);
      if (!activeExists) {
        return err({
          code: 'SkillNotFound',
          message: `Skill "${skill.qualifiedId}" does not exist on disk in ${skill.scopeLabel}.`,
          details: {
            skillName: skill.name,
            qualifiedId: skill.qualifiedId,
            scopeId: skill.scopeId,
          },
        });
      }
      return ok({
        skillName: skill.name,
        qualifiedId: skill.qualifiedId,
        scopeId: skill.scopeId,
        action: 'skipped',
        reason: 'Already enabled',
      });
    }

    const disabledExists = await this.fs.exists(skill.disabledPath);
    if (!disabledExists) {
      return err({
        code: 'SkillNotFound',
        message: `Skill "${skill.qualifiedId}" does not exist on disk in ${skill.scopeLabel}.`,
        details: { skillName: skill.name, qualifiedId: skill.qualifiedId, scopeId: skill.scopeId },
      });
    }

    const activeExists = await this.fs.exists(skill.activePath);
    if (activeExists) {
      if (activeRival === undefined || activeRival.namespace === skill.namespace) {
        return err({
          code: 'SameNamespaceDuplicate',
          message: `Same-namespace duplicate conflict for "${skill.qualifiedId}" in ${skill.scopeLabel}: exists in both active and disabled directories. Run "skillbase resolve ${skill.name} --keep newer|older|active|disabled".`,
          details: {
            skillName: skill.name,
            qualifiedId: skill.qualifiedId,
            scopeId: skill.scopeId,
            activePath: skill.activePath,
            disabledPath: skill.disabledPath,
          },
        });
      }

      const rivalTargetExists = await this.fs.exists(activeRival.disabledPath);
      if (rivalTargetExists) {
        return err({
          code: 'SameNamespaceDuplicate',
          message: `Cannot swap "${activeRival.qualifiedId}" to disabled in ${skill.scopeLabel}: "${activeRival.disabledPath}" already exists. Resolve the duplicate first.`,
          details: {
            skillName: activeRival.name,
            qualifiedId: activeRival.qualifiedId,
            scopeId: skill.scopeId,
          },
        });
      }

      // Two-phase atomic swap: park active rival in its namespaced disabled folder first.
      await moveSkillEntry(this.fs, activeRival.activePath, activeRival.disabledPath);
      try {
        await moveSkillEntry(this.fs, skill.disabledPath, skill.activePath);
      } catch (moveErr) {
        await moveSkillEntry(this.fs, activeRival.disabledPath, activeRival.activePath);
        throw moveErr;
      }
      await pruneEmptyParentDirs(this.fs, skill.disabledPath, disabledRootDir);

      return ok({
        skillName: skill.name,
        qualifiedId: skill.qualifiedId,
        scopeId: skill.scopeId,
        action: 'enabled',
        swappedFrom: activeRival.qualifiedId,
      });
    }

    await moveSkillEntry(this.fs, skill.disabledPath, skill.activePath);
    await pruneEmptyParentDirs(this.fs, skill.disabledPath, disabledRootDir);
    return ok({
      skillName: skill.name,
      qualifiedId: skill.qualifiedId,
      scopeId: skill.scopeId,
      action: 'enabled',
    });
  }

  async disableSkill(skill: Skill): Promise<Result<ToggleOutcome, DomainError>> {
    if (skill.physicalState === 'disabled') {
      const disabledExists = await this.fs.exists(skill.disabledPath);
      if (!disabledExists) {
        return err({
          code: 'SkillNotFound',
          message: `Skill "${skill.qualifiedId}" does not exist on disk in ${skill.scopeLabel}.`,
          details: {
            skillName: skill.name,
            qualifiedId: skill.qualifiedId,
            scopeId: skill.scopeId,
          },
        });
      }
      return ok({
        skillName: skill.name,
        qualifiedId: skill.qualifiedId,
        scopeId: skill.scopeId,
        action: 'skipped',
        reason: 'Already disabled',
      });
    }

    const activeExists = await this.fs.exists(skill.activePath);
    if (!activeExists) {
      return err({
        code: 'SkillNotFound',
        message: `Skill "${skill.qualifiedId}" does not exist on disk in ${skill.scopeLabel}.`,
        details: { skillName: skill.name, qualifiedId: skill.qualifiedId, scopeId: skill.scopeId },
      });
    }

    const targetDisabledExists = await this.fs.exists(skill.disabledPath);
    if (targetDisabledExists) {
      return err({
        code: 'SameNamespaceDuplicate',
        message: `Same-namespace duplicate conflict for "${skill.qualifiedId}" in ${skill.scopeLabel}: disabled copy already exists at ${skill.disabledPath}. Run "skillbase resolve ${skill.name} --keep newer|older|active|disabled".`,
        details: {
          skillName: skill.name,
          qualifiedId: skill.qualifiedId,
          scopeId: skill.scopeId,
          activePath: skill.activePath,
          disabledPath: skill.disabledPath,
        },
      });
    }

    await moveSkillEntry(this.fs, skill.activePath, skill.disabledPath);
    return ok({
      skillName: skill.name,
      qualifiedId: skill.qualifiedId,
      scopeId: skill.scopeId,
      action: 'disabled',
    });
  }

  async toggleBatch(
    skills: readonly Skill[],
    mode: 'enable' | 'disable',
    disabledRootDirByScope: ReadonlyMap<string, string> = new Map(),
  ): Promise<ToggleBatchResult> {
    const succeeded: ToggleOutcome[] = [];
    const skipped: ToggleOutcome[] = [];
    const conflicts: ToggleOutcome[] = [];
    const warnings: string[] = [];

    for (const skill of skills) {
      const disabledRootDir =
        disabledRootDirByScope.get(skill.scopeId) ?? path.dirname(skill.disabledPath);
      const outcomeResult =
        mode === 'enable'
          ? await this.enableSkill(skill, disabledRootDir)
          : await this.disableSkill(skill);

      if (outcomeResult.ok) {
        if (outcomeResult.value.action === 'skipped') {
          skipped.push(outcomeResult.value);
        } else {
          succeeded.push(outcomeResult.value);
        }
      } else if (
        outcomeResult.error.code === 'SkillConflict' ||
        outcomeResult.error.code === 'SameNamespaceDuplicate'
      ) {
        conflicts.push({
          skillName: skill.name,
          qualifiedId: skill.qualifiedId,
          scopeId: skill.scopeId,
          action: 'conflict',
          reason: outcomeResult.error.message,
        });
        warnings.push(outcomeResult.error.message);
      } else {
        skipped.push({
          skillName: skill.name,
          qualifiedId: skill.qualifiedId,
          scopeId: skill.scopeId,
          action: 'skipped',
          reason: outcomeResult.error.message,
        });
      }
    }

    return { succeeded, skipped, conflicts, warnings };
  }
}
