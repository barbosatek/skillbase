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

describe('Multi-scope, Skill Sets, and GitIgnore integration (real filesystem)', () => {
  it('Given a real monorepo with nested skills, custom scope, and git directory, when running scopes, sets, and gitignore helpers, then disk state matches end to end', async () => {
    // Arrange
    const root = await createTempDir('skillbase-multi-int-');
    const homeDir = path.join(root, 'home');
    const repoDir = path.join(root, 'repo');
    const customDir = path.join(root, 'shared-skills');

    await fs.mkdir(path.join(repoDir, '.git', 'info'), { recursive: true });
    await fs.mkdir(path.join(repoDir, '.agents', 'skills', 'shared'), { recursive: true });
    await fs.writeFile(
      path.join(repoDir, '.agents', 'skills', 'shared', 'SKILL.md'),
      '---\nname: shared\n---\n',
    );
    await fs.mkdir(path.join(repoDir, 'packages', 'app', '.agents', 'skills', 'shared'), {
      recursive: true,
    });
    await fs.writeFile(
      path.join(repoDir, 'packages', 'app', '.agents', 'skills', 'shared', 'SKILL.md'),
      '---\nname: shared\n---\n',
    );
    await fs.mkdir(path.join(customDir, 'custom-one'), { recursive: true });
    await fs.writeFile(
      path.join(customDir, 'custom-one', 'SKILL.md'),
      '---\nname: custom-one\n---\n',
    );

    const service = new SkillBaseService({ fs: new NodeFileSystem(), homeDir, cwd: repoDir });

    // Act
    await service.addCustomScope('shared', customDir);
    const discovered = await service.discoverSkills();
    await service.createSet('dev', { scopeFilter: 'workspace' });
    await service.addToSet('dev', ['shared'], { scopeFilter: 'workspace' });
    const disSet = await service.disableSet('dev', { scopeFilter: 'workspace' });
    const gi = await service.applyGitIgnore('gitignore', { scopeFilter: 'workspace' });
    const giLocal = await service.applyGitIgnore('local', { scopeFilter: 'workspace' });

    // Assert
    expect(discovered.ok).toBe(true);
    if (discovered.ok) {
      const wsShared = discovered.value.find(
        (s) => s.scopeKind === 'workspace' && s.name === 'shared',
      );
      expect(wsShared?.shadowedBy?.shadowedByScopeLabel).toBe('nested:packages/app');
      expect(
        discovered.value.some((s) => s.scopeKind === 'custom' && s.name === 'custom-one'),
      ).toBe(true);
    }

    expect(disSet.ok).toBe(true);
    expect(
      await fs
        .access(
          path.join(repoDir, '.agents', 'skills-disabled', 'unassigned', 'shared', 'SKILL.md'),
        )
        .then(() => true)
        .catch(() => false),
    ).toBe(true);

    expect(gi.ok).toBe(true);
    expect(giLocal.ok).toBe(true);
    expect(await fs.readFile(path.join(repoDir, '.gitignore'), 'utf8')).toContain(
      '.agents/skills-disabled/',
    );
    expect(await fs.readFile(path.join(repoDir, '.git', 'info', 'exclude'), 'utf8')).toContain(
      '.agents/skills-disabled/',
    );
  });
});
