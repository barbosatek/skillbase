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
      path.join(repoDir, '.agents', 'skills-disabled', 'custom-skill', 'SKILL.md'),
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

  it('Given a real conflict on disk after external reinstall, when toggling then it fails safely and resolveConflict removes only the discarded copy', async () => {
    // Arrange
    const root = await createTempDir('skillbase-conflict-int-');
    const homeDir = path.join(root, 'home');
    const repoDir = path.join(root, 'repo');

    await fs.mkdir(path.join(repoDir, '.agents', 'skills', 'dup'), { recursive: true });
    await fs.writeFile(path.join(repoDir, '.agents', 'skills', 'dup', 'SKILL.md'), '---\nname: dup\n---\nnew');
    await fs.mkdir(path.join(repoDir, '.agents', 'skills-disabled', 'dup'), { recursive: true });
    await fs.writeFile(
      path.join(repoDir, '.agents', 'skills-disabled', 'dup', 'SKILL.md'),
      '---\nname: dup\n---\nold',
    );

    const service = new SkillBaseService({ fs: new NodeFileSystem(), homeDir, cwd: repoDir });

    // Act
    const toggleErr = await service.disableSkill('dup');
    const resolved = await service.resolveConflict('dup', 'active');
    const surviving = await fs.readFile(path.join(repoDir, '.agents', 'skills', 'dup', 'SKILL.md'), 'utf8');

    // Assert
    expect(toggleErr.ok).toBe(false);
    if (!toggleErr.ok) expect(toggleErr.error.code).toBe('SkillConflict');
    expect(resolved.ok).toBe(true);
    expect(surviving).toContain('new');
  });
});
