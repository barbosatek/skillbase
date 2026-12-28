import type {
  ConflictResolution,
  DomainError,
  Result,
  Skill,
  SkillStatus,
  ToggleBatchResult,
  ToggleOutcome,
} from '../domain/types.js';
import { err, ok } from '../domain/types.js';
import type { FileSystem } from '../fs/FileSystem.js';

export class SkillToggler {
  constructor(private readonly fs: FileSystem) {}

  async enableSkill(skill: Skill): Promise<Result<ToggleOutcome, DomainError>> {
    const activeExists = await this.fs.exists(skill.activePath);
    const disabledExists = await this.fs.exists(skill.disabledPath);

    if (activeExists && disabledExists) {
      return err({
        code: 'SkillConflict',
        message: `Conflict detected for "${skill.name}" in ${skill.scopeLabel}: exists in both active and disabled directories. Run "skillbase resolve ${skill.name} --keep active|disabled".`,
        details: {
          skillName: skill.name,
          scopeId: skill.scopeId,
          activePath: skill.activePath,
          disabledPath: skill.disabledPath,
        },
      });
    }

    if (activeExists) {
      return ok({
        skillName: skill.name,
        scopeId: skill.scopeId,
        action: 'skipped',
        reason: 'Already enabled',
      });
    }

    if (!disabledExists) {
      return err({
        code: 'SkillNotFound',
        message: `Skill "${skill.name}" does not exist on disk in ${skill.scopeLabel}.`,
        details: { skillName: skill.name, scopeId: skill.scopeId },
      });
    }

    await this.fs.rename(skill.disabledPath, skill.activePath);
    return ok({
      skillName: skill.name,
      scopeId: skill.scopeId,
      action: 'enabled',
    });
  }

  async disableSkill(skill: Skill): Promise<Result<ToggleOutcome, DomainError>> {
    const activeExists = await this.fs.exists(skill.activePath);
    const disabledExists = await this.fs.exists(skill.disabledPath);

    if (activeExists && disabledExists) {
      return err({
        code: 'SkillConflict',
        message: `Conflict detected for "${skill.name}" in ${skill.scopeLabel}: exists in both active and disabled directories. Run "skillbase resolve ${skill.name} --keep active|disabled".`,
        details: {
          skillName: skill.name,
          scopeId: skill.scopeId,
          activePath: skill.activePath,
          disabledPath: skill.disabledPath,
        },
      });
    }

    if (disabledExists) {
      return ok({
        skillName: skill.name,
        scopeId: skill.scopeId,
        action: 'skipped',
        reason: 'Already disabled',
      });
    }

    if (!activeExists) {
      return err({
        code: 'SkillNotFound',
        message: `Skill "${skill.name}" does not exist on disk in ${skill.scopeLabel}.`,
        details: { skillName: skill.name, scopeId: skill.scopeId },
      });
    }

    await this.fs.rename(skill.activePath, skill.disabledPath);
    return ok({
      skillName: skill.name,
      scopeId: skill.scopeId,
      action: 'disabled',
    });
  }

  async toggleBatch(
    skills: readonly Skill[],
    mode: 'enable' | 'disable',
  ): Promise<ToggleBatchResult> {
    const succeeded: ToggleOutcome[] = [];
    const skipped: ToggleOutcome[] = [];
    const conflicts: ToggleOutcome[] = [];

    for (const skill of skills) {
      const outcomeResult =
        mode === 'enable' ? await this.enableSkill(skill) : await this.disableSkill(skill);

      if (outcomeResult.ok) {
        if (outcomeResult.value.action === 'skipped') {
          skipped.push(outcomeResult.value);
        } else {
          succeeded.push(outcomeResult.value);
        }
      } else if (outcomeResult.error.code === 'SkillConflict') {
        conflicts.push({
          skillName: skill.name,
          scopeId: skill.scopeId,
          action: 'conflict',
          reason: outcomeResult.error.message,
        });
      } else {
        skipped.push({
          skillName: skill.name,
          scopeId: skill.scopeId,
          action: 'skipped',
          reason: outcomeResult.error.message,
        });
      }
    }

    return { succeeded, skipped, conflicts };
  }

  async resolveConflict(
    skill: Skill,
    keep: ConflictResolution,
  ): Promise<Result<SkillStatus, DomainError>> {
    const activeExists = await this.fs.exists(skill.activePath);
    const disabledExists = await this.fs.exists(skill.disabledPath);

    if (!activeExists || !disabledExists) {
      return err({
        code: 'InvalidArgument',
        message: `Skill "${skill.name}" in ${skill.scopeLabel} is not in conflict.`,
        details: { skillName: skill.name, scopeId: skill.scopeId },
      });
    }

    if (keep === 'active') {
      await this.fs.rm(skill.disabledPath, { recursive: true, force: true });
      return ok('enabled');
    }

    await this.fs.rm(skill.activePath, { recursive: true, force: true });
    return ok('disabled');
  }
}
