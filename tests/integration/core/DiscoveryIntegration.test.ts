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

    await fs.mkdir(
      path.join(repoDir, '.agents', 'skills-disabled', 'unassigned', 'local-disabled'),
      {
        recursive: true,
      },
    );
    await fs.writeFile(
      path.join(repoDir, '.agents', 'skills-disabled', 'unassigned', 'local-disabled', 'SKILL.md'),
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

  it('Given real SKILL.md files with disable-model-invocation and user-invocable frontmatter, when filtering by invocationFilter, then only matching skills are returned', async () => {
    // Arrange
    const root = await createTempDir('skillbase-inv-int-');
    const homeDir = path.join(root, 'home');
    const repoDir = path.join(root, 'repo');

    await fs.mkdir(path.join(repoDir, '.agents', 'skills', 'slash-only'), { recursive: true });
    await fs.writeFile(
      path.join(repoDir, '.agents', 'skills', 'slash-only', 'SKILL.md'),
      '---\nname: slash-only\ndisable-model-invocation: true\n---\n',
    );
    await fs.mkdir(path.join(repoDir, '.agents', 'skills', 'model-only'), { recursive: true });
    await fs.writeFile(
      path.join(repoDir, '.agents', 'skills', 'model-only', 'SKILL.md'),
      '---\nname: model-only\nuser-invocable: false\n---\n',
    );
    await fs.mkdir(path.join(repoDir, '.agents', 'skills', 'both'), { recursive: true });
    await fs.writeFile(
      path.join(repoDir, '.agents', 'skills', 'both', 'SKILL.md'),
      '---\nname: both\n---\n',
    );

    const service = new SkillBaseService({ fs: new NodeFileSystem(), homeDir, cwd: repoDir });

    // Act
    const userOnly = await service.discoverSkills({
      scopeFilter: 'workspace',
      invocationFilter: 'user-only',
    });
    const userInvocable = await service.discoverSkills({
      scopeFilter: 'workspace',
      invocationFilter: 'user-invocable',
    });

    // Assert
    expect(userOnly.ok).toBe(true);
    if (userOnly.ok) {
      expect(userOnly.value.map((s) => s.name)).toEqual(['slash-only']);
    }
    expect(userInvocable.ok).toBe(true);
    if (userInvocable.ok) {
      expect(userInvocable.value.map((s) => s.name)).toEqual(['both', 'slash-only']);
    }
  });
});
