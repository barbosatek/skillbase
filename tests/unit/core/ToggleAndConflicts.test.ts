import { describe, expect, it } from 'vitest';
import { SkillBaseService } from '@skillbase/core';
import { InMemoryFileSystem } from '../../helpers/InMemoryFileSystem.js';

describe('SkillBaseService toggling and conflict resolution', () => {
  it('Given an active skill, when disableSkill and enableSkill run, then it moves safely between active and sibling disabled directories and skips idempotent calls', async () => {
    // Arrange
    const fs = new InMemoryFileSystem({
      '/repo/.agents/skills/tdd/SKILL.md': '---\nname: tdd\n---\n# TDD body',
      '/repo/.agents/skills/tdd/extra.md': 'extra asset',
    });
    const service = new SkillBaseService({ fs, homeDir: '/home/dev', cwd: '/repo' });

    // Act
    const disableRes = await service.disableSkill('tdd');
    const disableAgain = await service.disableSkill('tdd');
    const disabledContent = await fs.readFile(
      '/repo/.agents/skills-disabled/unassigned/tdd/extra.md',
    );
    const enableRes = await service.enableSkill('tdd');
    const enableAgain = await service.enableSkill('tdd');

    // Assert
    expect(disableRes).toEqual({
      ok: true,
      value: expect.objectContaining({ skillName: 'tdd', action: 'disabled' }),
    });
    expect(disableAgain).toEqual({
      ok: true,
      value: expect.objectContaining({ skillName: 'tdd', action: 'skipped' }),
    });
    expect(disabledContent).toBe('extra asset');
    expect(enableRes).toEqual({
      ok: true,
      value: expect.objectContaining({ skillName: 'tdd', action: 'enabled' }),
    });
    expect(enableAgain).toEqual({
      ok: true,
      value: expect.objectContaining({ skillName: 'tdd', action: 'skipped' }),
    });
  });

  it('Given a relative symlink skill, when disabled and re-enabled, then the symlink target stays intact', async () => {
    // Arrange
    const fs = new InMemoryFileSystem({
      '/repo/shared/tdd-src/SKILL.md': '---\nname: tdd\n---\n',
    });
    fs.setSymlinkSync('../../shared/tdd-src', '/repo/.agents/skills/tdd');
    const service = new SkillBaseService({ fs, homeDir: '/home/dev', cwd: '/repo' });

    // Act
    const disabled = await service.disableSkill('tdd');
    const linkWhileDisabled = await fs.readlink('/repo/.agents/skills-disabled/unassigned/tdd');
    const enabled = await service.enableSkill('tdd');
    const linkWhileEnabled = await fs.readlink('/repo/.agents/skills/tdd');

    // Assert
    expect(disabled.ok).toBe(true);
    expect(linkWhileDisabled).toBe('../../../shared/tdd-src');
    expect(enabled.ok).toBe(true);
    expect(linkWhileEnabled).toBe('../../shared/tdd-src');
  });

  it('Given a same-namespace duplicate skill existing in both active and disabled folders, when toggling, then SameNamespaceDuplicate is returned without overwriting and resolveConflict cleans up the chosen side', async () => {
    // Arrange
    const fs = new InMemoryFileSystem({
      '/repo/.agents/skills/dup/SKILL.md': '---\nname: dup\ndescription: Active version\n---\n',
      '/repo/.agents/skills-disabled/unassigned/dup/SKILL.md':
        '---\nname: dup\ndescription: Disabled version\n---\n',
      '/repo/.agents/skills/dup2/SKILL.md': '---\nname: dup2\n---\n',
      '/repo/.agents/skills-disabled/unassigned/dup2/SKILL.md': '---\nname: dup2\n---\n',
      '/repo/.agents/skills/clean/SKILL.md': '---\nname: clean\n---\n',
    });
    const service = new SkillBaseService({ fs, homeDir: '/home/dev', cwd: '/repo' });

    // Act
    const disableErr = await service.disableSkill('dup');
    const enableErr = await service.enableSkill('dup');
    const keepActive = await service.resolveConflict('dup', 'active');
    const keepDisabled = await service.resolveConflict('dup2', 'disabled');
    const notConflicted = await service.resolveConflict('clean', 'active');

    // Assert
    expect(disableErr.ok).toBe(false);
    if (!disableErr.ok) expect(disableErr.error.code).toBe('SameNamespaceDuplicate');
    expect(enableErr.ok).toBe(false);
    if (!enableErr.ok) expect(enableErr.error.code).toBe('SameNamespaceDuplicate');

    expect(keepActive.ok).toBe(true);
    if (keepActive.ok) {
      expect(keepActive.value.keptQualifiedId).toBe('unassigned/dup');
      expect(keepActive.value.action).toBe('resolved');
    }
    expect(await fs.exists('/repo/.agents/skills-disabled/unassigned/dup')).toBe(false);

    expect(keepDisabled.ok).toBe(true);
    if (keepDisabled.ok) {
      expect(keepDisabled.value.keptQualifiedId).toBe('unassigned/dup2');
      expect(keepDisabled.value.action).toBe('resolved');
    }
    expect(await fs.exists('/repo/.agents/skills/dup2')).toBe(false);

    expect(notConflicted.ok).toBe(false);
    if (!notConflicted.ok) expect(notConflicted.error.code).toBe('InvalidArgument');
  });

  it('Given skills in a namespace with mixed statuses, when disableNamespace and enableNamespace run, then batch results partition succeeded, skipped, and conflicts', async () => {
    // Arrange
    const fs = new InMemoryFileSystem({
      '/repo/skills-lock.json': JSON.stringify({
        skills: {
          a: { source: 'mattpocock/skills' },
          b: { source: 'mattpocock/skills' },
          c: { source: 'mattpocock/skills' },
        },
      }),
      '/repo/.agents/skills/a/SKILL.md': '---\nname: a\n---\n',
      '/repo/.agents/skills-disabled/mattpocock/skills/b/SKILL.md': '---\nname: b\n---\n',
      '/repo/.agents/skills/c/SKILL.md': '---\nname: c\n---\n',
      '/repo/.agents/skills-disabled/mattpocock/skills/c/SKILL.md': '---\nname: c\n---\n',
    });
    const service = new SkillBaseService({ fs, homeDir: '/home/dev', cwd: '/repo' });

    // Act
    const disabled = await service.disableNamespace('mattpocock');
    const enabled = await service.enableNamespace('mattpocock');
    const unknown = await service.disableNamespace('nobody');

    // Assert
    expect(disabled.ok).toBe(true);
    if (disabled.ok) {
      expect(disabled.value.succeeded.map((s) => s.skillName)).toEqual(['a']);
      expect(disabled.value.skipped.map((s) => s.skillName)).toEqual(['b']);
      expect(disabled.value.conflicts.map((s) => s.skillName)).toEqual(['c']);
    }

    expect(enabled.ok).toBe(true);
    if (enabled.ok) {
      expect(enabled.value.succeeded.map((s) => s.skillName)).toEqual(['a', 'b']);
      expect(enabled.value.conflicts.map((s) => s.skillName)).toEqual(['c']);
    }

    expect(unknown.ok).toBe(false);
    if (!unknown.ok) expect(unknown.error.code).toBe('NamespaceNotFound');
  });

  it('Given a skill path that vanished from disk before toggle runs, when SkillToggler runs enable, disable, and toggleBatch, then SkillNotFound is returned cleanly', async () => {
    // Arrange
    const fs = new InMemoryFileSystem();
    const { SkillToggler } = await import('@skillbase/core');
    const toggler = new SkillToggler(fs);
    const ghostSkill = {
      name: 'ghost',
      qualifiedId: 'unassigned/ghost',
      description: null,
      status: 'disabled' as const,
      physicalState: 'disabled' as const,
      isConflicted: false,
      conflictKind: null,
      conflictingPeerIds: [],
      modifiedAtMs: 0,
      scopeId: 'workspace:agent-skills:/repo',
      scopeKind: 'workspace' as const,
      scopeLabel: 'workspace',
      harnessId: 'agent-skills',
      namespace: null,
      namespaceSource: 'unassigned' as const,
      userInvocable: true,
      disableModelInvocation: false,
      invocationMode: 'both' as const,
      sets: [],
      activePath: '/repo/.agents/skills/ghost',
      disabledPath: '/repo/.agents/skills-disabled/unassigned/ghost',
      skillFilePath: '/repo/.agents/skills-disabled/unassigned/ghost/SKILL.md',
      isSymlink: false,
      shadowedBy: null,
      contentHash: 'ghost-hash',
      explanation: null,
      explanationStatus: 'missing' as const,
    };

    // Act
    const enRes = await toggler.enableSkill(ghostSkill);
    const disRes = await toggler.disableSkill(ghostSkill);
    const batchRes = await toggler.toggleBatch([ghostSkill], 'enable');

    // Assert
    expect(enRes.ok).toBe(false);
    if (!enRes.ok) expect(enRes.error.code).toBe('SkillNotFound');
    expect(disRes.ok).toBe(false);
    if (!disRes.ok) expect(disRes.error.code).toBe('SkillNotFound');
    expect(batchRes.skipped).toHaveLength(1);
  });
});
