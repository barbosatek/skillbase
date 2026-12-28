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

describe('Provenance integration (real lockfile & manifest)', () => {
  it('Given the repository skills-lock.json structure on disk, when discoverSkills and setNamespace run, then lockfile provenance and manifest overrides work end to end', async () => {
    // Arrange
    const root = await createTempDir('skillbase-prov-int-');
    const homeDir = path.join(root, 'home');
    const repoDir = path.join(root, 'repo');

    const realLockfile = await fs.readFile(path.resolve('skills-lock.json'), 'utf8');
    await fs.mkdir(path.join(repoDir, '.agents', 'skills', 'tdd'), { recursive: true });
    await fs.writeFile(path.join(repoDir, 'skills-lock.json'), realLockfile);
    await fs.writeFile(
      path.join(repoDir, '.agents', 'skills', 'tdd', 'SKILL.md'),
      '---\nname: tdd\ndescription: Test-driven development\n---\n',
    );

    const service = new SkillBaseService({ fs: new NodeFileSystem(), homeDir, cwd: repoDir });

    // Act
    const before = await service.discoverSkills({ scopeFilter: 'workspace' });
    const overridden = await service.setNamespace('tdd', 'custom-team');
    const manifestOnDisk = await fs.readFile(
      path.join(repoDir, '.agents', 'skillbase.json'),
      'utf8',
    );
    const cleared = await service.clearNamespace('tdd');

    // Assert
    expect(before.ok).toBe(true);
    if (before.ok) {
      expect(before.value[0]?.namespace).toBe('mattpocock/skills');
      expect(before.value[0]?.namespaceSource).toBe('lockfile');
    }
    expect(overridden.ok).toBe(true);
    expect(manifestOnDisk).toContain('"tdd": "custom-team"');
    expect(cleared.ok).toBe(true);
    if (cleared.ok) {
      expect(cleared.value.namespace).toBe('mattpocock/skills');
    }
  });
});
