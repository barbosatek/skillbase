import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import {
  computeSkillContentHash,
  NodeFileSystem,
  SETUP_COMPANION_SKILL_NAME,
  SETUP_COMPANION_SKILL_VERSION,
  SkillBaseService,
} from '@skillbase/core';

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

describe('Explanations & Companion Skill integration (real filesystem)', () => {
  it('Given real skills with agents/openai.yaml on disk, when installing companion skill, validating explanations, editing SKILL.md, and deleting a skill, then hashing, staleness, sorting, and pruning all work on disk', async () => {
    // Arrange
    const root = await createTempDir('skillbase-exp-int-');
    const homeDir = path.join(root, 'home');
    const repoDir = path.join(root, 'repo');

    const grillDir = path.join(repoDir, '.agents', 'skills', 'grill-me');
    await fs.mkdir(path.join(grillDir, 'agents'), { recursive: true });
    const grillMd = '---\nname: grill-me\n---\n# Grill Me\n';
    const openAiYaml = 'policy:\n  allow_implicit_invocation: false\n';
    await fs.writeFile(path.join(grillDir, 'SKILL.md'), grillMd);
    await fs.writeFile(path.join(grillDir, 'agents', 'openai.yaml'), openAiYaml);

    const otherDir = path.join(repoDir, '.agents', 'skills', 'alpha-skill');
    await fs.mkdir(otherDir, { recursive: true });
    const alphaMd = '---\nname: alpha-skill\n---\n';
    await fs.writeFile(path.join(otherDir, 'SKILL.md'), alphaMd);

    const service = new SkillBaseService({ fs: new NodeFileSystem(), homeDir, cwd: repoDir });

    // Act — 1. Install companion skill globally
    const installRes = await service.installCompanionSkill();
    const companionExists = await fs
      .access(path.join(homeDir, '.agents', 'skills', SETUP_COMPANION_SKILL_NAME, 'SKILL.md'))
      .then(() => true)
      .catch(() => false);

    // Act — 2. Write unsorted explanations store and validate/format
    const storePath = path.join(repoDir, '.agents', 'skillbase-explanations.json');
    await fs.writeFile(
      storePath,
      JSON.stringify({
        schemaVersion: 1,
        skills: {
          'grill-me': {
            summary: 'Runs a structured interview.',
            produces: 'Decisions',
            taskGroup: 'Planning',
            externalWrites: ['none'],
            platformLimits: [],
            differences: [],
            examples: ['/grill-me'],
            contentHash: computeSkillContentHash(grillMd, openAiYaml),
            updatedAt: '2026-12-27T00:00:00Z',
          },
          'alpha-skill': {
            summary: 'Alpha helper.',
            produces: null,
            taskGroup: null,
            externalWrites: [],
            platformLimits: [],
            differences: [],
            examples: [],
            contentHash: computeSkillContentHash(alphaMd, null),
            updatedAt: '2026-12-27T00:00:00Z',
          },
        },
        namespaces: {},
      }),
    );

    const validateRes = await service.validateExplanations({ scopeFilter: 'workspace' });
    const formattedDiskText = await fs.readFile(storePath, 'utf8');
    const discoveredFresh = await service.discoverSkills({ scopeFilter: 'workspace' });

    // Act — 3. Mutate SKILL.md -> stale
    await fs.writeFile(path.join(grillDir, 'SKILL.md'), `${grillMd}\nExtra line\n`);
    const discoveredStale = await service.discoverSkills({ scopeFilter: 'workspace' });

    // Act — 4. Delete grill-me -> pruned from skillbase-explanations.json
    await service.deleteSkill('grill-me', { scopeFilter: 'workspace' });
    const storeAfterDelete = JSON.parse(await fs.readFile(storePath, 'utf8')) as {
      skills: Record<string, unknown>;
    };

    // Assert
    expect(installRes.action).toBe('installed');
    expect(companionExists).toBe(true);
    expect(validateRes.ok && validateRes.value[0]?.valid).toBe(true);
    expect(formattedDiskText.indexOf('"alpha-skill"')).toBeLessThan(
      formattedDiskText.indexOf('"grill-me"'),
    );
    expect(discoveredFresh.ok).toBe(true);
    if (discoveredFresh.ok) {
      const grill = discoveredFresh.value.find((s) => s.name === 'grill-me');
      expect(grill?.invocationMode).toBe('user-only');
      expect(grill?.explanationStatus).toBe('fresh');
    }
    expect(discoveredStale.ok).toBe(true);
    if (discoveredStale.ok) {
      const grill = discoveredStale.value.find((s) => s.name === 'grill-me');
      expect(grill?.explanationStatus).toBe('stale');
    }
    expect(Object.keys(storeAfterDelete.skills)).toEqual(['alpha-skill']);
  });

  it('Given real legacy managed and custom skills plus a disabled skillbase-setup copy on disk, when installAllCompanionSkills runs, then skillbase-setup updates in place without conflict and only SkillBase-managed legacy folders are removed', async () => {
    // Arrange
    const root = await createTempDir('skillbase-setup-migrate-int-');
    const homeDir = path.join(root, 'home');
    const repoDir = path.join(root, 'repo');

    const disabledSetupDir = path.join(homeDir, '.agents', 'skills-disabled', 'skillbase-setup');
    const managedExplainDir = path.join(homeDir, '.agents', 'skills', 'skillbase-explain');
    const managedDisabledGraphDir = path.join(
      homeDir,
      '.agents',
      'skills-disabled',
      'skillbase-graph',
    );
    const customGraphDir = path.join(homeDir, '.agents', 'skills', 'skillbase-graph');

    await fs.mkdir(disabledSetupDir, { recursive: true });
    await fs.mkdir(managedExplainDir, { recursive: true });
    await fs.mkdir(managedDisabledGraphDir, { recursive: true });
    await fs.mkdir(customGraphDir, { recursive: true });

    await fs.writeFile(
      path.join(disabledSetupDir, 'SKILL.md'),
      '---\nname: skillbase-setup\nskillbase-companion-version: 0.1.0\n---\nold\n',
    );
    await fs.writeFile(
      path.join(managedExplainDir, 'SKILL.md'),
      '---\nname: skillbase-explain\nskillbase-companion-version: 1.1.0\n---\nlegacy explain\n',
    );
    await fs.writeFile(
      path.join(managedDisabledGraphDir, 'SKILL.md'),
      '---\nname: skillbase-graph\nskillbase-companion-version: 1.0.0\n---\nlegacy disabled graph\n',
    );
    await fs.writeFile(
      path.join(customGraphDir, 'SKILL.md'),
      '---\nname: skillbase-graph\ndescription: User-authored graph skill\n---\nCustom instructions\n',
    );

    const service = new SkillBaseService({ fs: new NodeFileSystem(), homeDir, cwd: repoDir });

    // Act
    const results = await service.installAllCompanionSkills();

    const activeSetupExists = await fs
      .access(path.join(homeDir, '.agents', 'skills', 'skillbase-setup', 'SKILL.md'))
      .then(() => true)
      .catch(() => false);
    const disabledSetupContent = await fs.readFile(path.join(disabledSetupDir, 'SKILL.md'), 'utf8');
    const managedExplainExists = await fs
      .access(managedExplainDir)
      .then(() => true)
      .catch(() => false);
    const managedDisabledGraphExists = await fs
      .access(managedDisabledGraphDir)
      .then(() => true)
      .catch(() => false);
    const customGraphContent = await fs.readFile(path.join(customGraphDir, 'SKILL.md'), 'utf8');

    // Assert
    expect(results).toHaveLength(1);
    expect(results[0]?.action).toBe('updated');
    expect(results[0]?.status.name).toBe(SETUP_COMPANION_SKILL_NAME);
    expect(results[0]?.removedLegacySkills).toEqual(['skillbase-explain', 'skillbase-graph']);
    expect(activeSetupExists).toBe(false);
    expect(disabledSetupContent).toContain(
      `skillbase-companion-version: ${SETUP_COMPANION_SKILL_VERSION}`,
    );
    expect(managedExplainExists).toBe(false);
    expect(managedDisabledGraphExists).toBe(false);
    expect(customGraphContent).toContain('Custom instructions');
  });
});
