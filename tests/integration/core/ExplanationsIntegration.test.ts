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

describe('Explanations, Workspace Doc Presence, & Companion Skill integration (real filesystem)', () => {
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
        schemaVersion: 2,
        skills: {
          'unassigned/grill-me': {
            summary: 'Runs a structured interview.',
            docsRead: [
              { path: 'GLOSSARY.md', purpose: 'Loads canonical terms.' },
              { path: 'AGENTS.md', purpose: 'Checks workspace rules.' },
            ],
            docsWritten: [{ path: 'docs/specs/*.md', purpose: 'Writes agreed feature specs.' }],
            taskGroup: 'Planning',
            platformLimits: [],
            differences: [],
            examples: ['/grill-me'],
            contentHash: computeSkillContentHash(grillMd, openAiYaml),
            updatedAt: '2026-12-27T00:00:00Z',
          },
          'unassigned/alpha-skill': {
            summary: 'Alpha helper.',
            docsRead: [],
            docsWritten: [],
            taskGroup: null,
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
    expect(formattedDiskText.indexOf('"unassigned/alpha-skill"')).toBeLessThan(
      formattedDiskText.indexOf('"unassigned/grill-me"'),
    );
    expect(formattedDiskText.indexOf('"AGENTS.md"')).toBeLessThan(
      formattedDiskText.indexOf('"GLOSSARY.md"'),
    );
    expect(discoveredFresh.ok).toBe(true);
    if (discoveredFresh.ok) {
      const grill = discoveredFresh.value.find((s) => s.name === 'grill-me');
      expect(grill?.invocationMode).toBe('user-only');
      expect(grill?.explanationStatus).toBe('fresh');
      expect(grill?.explanation?.docsRead).toEqual([
        { path: 'AGENTS.md', purpose: 'Checks workspace rules.' },
        { path: 'GLOSSARY.md', purpose: 'Loads canonical terms.' },
      ]);
    }
    expect(discoveredStale.ok).toBe(true);
    if (discoveredStale.ok) {
      const grill = discoveredStale.value.find((s) => s.name === 'grill-me');
      expect(grill?.explanationStatus).toBe('stale');
    }
    expect(Object.keys(storeAfterDelete.skills)).toEqual(['unassigned/alpha-skill']);
  });

  it('Given a disabled skillbase-setup copy on disk, when installAllCompanionSkills runs, then skillbase-setup updates in place without creating an active conflict copy', async () => {
    // Arrange
    const root = await createTempDir('skillbase-setup-update-int-');
    const homeDir = path.join(root, 'home');
    const repoDir = path.join(root, 'repo');

    const disabledSetupDir = path.join(
      homeDir,
      '.agents',
      'skills-disabled',
      'unassigned',
      'skillbase-setup',
    );
    await fs.mkdir(disabledSetupDir, { recursive: true });
    await fs.writeFile(
      path.join(disabledSetupDir, 'SKILL.md'),
      '---\nname: skillbase-setup\nskillbase-companion-version: 1.0.0\n---\nold\n',
    );

    const service = new SkillBaseService({ fs: new NodeFileSystem(), homeDir, cwd: repoDir });

    // Act
    const results = await service.installAllCompanionSkills();

    const activeSetupExists = await fs
      .access(path.join(homeDir, '.agents', 'skills', 'skillbase-setup', 'SKILL.md'))
      .then(() => true)
      .catch(() => false);
    const disabledSetupContent = await fs.readFile(path.join(disabledSetupDir, 'SKILL.md'), 'utf8');

    // Assert
    expect(results).toHaveLength(1);
    expect(results[0]?.action).toBe('updated');
    expect(results[0]?.status.name).toBe(SETUP_COMPANION_SKILL_NAME);
    expect(activeSetupExists).toBe(false);
    expect(disabledSetupContent).toContain(
      `skillbase-companion-version: ${SETUP_COMPANION_SKILL_VERSION}`,
    );
  });

  it('Given real workspace directories with Markdown files, excluded folders, and symlinks on disk, when resolveWorkspaceDocPresence runs, then exact paths and globs resolve deterministically and ignore excluded or symlinked entries', async () => {
    // Arrange
    const root = await createTempDir('skillbase-doc-presence-int-');
    const homeDir = path.join(root, 'home');
    const repoA = path.join(root, 'repo-a');
    const repoB = path.join(root, 'repo-b');
    const externalDir = path.join(root, 'external');

    await fs.mkdir(path.join(repoA, 'docs', 'adr'), { recursive: true });
    await fs.mkdir(path.join(repoA, 'docs', 'specs', 'nested'), { recursive: true });
    await fs.mkdir(path.join(repoA, 'node_modules', 'pkg'), { recursive: true });
    await fs.mkdir(path.join(repoA, '.agents', 'skills', 'demo'), { recursive: true });
    await fs.mkdir(path.join(repoA, '.git'), { recursive: true });
    await fs.mkdir(path.join(repoA, 'dist'), { recursive: true });
    await fs.mkdir(path.join(repoA, 'coverage'), { recursive: true });
    await fs.mkdir(path.join(repoB, 'docs', 'adr'), { recursive: true });
    await fs.mkdir(externalDir, { recursive: true });

    await fs.writeFile(path.join(repoA, 'GLOSSARY.md'), '# Glossary A\n');
    await fs.writeFile(path.join(repoA, 'docs', 'adr', '0010-ux.md'), '# ADR 10\n');
    await fs.writeFile(path.join(repoA, 'docs', 'specs', 'nested', 'plan.md'), '# Plan\n');
    await fs.writeFile(path.join(repoA, 'docs', 'adr', 'diagram.png'), 'png');
    await fs.writeFile(path.join(repoA, 'node_modules', 'pkg', 'README.md'), '# Vendor\n');
    await fs.writeFile(path.join(repoA, '.agents', 'skills', 'demo', 'SKILL.md'), '# Skill\n');
    await fs.writeFile(path.join(repoA, '.git', 'NOTES.md'), '# Git\n');
    await fs.writeFile(path.join(repoA, 'dist', 'README.md'), '# Dist\n');
    await fs.writeFile(path.join(repoA, 'coverage', 'SUMMARY.md'), '# Coverage\n');

    await fs.writeFile(path.join(repoB, 'GLOSSARY.md'), '# Glossary B\n');
    await fs.writeFile(path.join(repoB, 'docs', 'adr', '0001-init.md'), '# ADR 1\n');

    await fs.writeFile(path.join(externalDir, 'secret.md'), '# External\n');
    await fs.symlink(
      path.join(externalDir, 'secret.md'),
      path.join(repoA, 'docs', 'adr', 'linked.md'),
    );

    const service = new SkillBaseService({ fs: new NodeFileSystem(), homeDir, cwd: repoA });

    // Act
    const presence = await service.resolveWorkspaceDocPresence(
      [
        'GLOSSARY.md',
        'docs/adr/*.md',
        'docs/**/*.md',
        'MISSING.md',
        '.agents/skills/demo/SKILL.md',
      ],
      { workspaceRoots: [repoA, repoB] },
    );
    const emptyPresence = await service.resolveWorkspaceDocPresence(['GLOSSARY.md'], {
      workspaceRoots: [],
    });

    // Assert
    expect(presence).toEqual({
      'GLOSSARY.md': { exists: true, matches: ['GLOSSARY.md'] },
      'docs/adr/*.md': {
        exists: true,
        matches: ['docs/adr/0001-init.md', 'docs/adr/0010-ux.md'],
      },
      'docs/**/*.md': {
        exists: true,
        matches: ['docs/adr/0001-init.md', 'docs/adr/0010-ux.md', 'docs/specs/nested/plan.md'],
      },
      'MISSING.md': { exists: false, matches: [] },
      '.agents/skills/demo/SKILL.md': { exists: false, matches: [] },
    });
    expect(emptyPresence).toEqual({
      'GLOSSARY.md': { exists: false, matches: [] },
    });
  });
});
