import path from 'node:path';
import type { DomainError, Result, Skill, ToggleOutcome } from '../domain/types.js';
import { err, ok } from '../domain/types.js';
import type { FileSystem } from '../fs/FileSystem.js';

async function copyEntryRecursive(fs: FileSystem, srcPath: string, dstPath: string): Promise<void> {
  const info = await fs.lstat(srcPath);
  if (info === null) {
    return;
  }
  if (info.isSymbolicLink) {
    const rawTarget = await fs.readlink(srcPath);
    let adjustedTarget = rawTarget;
    if (
      !path.isAbsolute(rawTarget) &&
      path.dirname(path.resolve(srcPath)) !== path.dirname(path.resolve(dstPath))
    ) {
      const resolvedTarget = path.resolve(path.dirname(srcPath), rawTarget);
      adjustedTarget = path.relative(path.dirname(dstPath), resolvedTarget);
      if (rawTarget.includes('/') && !rawTarget.includes('\\')) {
        adjustedTarget = adjustedTarget.replace(/\\/g, '/');
      }
    }
    await fs.mkdir(path.dirname(dstPath), { recursive: true });
    await fs.symlink(adjustedTarget, dstPath);
    return;
  }
  if (info.isDirectory) {
    await fs.mkdir(dstPath, { recursive: true });
    const entries = await fs.readdir(srcPath);
    for (const entry of entries) {
      await copyEntryRecursive(fs, path.join(srcPath, entry.name), path.join(dstPath, entry.name));
    }
    return;
  }
  await fs.mkdir(path.dirname(dstPath), { recursive: true });
  const content = await fs.readFile(srcPath);
  await fs.writeFile(dstPath, content);
}

export async function moveSkillEntry(
  fs: FileSystem,
  oldPath: string,
  newPath: string,
): Promise<void> {
  await fs.mkdir(path.dirname(newPath), { recursive: true });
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
  try {
    await fs.rename(oldPath, newPath);
  } catch (renameErr) {
    const code = (renameErr as { code?: string } | null)?.code;
    if (code !== 'EXDEV') {
      throw renameErr;
    }
    await copyEntryRecursive(fs, oldPath, newPath);
    await fs.rm(oldPath, { recursive: true, force: true });
  }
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
}
