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

describe('Core discovery integration (real filesystem)', () => {
  it('Given real workspace and global directories with active, disabled, and relative symlink skills, when discoverSkills runs, then all skills are discovered accurately', async () => {
    // Arrange
    const root = await createTempDir('skillbase-int-');
    const homeDir = path.join(root, 'home');
    const repoDir = path.join(root, 'repo');

    await fs.mkdir(path.join(homeDir, '.agents', 'skills', 'global-one'), { recursive: true });
    await fs.writeFile(
      path.join(homeDir, '.agents', 'skills', 'global-one', 'SKILL.md'),
      '---\nname: global-one\ndescription: Global skill\n---\n',
    );

    await fs.mkdir(path.join(repoDir, '.agents', 'skills', 'local-active'), { recursive: true });
    await fs.writeFile(
      path.join(repoDir, '.agents', 'skills', 'local-active', 'SKILL.md'),
      '---\nname: local-active\ndescription: Active local skill\n---\n',
    );

    await fs.mkdir(path.join(repoDir, '.agents', 'skills-disabled', 'local-disabled'), {
      recursive: true,
    });
    await fs.writeFile(
      path.join(repoDir, '.agents', 'skills-disabled', 'local-disabled', 'SKILL.md'),
      '---\nname: local-disabled\ndescription: Disabled local skill\n---\n',
    );

    await fs.mkdir(path.join(repoDir, 'external-skills', 'linked-target'), { recursive: true });
    await fs.writeFile(
      path.join(repoDir, 'external-skills', 'linked-target', 'SKILL.md'),
      '---\nname: linked-skill\ndescription: Real relative symlink\n---\n',
    );
    await fs.symlink(
      path.join('..', '..', 'external-skills', 'linked-target'),
      path.join(repoDir, '.agents', 'skills', 'linked-skill'),
    );

    const service = new SkillBaseService({
      fs: new NodeFileSystem(),
      homeDir,
      cwd: repoDir,
    });

    // Act
    const result = await service.discoverSkills();

    // Assert
    expect(result.ok).toBe(true);
    if (!result.ok) {
      return;
    }
    const byName = new Map(result.value.map((s) => [s.name, s]));
    expect(byName.get('global-one')?.scopeKind).toBe('global');
    expect(byName.get('local-active')?.status).toBe('enabled');
    expect(byName.get('local-disabled')?.status).toBe('disabled');
    expect(byName.get('linked-skill')?.isSymlink).toBe(true);
    expect(byName.get('linked-skill')?.description).toBe('Real relative symlink');
  });
});
