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

describe('Skill deletion integration (real filesystem, symlinks, manifest, and lockfile)', () => {
  it('Given real active, conflicted, and relative symlink skills with skills-lock.json and skillbase.json, when deleting, then symlink targets survive and metadata is pruned cleanly', async () => {
    // Arrange
    const root = await createTempDir('skillbase-del-int-');
    const homeDir = path.join(root, 'home');
    const repoDir = path.join(root, 'repo');

    await fs.mkdir(path.join(repoDir, '.agents', 'skills', 'dup'), { recursive: true });
    await fs.writeFile(
      path.join(repoDir, '.agents', 'skills', 'dup', 'SKILL.md'),
      '---\nname: dup\n---\n',
    );
    await fs.mkdir(path.join(repoDir, '.agents', 'skills-disabled', 'custom', 'dup'), {
      recursive: true,
    });
    await fs.writeFile(
      path.join(repoDir, '.agents', 'skills-disabled', 'custom', 'dup', 'SKILL.md'),
      '---\nname: dup\n---\n',
    );

    await fs.mkdir(path.join(repoDir, 'vendor', 'linked-src'), { recursive: true });
    await fs.writeFile(
      path.join(repoDir, 'vendor', 'linked-src', 'SKILL.md'),
      '---\nname: linked\n---\nkeep-target',
    );
    await fs.symlink(
      path.join('..', '..', 'vendor', 'linked-src'),
      path.join(repoDir, '.agents', 'skills', 'linked'),
    );

    await fs.writeFile(
      path.join(repoDir, 'skills-lock.json'),
      JSON.stringify({
        skills: {
          dup: { source: 'mattpocock/skills', sourceType: 'github' },
          linked: { source: 'mattpocock/skills', sourceType: 'github' },
        },
      }),
    );
    await fs.writeFile(
      path.join(repoDir, '.agents', 'skillbase.json'),
      JSON.stringify({
        schemaVersion: 2,
        namespaces: { dup: 'custom' },
        activeProvenance: {},
        sets: { core: ['custom/dup', 'mattpocock/skills/linked'] },
      }),
    );

    const service = new SkillBaseService({ fs: new NodeFileSystem(), homeDir, cwd: repoDir });

    // Act
    const res = await service.deleteNamespace('mattpocock', { scopeFilter: 'workspace' });
    const targetContent = await fs.readFile(
      path.join(repoDir, 'vendor', 'linked-src', 'SKILL.md'),
      'utf8',
    );
    const lockContent = JSON.parse(
      await fs.readFile(path.join(repoDir, 'skills-lock.json'), 'utf8'),
    ) as { skills: Record<string, unknown> };
    const manifestContent = JSON.parse(
      await fs.readFile(path.join(repoDir, '.agents', 'skillbase.json'), 'utf8'),
    ) as { namespaces: Record<string, string>; sets: Record<string, string[]> };

    // Assert
    expect(res.ok).toBe(true);
    if (res.ok) {
      expect(res.value.deleted.map((d) => d.skillName)).toEqual(['linked']);
      expect(res.value.lockfileUpdated).toBe(true);
      expect(res.value.manifestUpdated).toBe(true);
    }
    // External symlink target was NOT touched!
    expect(targetContent).toContain('keep-target');
    expect(Object.keys(lockContent.skills)).toEqual(['dup']);
    expect(manifestContent.sets.core).toEqual(['custom/dup']);

    // Now delete both physical copies of same-namespace duplicate 'dup'
    const delDupActive = await service.deleteSkill('dup', {
      scopeFilter: 'workspace',
      physicalState: 'active',
    });
    const delDupDisabled = await service.deleteSkill('dup', {
      scopeFilter: 'workspace',
      physicalState: 'disabled',
    });
    expect(delDupActive.ok).toBe(true);
    expect(delDupDisabled.ok).toBe(true);
  });
});
