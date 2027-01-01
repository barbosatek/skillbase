import { describe, expect, it, vi } from 'vitest';
import { SkillBaseService } from '@skillbase/core';
import { InMemoryFileSystem } from '../../helpers/InMemoryFileSystem.js';

describe('SkillBaseService deletion engine', () => {
  it('Given active, disabled, and conflicted skills with manifest and lockfile entries, when deleteSkill runs, then disk copies are removed and both skillbase.json and skills-lock.json are pruned', async () => {
    // Arrange
    const fs = new InMemoryFileSystem({
      '/repo/skills-lock.json': JSON.stringify(
        {
          skills: {
            tdd: { source: 'mattpocock/skills', sourceType: 'github' },
            keep: { source: 'mattpocock/skills', sourceType: 'github' },
            dup: { source: 'mattpocock/skills', sourceType: 'github' },
          },
        },
        null,
        2,
      ),
      '/repo/.agents/skillbase.json': JSON.stringify({
        schemaVersion: 2,
        namespaces: { tdd: 'custom', keep: 'mattpocock' },
        activeProvenance: {},
        sets: { core: ['custom/tdd', 'mattpocock/keep'], extra: ['mattpocock/skills/dup'] },
      }),
      '/repo/.agents/skills/tdd/SKILL.md': '---\nname: tdd\n---\n',
      '/repo/.agents/skills/keep/SKILL.md': '---\nname: keep\n---\n',
      '/repo/.agents/skills-disabled/unassigned/old/SKILL.md': '---\nname: old\n---\n',
      '/repo/.agents/skills/dup/SKILL.md': '---\nname: dup\n---\nactive',
      '/repo/.agents/skills-disabled/mattpocock/skills/dup/SKILL.md':
        '---\nname: dup\n---\ndisabled',
    });
    const service = new SkillBaseService({ fs, homeDir: '/home/dev', cwd: '/repo' });

    // Act
    const delActive = await service.deleteSkill('tdd', { scopeFilter: 'workspace' });
    const delDisabled = await service.deleteSkill('old', { scopeFilter: 'workspace' });
    const delDupActive = await service.deleteSkill('dup', {
      scopeFilter: 'workspace',
      physicalState: 'active',
    });
    const delDupDisabled = await service.deleteSkill('dup', {
      scopeFilter: 'workspace',
      physicalState: 'disabled',
    });
    const manifestAfter = JSON.parse(await fs.readFile('/repo/.agents/skillbase.json')) as {
      namespaces: Record<string, string>;
      sets: Record<string, string[]>;
    };
    const lockAfter = JSON.parse(await fs.readFile('/repo/skills-lock.json')) as {
      skills: Record<string, unknown>;
    };

    // Assert
    expect(delActive.ok).toBe(true);
    if (delActive.ok) {
      expect(delActive.value.deleted.map((d) => d.skillName)).toEqual(['tdd']);
      expect(delActive.value.manifestUpdated).toBe(true);
      expect(delActive.value.lockfileUpdated).toBe(true);
    }
    expect(await fs.exists('/repo/.agents/skills/tdd')).toBe(false);

    expect(delDisabled.ok).toBe(true);
    expect(await fs.exists('/repo/.agents/skills-disabled/unassigned/old')).toBe(false);

    expect(delDupActive.ok).toBe(true);
    expect(delDupDisabled.ok).toBe(true);
    expect(await fs.exists('/repo/.agents/skills/dup')).toBe(false);
    expect(await fs.exists('/repo/.agents/skills-disabled/mattpocock/skills/dup')).toBe(false);

    expect(manifestAfter.namespaces).toEqual({ keep: 'mattpocock' });
    expect(manifestAfter.sets).toEqual({ core: ['mattpocock/keep'], extra: [] });
    expect(Object.keys(lockAfter.skills)).toEqual(['keep']);
    expect(await fs.exists('/repo/.agents/skills/keep/SKILL.md')).toBe(true);
  });

  it('Given a symlinked skill, when deleteSkill runs, then only the symlink entry is removed and its external target directory remains intact', async () => {
    // Arrange
    const fs = new InMemoryFileSystem({
      '/repo/vendor/external-skill/SKILL.md': '---\nname: linked\n---\nprecious target',
    });
    fs.setSymlinkSync('../../vendor/external-skill', '/repo/.agents/skills/linked');
    const service = new SkillBaseService({ fs, homeDir: '/home/dev', cwd: '/repo' });

    // Act
    const result = await service.deleteSkill('linked', { scopeFilter: 'workspace' });
    const linkExists = await fs.exists('/repo/.agents/skills/linked');
    const targetContent = await fs.readFile('/repo/vendor/external-skill/SKILL.md');

    // Assert
    expect(result.ok).toBe(true);
    expect(linkExists).toBe(false);
    expect(targetContent).toContain('precious target');
  });

  it('Given dryRun is true or a custom deleteEntry hook is supplied, when deleting, then dryRun leaves disk untouched and custom hook receives target paths', async () => {
    // Arrange
    const fs = new InMemoryFileSystem({
      '/repo/.agents/skills/a/SKILL.md': '---\nname: a\n---\n',
      '/repo/.agents/skills/b/SKILL.md': '---\nname: b\n---\n',
    });
    const trashSpy = vi.fn(async (targetPath: string) => {
      await fs.rm(targetPath, { recursive: true, force: true });
    });
    const service = new SkillBaseService({
      fs,
      homeDir: '/home/dev',
      cwd: '/repo',
      deleteEntry: trashSpy,
    });

    // Act
    const dryRes = await service.deleteSkill('a', { scopeFilter: 'workspace', dryRun: true });
    const aStillThere = await fs.exists('/repo/.agents/skills/a/SKILL.md');
    const realRes = await service.deleteSkill('b', { scopeFilter: 'workspace' });
    const bGone = !(await fs.exists('/repo/.agents/skills/b'));

    // Assert
    expect(dryRes.ok).toBe(true);
    if (dryRes.ok) {
      expect(dryRes.value.dryRun).toBe(true);
      expect(dryRes.value.deleted.map((d) => d.skillName)).toEqual(['a']);
      expect(dryRes.value.pathsRemoved).toHaveLength(1);
    }
    expect(aStillThere).toBe(true);
    expect(realRes.ok).toBe(true);
    expect(trashSpy).toHaveBeenCalledTimes(1);
    expect(bGone).toBe(true);
  });

  it('Given a malformed lockfile, when deleteSkill runs, then the skill is deleted cleanly and a non-fatal warning is reported', async () => {
    // Arrange
    const fs = new InMemoryFileSystem({
      '/repo/skills-lock.json': '{broken json',
      '/repo/.agents/skills/a/SKILL.md': '---\nname: a\n---\n',
    });
    const service = new SkillBaseService({ fs, homeDir: '/home/dev', cwd: '/repo' });

    // Act
    const result = await service.deleteSkill('a', { scopeFilter: 'workspace' });
    const rawLock = await fs.readFile('/repo/skills-lock.json');

    // Assert
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.value.warnings.length).toBeGreaterThan(0);
      expect(result.value.lockfileUpdated).toBe(false);
    }
    expect(await fs.exists('/repo/.agents/skills/a')).toBe(false);
    expect(rawLock).toBe('{broken json');
  });

  it('Given namespace, skill set, and scope group deletions with optional invocationFilter, when deleting groups, then only targeted skills are deleted and domain errors fire on missing targets', async () => {
    // Arrange
    const fs = new InMemoryFileSystem({
      '/home/dev/.agents/skills/global-one/SKILL.md': '---\nname: global-one\n---\n',
      '/repo/skills-lock.json': JSON.stringify({
        skills: {
          'grill-me': { source: 'mattpocock/skills' },
          tdd: { source: 'mattpocock/skills' },
          react: { source: 'poteto' },
        },
      }),
      '/repo/.agents/skillbase.json': JSON.stringify({
        schemaVersion: 2,
        namespaces: {},
        activeProvenance: {},
        sets: { dev: ['mattpocock/skills/tdd', 'poteto/react'] },
      }),
      '/repo/.agents/skills/grill-me/SKILL.md':
        '---\nname: grill-me\ndisable-model-invocation: true\n---\n',
      '/repo/.agents/skills/tdd/SKILL.md': '---\nname: tdd\n---\n',
      '/repo/.agents/skills/react/SKILL.md': '---\nname: react\n---\n',
    });
    const service = new SkillBaseService({ fs, homeDir: '/home/dev', cwd: '/repo' });

    // Act
    const delNsFiltered = await service.deleteNamespace('mattpocock', {
      scopeFilter: 'workspace',
      invocationFilter: 'user-only',
    });
    const delNsZeroMatch = await service.deleteNamespace('mattpocock', {
      scopeFilter: 'workspace',
      invocationFilter: 'user-only',
    });
    const delSetSkills = await service.deleteSetSkills('dev', { scopeFilter: 'workspace' });
    const delScopeGlobal = await service.deleteScopeSkills('global');
    const missingNs = await service.deleteNamespace('nobody');
    const missingSet = await service.deleteSetSkills('nonexistent');
    const missingScope = await service.deleteScopeSkills('nonexistent-scope');

    // Assert
    expect(delNsFiltered.ok).toBe(true);
    if (delNsFiltered.ok) {
      expect(delNsFiltered.value.deleted.map((d) => d.skillName)).toEqual(['grill-me']);
    }
    expect(await fs.exists('/repo/.agents/skills/tdd/SKILL.md')).toBe(false); // deleted later by delSetSkills

    expect(delNsZeroMatch.ok).toBe(true);
    if (delNsZeroMatch.ok) {
      expect(delNsZeroMatch.value.deleted).toEqual([]);
    }

    expect(delSetSkills.ok).toBe(true);
    if (delSetSkills.ok) {
      expect(delSetSkills.value.deleted.map((d) => d.skillName)).toEqual(['react', 'tdd']);
    }

    expect(delScopeGlobal.ok).toBe(true);
    if (delScopeGlobal.ok) {
      expect(delScopeGlobal.value.deleted.map((d) => d.skillName)).toEqual(['global-one']);
    }
    expect(await fs.exists('/home/dev/.agents/skills/global-one')).toBe(false);

    expect(missingNs.ok).toBe(false);
    if (!missingNs.ok) expect(missingNs.error.code).toBe('NamespaceNotFound');
    expect(missingSet.ok).toBe(false);
    if (!missingSet.ok) expect(missingSet.error.code).toBe('SetNotFound');
    expect(missingScope.ok).toBe(false);
    if (!missingScope.ok) expect(missingScope.error.code).toBe('ScopeNotFound');
  });
});
