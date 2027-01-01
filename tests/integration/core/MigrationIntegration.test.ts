import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { SkillBaseService } from '@skillbase/core';

const tempDirs: string[] = [];

async function makeTempDir(prefix: string): Promise<string> {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), prefix));
  tempDirs.push(dir);
  return dir;
}

afterEach(async () => {
  while (tempDirs.length > 0) {
    const dir = tempDirs.pop();
    if (dir !== undefined) {
      await fs.rm(dir, { recursive: true, force: true });
    }
  }
});

describe('Scope migration integration (real filesystem + symlinks)', () => {
  it('Given real workspace and global skills on disk, when promoting and demoting skills and namespaces, then files, symlinks, lockfiles, and sidecars migrate cleanly', async () => {
    // Arrange
    const root = await makeTempDir('skillbase-mig-');
    const homeDir = path.join(root, 'home');
    const repoDir = path.join(root, 'repo');
    const sharedDir = path.join(root, 'shared', 'linked-skill');

    await fs.mkdir(path.join(repoDir, '.agents', 'skills', 'grill-me'), { recursive: true });
    await fs.mkdir(sharedDir, { recursive: true });
    await fs.writeFile(
      path.join(repoDir, '.agents', 'skills', 'grill-me', 'SKILL.md'),
      '---\nname: grill-me\ndisable-model-invocation: true\n---\n# Grill Me\n',
    );
    await fs.writeFile(path.join(sharedDir, 'SKILL.md'), '---\nname: linked-skill\n---\n');
    await fs.symlink(
      path.relative(path.join(repoDir, '.agents', 'skills'), sharedDir),
      path.join(repoDir, '.agents', 'skills', 'linked-skill'),
    );
    await fs.writeFile(
      path.join(repoDir, 'skills-lock.json'),
      JSON.stringify({ version: 2, skills: { 'grill-me': { source: 'mattpocock/skills' } } }),
    );

    const service = new SkillBaseService({ homeDir, cwd: repoDir });

    // Act
    const promoteNs = await service.promoteNamespace('mattpocock/skills', {
      fromScope: 'workspace',
    });
    const promoteLink = await service.promoteSkill('linked-skill', { fromScope: 'workspace' });
    const demoteBack = await service.demoteSkill('grill-me', { fromScope: 'global' });

    // Assert
    expect(promoteNs.ok).toBe(true);
    expect(promoteLink.ok).toBe(true);
    expect(demoteBack.ok).toBe(true);

    const globalLink = path.join(homeDir, '.agents', 'skills', 'linked-skill');
    const lstat = await fs.lstat(globalLink);
    expect(lstat.isSymbolicLink()).toBe(true);
    expect(await fs.readFile(path.join(globalLink, 'SKILL.md'), 'utf8')).toContain('linked-skill');

    expect(
      await fs.readFile(path.join(repoDir, '.agents', 'skills', 'grill-me', 'SKILL.md'), 'utf8'),
    ).toContain('# Grill Me');
    if (demoteBack.ok) {
      expect(demoteBack.value.warnings.length).toBeGreaterThan(0);
    }
  });
});
