import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { NodeFileSystem, SkillBaseService } from '@skillbase/core';

const tempDirs: string[] = [];

async function createTempDir(prefix: string): Promise<string> {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), prefix));
  tempDirs.push(dir);
  return dir;
}

afterEach(async () => {
  while (tempDirs.length > 0) {
    const dir = tempDirs.pop()!;
    await fs.rm(dir, { recursive: true, force: true });
  }
});

describe('Toggle and conflict integration (real filesystem & symlinks)', () => {
  it('Given a real relative symlink skill on disk, when disabled and re-enabled, then the symlink target resolves cleanly at both depths', async () => {
    // Arrange
    const root = await createTempDir('skillbase-toggle-int-');
    const homeDir = path.join(root, 'home');
    const repoDir = path.join(root, 'repo');

    await fs.mkdir(path.join(repoDir, 'vendor-skills', 'custom-skill'), { recursive: true });
    await fs.writeFile(
      path.join(repoDir, 'vendor-skills', 'custom-skill', 'SKILL.md'),
      '---\nname: custom-skill\ndescription: Symlinked skill\n---\n',
    );
    await fs.mkdir(path.join(repoDir, '.agents', 'skills'), { recursive: true });
    await fs.symlink(
      path.join('..', '..', 'vendor-skills', 'custom-skill'),
      path.join(repoDir, '.agents', 'skills', 'custom-skill'),
    );

    const service = new SkillBaseService({ fs: new NodeFileSystem(), homeDir, cwd: repoDir });

    // Act
    const disRes = await service.disableSkill('custom-skill');
    const contentWhileDisabled = await fs.readFile(
      path.join(repoDir, '.agents', 'skills-disabled', 'unassigned', 'custom-skill', 'SKILL.md'),
      'utf8',
    );
    const enRes = await service.enableSkill('custom-skill');
    const contentWhileEnabled = await fs.readFile(
      path.join(repoDir, '.agents', 'skills', 'custom-skill', 'SKILL.md'),
      'utf8',
    );

    // Assert
    expect(disRes.ok).toBe(true);
    expect(contentWhileDisabled).toContain('Symlinked skill');
    expect(enRes.ok).toBe(true);
    expect(contentWhileEnabled).toContain('Symlinked skill');
  });

  it('Given a real same-namespace duplicate on disk after external reinstall, when toggling then it fails safely and resolveConflict removes only the discarded copy', async () => {
    // Arrange
    const root = await createTempDir('skillbase-conflict-int-');
    const homeDir = path.join(root, 'home');
    const repoDir = path.join(root, 'repo');

    await fs.mkdir(path.join(repoDir, '.agents', 'skills', 'dup'), { recursive: true });
    await fs.writeFile(
      path.join(repoDir, '.agents', 'skills', 'dup', 'SKILL.md'),
      '---\nname: dup\n---\nnew',
    );
    await fs.mkdir(path.join(repoDir, '.agents', 'skills-disabled', 'unassigned', 'dup'), {
      recursive: true,
    });
    await fs.writeFile(
      path.join(repoDir, '.agents', 'skills-disabled', 'unassigned', 'dup', 'SKILL.md'),
      '---\nname: dup\n---\nold',
    );

    const service = new SkillBaseService({ fs: new NodeFileSystem(), homeDir, cwd: repoDir });

    // Act
    const toggleErr = await service.disableSkill('dup');
    const resolved = await service.resolveConflict('dup', 'active');
    const surviving = await fs.readFile(
      path.join(repoDir, '.agents', 'skills', 'dup', 'SKILL.md'),
      'utf8',
    );

    // Assert
    expect(toggleErr.ok).toBe(false);
    if (!toggleErr.ok) expect(toggleErr.error.code).toBe('SameNamespaceDuplicate');
    expect(resolved.ok).toBe(true);
    expect(surviving).toContain('new');
  });

  it('Given real cross-namespace skills and same-namespace duplicates with distinct mtimes on disk, when swapping and running bulk namespace resolve, then nested folders, empty-parent pruning, activeProvenance, and mtime resolution work end to end', async () => {
    // Arrange
    const root = await createTempDir('skillbase-ns-swap-int-');
    const homeDir = path.join(root, 'home');
    const repoDir = path.join(root, 'repo');

    await fs.mkdir(repoDir, { recursive: true });
    await fs.writeFile(
      path.join(repoDir, 'skills-lock.json'),
      JSON.stringify({
        skills: {
          tdd: { source: 'mattpocock/skills', sourceType: 'github' },
          dup: { source: 'mattpocock/skills', sourceType: 'github' },
        },
      }),
    );

    await fs.mkdir(path.join(repoDir, '.agents', 'skills', 'tdd'), { recursive: true });
    await fs.writeFile(
      path.join(repoDir, '.agents', 'skills', 'tdd', 'SKILL.md'),
      '---\nname: tdd\n---\nMatt TDD\n',
    );
    await fs.mkdir(
      path.join(repoDir, '.agents', 'skills-disabled', 'backnotprop', 'pstack', 'tdd'),
      { recursive: true },
    );
    await fs.writeFile(
      path.join(repoDir, '.agents', 'skills-disabled', 'backnotprop', 'pstack', 'tdd', 'SKILL.md'),
      '---\nname: tdd\n---\nPstack TDD\n',
    );

    // Same-namespace duplicate with distinct mtimes (disabled copy is newer)
    await fs.mkdir(path.join(repoDir, '.agents', 'skills', 'dup'), { recursive: true });
    const activeDupFile = path.join(repoDir, '.agents', 'skills', 'dup', 'SKILL.md');
    await fs.writeFile(activeDupFile, '---\nname: dup\n---\nOlder active\n');
    await fs.utimes(
      activeDupFile,
      new Date('2026-01-01T00:00:00Z'),
      new Date('2026-01-01T00:00:00Z'),
    );

    const disabledDupDir = path.join(
      repoDir,
      '.agents',
      'skills-disabled',
      'mattpocock',
      'skills',
      'dup',
    );
    await fs.mkdir(disabledDupDir, { recursive: true });
    const disabledDupFile = path.join(disabledDupDir, 'SKILL.md');
    await fs.writeFile(disabledDupFile, '---\nname: dup\n---\nNewer disabled\n');
    await fs.utimes(
      disabledDupFile,
      new Date('2026-06-01T00:00:00Z'),
      new Date('2026-06-01T00:00:00Z'),
    );

    const service = new SkillBaseService({ fs: new NodeFileSystem(), homeDir, cwd: repoDir });

    // Act — swap cross-namespace tdd
    const swapRes = await service.enableSkill('backnotprop/pstack/tdd', {
      scopeFilter: 'workspace',
    });
    const activeTdd = await fs.readFile(
      path.join(repoDir, '.agents', 'skills', 'tdd', 'SKILL.md'),
      'utf8',
    );
    const parkedMattTdd = await fs.readFile(
      path.join(repoDir, '.agents', 'skills-disabled', 'mattpocock', 'skills', 'tdd', 'SKILL.md'),
      'utf8',
    );
    const prunedPstackParent = await fs
      .access(path.join(repoDir, '.agents', 'skills-disabled', 'backnotprop'))
      .then(() => true)
      .catch(() => false);

    // Act — bulk resolve mattpocock/skills keeping newer
    const bulkRes = await service.resolveNamespaceConflicts('mattpocock/skills', 'newer', {
      scopeFilter: 'workspace',
    });

    // Assert
    expect(swapRes.ok).toBe(true);
    if (swapRes.ok) {
      expect(swapRes.value.swappedFrom).toBe('mattpocock/skills/tdd');
    }
    expect(activeTdd).toContain('Pstack TDD');
    expect(parkedMattTdd).toContain('Matt TDD');
    expect(prunedPstackParent).toBe(false);

    expect(bulkRes.ok).toBe(true);
    if (bulkRes.ok) {
      expect(bulkRes.value.resolved).toHaveLength(1);
      expect(bulkRes.value.resolved[0]?.skillName).toBe('dup');
      expect(bulkRes.value.resolved[0]?.keptPath).toBe(disabledDupDir);
    }
    expect(
      await fs
        .access(path.join(repoDir, '.agents', 'skills', 'dup'))
        .then(() => true)
        .catch(() => false),
    ).toBe(false);
    expect(await fs.readFile(disabledDupFile, 'utf8')).toContain('Newer disabled');
  });
});
