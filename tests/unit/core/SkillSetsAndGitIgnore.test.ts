import { describe, expect, it } from 'vitest';
import { SkillBaseService } from '@skillbase/core';
import { InMemoryFileSystem } from '../../helpers/InMemoryFileSystem.js';

describe('SkillBaseService custom skill sets', () => {
  it('Given skills belonging to overlapping sets, when creating, updating, listing, and toggling sets imperatively, then derived statuses and disk state match expectations', async () => {
    // Arrange
    const fs = new InMemoryFileSystem({
      '/repo/.agents/skills/react/SKILL.md': '---\nname: react\n---\n',
      '/repo/.agents/skills/tdd/SKILL.md': '---\nname: tdd\n---\n',
      '/repo/.agents/skills-disabled/unassigned/writing/SKILL.md': '---\nname: writing\n---\n',
    });
    const service = new SkillBaseService({ fs, homeDir: '/home/dev', cwd: '/repo' });

    // Act
    const createdFe = await service.createSet('frontend');
    const createdWork = await service.createSet('work');
    const dupErr = await service.createSet('frontend');

    await service.addToSet('frontend', ['react', 'tdd']);
    await service.addToSet('work', ['tdd', 'writing']);

    const setsBefore = await service.listSets({ scopeFilter: 'workspace' });
    const disabledFe = await service.disableSet('frontend', { scopeFilter: 'workspace' });
    const setsAfterDisable = await service.listSets({ scopeFilter: 'workspace' });
    const enabledWork = await service.enableSet('work', { scopeFilter: 'workspace' });
    const removedFromWork = await service.removeFromSet('work', ['writing'], {
      scopeFilter: 'workspace',
    });
    const deletedFe = await service.deleteSet('frontend', { scopeFilter: 'workspace' });

    // Assert
    expect(createdFe.ok).toBe(true);
    expect(createdWork.ok).toBe(true);
    expect(dupErr.ok).toBe(false);
    if (!dupErr.ok) expect(dupErr.error.code).toBe('SetAlreadyExists');

    expect(setsBefore.ok).toBe(true);
    if (setsBefore.ok) {
      const byName = new Map(setsBefore.value.map((s) => [s.name, s]));
      expect(byName.get('frontend')?.status).toBe('enabled');
      expect(byName.get('work')?.status).toBe('partial');
    }

    // Imperative disable of frontend disables shared skill 'tdd' too
    expect(disabledFe.ok).toBe(true);
    if (disabledFe.ok) {
      expect(disabledFe.value.succeeded.map((o) => o.skillName)).toEqual(['react', 'tdd']);
    }

    expect(setsAfterDisable.ok).toBe(true);
    if (setsAfterDisable.ok) {
      const byName = new Map(setsAfterDisable.value.map((s) => [s.name, s]));
      expect(byName.get('frontend')?.status).toBe('disabled');
      expect(byName.get('work')?.status).toBe('disabled');
    }

    // Imperative enable of work brings back both 'tdd' and 'writing'
    expect(enabledWork.ok).toBe(true);
    if (enabledWork.ok) {
      expect(enabledWork.value.succeeded.map((o) => o.skillName)).toEqual(['tdd', 'writing']);
    }

    expect(removedFromWork.ok).toBe(true);
    if (removedFromWork.ok) {
      expect(removedFromWork.value.skills).toEqual(['unassigned/tdd']);
    }

    expect(deletedFe.ok).toBe(true);
    // Deleting a set does not delete skill files on disk
    expect(await fs.exists('/repo/.agents/skills-disabled/unassigned/react/SKILL.md')).toBe(true);
  });

  it('Given unknown sets or invalid arguments, when set APIs run, then typed domain errors are returned', async () => {
    // Arrange
    const service = new SkillBaseService({
      fs: new InMemoryFileSystem(),
      homeDir: '/home/dev',
      cwd: '/repo',
    });

    // Act
    const emptyName = await service.createSet('  ');
    const emptyAdd = await service.addToSet('work', []);
    const addMissing = await service.addToSet('missing', ['tdd']);
    const removeMissing = await service.removeFromSet('missing', ['tdd']);
    const deleteMissing = await service.deleteSet('missing');
    const enableMissing = await service.enableSet('missing');

    // Assert
    expect(emptyName.ok).toBe(false);
    if (!emptyName.ok) expect(emptyName.error.code).toBe('InvalidArgument');
    expect(emptyAdd.ok).toBe(false);
    if (!emptyAdd.ok) expect(emptyAdd.error.code).toBe('InvalidArgument');
    for (const res of [addMissing, removeMissing, deleteMissing, enableMissing]) {
      expect(res.ok).toBe(false);
      if (!res.ok) expect(res.error.code).toBe('SetNotFound');
    }
  });
});

describe('SkillBaseService gitignore helper', () => {
  it('Given a workspace, when applyGitIgnore runs for gitignore and local modes, then it appends idempotently and enforces .git presence for local mode', async () => {
    // Arrange
    const fs = new InMemoryFileSystem({
      '/repo/.gitignore': 'node_modules/\n',
      '/repo/.git/HEAD': 'ref: refs/heads/main\n',
      '/no-git/README.md': '# plain folder',
    });
    const gitService = new SkillBaseService({ fs, homeDir: '/home/dev', cwd: '/repo' });
    const plainService = new SkillBaseService({ fs, homeDir: '/home/dev', cwd: '/no-git' });

    // Act
    const first = await gitService.applyGitIgnore('gitignore', { scopeFilter: 'workspace' });
    const second = await gitService.applyGitIgnore('gitignore', { scopeFilter: 'workspace' });
    const localFirst = await gitService.applyGitIgnore('local', { scopeFilter: 'workspace' });
    const localSecond = await gitService.applyGitIgnore('local', { scopeFilter: 'workspace' });
    const notGitErr = await plainService.applyGitIgnore('local', { scopeFilter: 'workspace' });

    // Assert
    expect(first).toEqual({
      ok: true,
      value: expect.objectContaining({ pattern: '.agents/skills-disabled/', added: true }),
    });
    expect(second).toEqual({
      ok: true,
      value: expect.objectContaining({ pattern: '.agents/skills-disabled/', added: false }),
    });
    expect(await fs.readFile('/repo/.gitignore')).toBe('node_modules/\n.agents/skills-disabled/\n');

    expect(localFirst).toEqual({
      ok: true,
      value: expect.objectContaining({ pattern: '.agents/skills-disabled/', added: true }),
    });
    expect(localSecond).toEqual({
      ok: true,
      value: expect.objectContaining({ pattern: '.agents/skills-disabled/', added: false }),
    });
    expect(await fs.readFile('/repo/.git/info/exclude')).toBe('.agents/skills-disabled/\n');

    expect(notGitErr.ok).toBe(false);
    if (!notGitErr.ok) expect(notGitErr.error.code).toBe('NotAGitRepository');
  });
});
