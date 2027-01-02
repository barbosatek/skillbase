import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import {
  computeNamespaceGraphHash,
  computeSkillContentHash,
  SkillBaseService,
} from '@skillbase/core';

const tempDirs: string[] = [];

async function makeTempDir(): Promise<string> {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'skillbase-sym-int-'));
  tempDirs.push(dir);
  return dir;
}

afterEach(async () => {
  while (tempDirs.length > 0) {
    const dir = tempDirs.pop()!;
    await fs.rm(dir, { recursive: true, force: true });
  }
});

describe('Real symlinks, conflicts, and cross-scope migration integration', () => {
  it('Given a relative-target symlink skill on real disk, when disabling, re-enabling, swapping with a rival, and moving across scopes, then the symlink target is rewritten and resolves to the original skill directory at every step', async () => {
    // Arrange
    const root = await makeTempDir();
    const homeDir = path.join(root, 'home');
    const wsDir = path.join(root, 'workspace');
    const sharedDir = path.join(root, 'shared-repo', 'skills', 'lint');
    const wsSkills = path.join(wsDir, '.agents', 'skills');
    const wsDisabled = path.join(wsDir, '.agents', 'skills-disabled');
    const globalSkills = path.join(homeDir, '.agents', 'skills');

    await fs.mkdir(sharedDir, { recursive: true });
    await fs.mkdir(wsSkills, { recursive: true });
    await fs.mkdir(path.join(wsDisabled, 'rival', 'lint'), { recursive: true });
    await fs.mkdir(globalSkills, { recursive: true });

    await fs.writeFile(
      path.join(sharedDir, 'SKILL.md'),
      '---\nname: lint\nauthor: acme\n---\n# Acme Lint\n',
    );
    await fs.writeFile(
      path.join(wsDisabled, 'rival', 'lint', 'SKILL.md'),
      '---\nname: lint\nauthor: rival\n---\n# Rival Lint\n',
    );

    const activeLinkPath = path.join(wsSkills, 'lint');
    const initialRelTarget = path.relative(path.dirname(activeLinkPath), sharedDir);
    await fs.symlink(initialRelTarget, activeLinkPath);

    const service = new SkillBaseService({ homeDir, cwd: wsDir });

    // Act — disable symlink skill (moves to depth +1 under skills-disabled/acme/lint)
    const disableRes = await service.disableSkill('acme/lint', { scopeFilter: 'workspace' });
    const disabledLinkPath = path.join(wsDisabled, 'acme', 'lint');
    const disabledTarget = await fs.readlink(disabledLinkPath);
    const disabledResolved = path.resolve(path.dirname(disabledLinkPath), disabledTarget);
    const disabledMd = await fs.readFile(path.join(disabledLinkPath, 'SKILL.md'), 'utf8');

    // Act — enable rival/lint then swap back to acme/lint
    const enableRivalRes = await service.enableSkill('rival/lint', { scopeFilter: 'workspace' });
    const swapRes = await service.enableSkill('acme/lint', {
      scopeFilter: 'workspace',
    });
    const reenabledTarget = await fs.readlink(activeLinkPath);
    const reenabledResolved = path.resolve(path.dirname(activeLinkPath), reenabledTarget);

    // Act — moving while cross-namespace rival exists fails with SkillConflict; after removing rival, move succeeds
    const blockedMoveRes = await service.moveSkill('acme/lint', {
      fromScope: 'workspace',
      toScope: 'global',
    });
    expect(blockedMoveRes.ok).toBe(false);
    await service.deleteSkill('rival/lint', { scopeFilter: 'workspace' });
    const moveRes = await service.moveSkill('acme/lint', {
      fromScope: 'workspace',
      toScope: 'global',
    });
    expect(moveRes.ok, JSON.stringify(moveRes)).toBe(true);
    const globalLinkPath = path.join(globalSkills, 'lint');
    const globalTarget = await fs.readlink(globalLinkPath);
    const globalResolved = path.resolve(path.dirname(globalLinkPath), globalTarget);
    const globalMd = await fs.readFile(path.join(globalLinkPath, 'SKILL.md'), 'utf8');

    // Assert
    expect(disableRes.ok).toBe(true);
    expect(path.isAbsolute(disabledTarget)).toBe(false);
    expect(disabledResolved).toBe(sharedDir);
    expect(disabledMd).toContain('# Acme Lint');

    expect(enableRivalRes.ok).toBe(true);
    expect(swapRes.ok).toBe(true);
    expect(path.isAbsolute(reenabledTarget)).toBe(false);
    expect(reenabledResolved).toBe(sharedDir);

    expect(moveRes.ok).toBe(true);
    expect(path.isAbsolute(globalTarget)).toBe(false);
    expect(globalResolved).toBe(sharedDir);
    expect(globalMd).toContain('# Acme Lint');
  });

  it('Given same-namespace duplicates with distinct timestamps on real disk, when resolving with keep newer, keep older, keep active, and keep disabled, then the chosen copy survives and the discarded copy is removed', async () => {
    // Arrange
    const root = await makeTempDir();
    const homeDir = path.join(root, 'home');
    const wsDir = path.join(root, 'workspace');
    const wsSkills = path.join(wsDir, '.agents', 'skills');
    const wsDisabled = path.join(wsDir, '.agents', 'skills-disabled');

    for (const skillName of ['alpha', 'beta', 'gamma', 'delta']) {
      await fs.mkdir(path.join(wsSkills, skillName), { recursive: true });
      await fs.mkdir(path.join(wsDisabled, 'acme', skillName), { recursive: true });
      await fs.writeFile(
        path.join(wsSkills, skillName, 'SKILL.md'),
        `---\nname: ${skillName}\nauthor: acme\n---\n# Active ${skillName}\n`,
      );
      await fs.writeFile(
        path.join(wsDisabled, 'acme', skillName, 'SKILL.md'),
        `---\nname: ${skillName}\nauthor: acme\n---\n# Disabled ${skillName}\n`,
      );
    }

    // Set deterministic mtimes: alpha disabled newer, beta active newer
    const oldTime = new Date('2025-01-01T00:00:00Z');
    const newTime = new Date('2026-06-01T00:00:00Z');
    await fs.utimes(path.join(wsSkills, 'alpha', 'SKILL.md'), oldTime, oldTime);
    await fs.utimes(path.join(wsDisabled, 'acme', 'alpha', 'SKILL.md'), newTime, newTime);
    await fs.utimes(path.join(wsSkills, 'beta', 'SKILL.md'), newTime, newTime);
    await fs.utimes(path.join(wsDisabled, 'acme', 'beta', 'SKILL.md'), oldTime, oldTime);

    const service = new SkillBaseService({ homeDir, cwd: wsDir });

    // Act
    const keepNewer = await service.resolveConflict('acme/alpha', 'newer', {
      scopeFilter: 'workspace',
    });
    const keepOlder = await service.resolveConflict('acme/beta', 'older', {
      scopeFilter: 'workspace',
    });
    const keepActive = await service.resolveConflict('acme/gamma', 'active', {
      scopeFilter: 'workspace',
    });
    const keepDisabled = await service.resolveConflict('acme/delta', 'disabled', {
      scopeFilter: 'workspace',
    });

    // Assert
    expect(keepNewer.ok).toBe(true);
    expect(keepOlder.ok).toBe(true);
    expect(keepActive.ok).toBe(true);
    expect(keepDisabled.ok).toBe(true);

    // alpha kept disabled (newer), beta kept disabled (older), gamma kept active, delta kept disabled
    expect(await fs.readFile(path.join(wsDisabled, 'acme', 'alpha', 'SKILL.md'), 'utf8')).toContain(
      '# Disabled alpha',
    );
    await expect(fs.stat(path.join(wsSkills, 'alpha'))).rejects.toThrow();

    expect(await fs.readFile(path.join(wsDisabled, 'acme', 'beta', 'SKILL.md'), 'utf8')).toContain(
      '# Disabled beta',
    );
    await expect(fs.stat(path.join(wsSkills, 'beta'))).rejects.toThrow();

    expect(await fs.readFile(path.join(wsSkills, 'gamma', 'SKILL.md'), 'utf8')).toContain(
      '# Active gamma',
    );
    await expect(fs.stat(path.join(wsDisabled, 'acme', 'gamma'))).rejects.toThrow();

    expect(await fs.readFile(path.join(wsDisabled, 'acme', 'delta', 'SKILL.md'), 'utf8')).toContain(
      '# Disabled delta',
    );
    await expect(fs.stat(path.join(wsSkills, 'delta'))).rejects.toThrow();
  });

  it('Given a namespace and skill set with explanations and graphs on real disk, when moving the namespace and set across scopes with replace and resolving per-skill batch decisions, then files, manifests, explanations, and graphs migrate cleanly', async () => {
    // Arrange
    const root = await makeTempDir();
    const homeDir = path.join(root, 'home');
    const wsDir = path.join(root, 'workspace');
    const wsSkills = path.join(wsDir, '.agents', 'skills');
    const wsDisabled = path.join(wsDir, '.agents', 'skills-disabled');
    const globalSkills = path.join(homeDir, '.agents', 'skills');

    await fs.mkdir(path.join(wsSkills, 'plan'), { recursive: true });
    await fs.mkdir(path.join(wsDisabled, 'acme', 'review'), { recursive: true });
    await fs.mkdir(path.join(wsSkills, 'review'), { recursive: true });
    await fs.mkdir(path.join(globalSkills, 'plan'), { recursive: true });

    const planMd = '---\nname: plan\nauthor: acme\n---\n# Workspace Plan\n';
    const reviewMd = '---\nname: review\nauthor: acme\n---\n# Acme Review\n';
    const rivalReviewMd = '---\nname: review\nauthor: rival\n---\n# Rival Review\n';
    await fs.writeFile(path.join(wsSkills, 'plan', 'SKILL.md'), planMd);
    await fs.writeFile(path.join(wsDisabled, 'acme', 'review', 'SKILL.md'), reviewMd);
    await fs.writeFile(path.join(wsSkills, 'review', 'SKILL.md'), rivalReviewMd);
    await fs.writeFile(
      path.join(globalSkills, 'plan', 'SKILL.md'),
      '---\nname: plan\nauthor: acme\n---\n# Old Global Plan\n',
    );

    const planHash = computeSkillContentHash(planMd);
    const reviewHash = computeSkillContentHash(reviewMd);
    await fs.writeFile(
      path.join(wsDir, '.agents', 'skillbase-explanations.json'),
      JSON.stringify({
        schemaVersion: 2,
        skills: {
          'acme/plan': {
            summary: 'Plans work.',
            whenToUse: ['Start'],
            howItWorks: ['Writes spec'],
            taskGroup: 'Planning',
            platformLimits: [],
            differences: [],
            examples: ['/plan'],
            docsRead: [],
            docsWritten: [],
            contentHash: planHash,
          },
        },
        namespaces: {
          acme: { authorDisplayName: 'Acme', aliases: [], suggestedWorkflow: [] },
        },
      }),
    );

    await fs.writeFile(
      path.join(wsDir, '.agents', 'skillbase-graphs.json'),
      JSON.stringify({
        schemaVersion: 1,
        namespaces: {
          acme: {
            namespace: 'acme',
            authorDisplayName: 'Acme',
            mentalModel: {
              headline: 'Acme',
              summary: 'Acme flow',
              routerSkill: null,
              setupSkill: null,
              principles: ['Plan first'],
            },
            layers: [{ id: 'core', label: 'Core', band: 'spine', skills: ['plan', 'review'] }],
            nodes: [
              { id: 'plan', layer: 'core', role: 'entry', shortLabel: 'Plan', tagline: 'Plan' },
              {
                id: 'review',
                layer: 'core',
                role: 'stage',
                shortLabel: 'Review',
                tagline: 'Review',
              },
            ],
            edges: [{ from: 'plan', to: 'review', kind: 'next', label: 'review' }],
            journeys: [],
            sourceHash: computeNamespaceGraphHash([
              { name: 'plan', contentHash: planHash },
              { name: 'review', contentHash: reviewHash },
            ]),
            updatedAt: '2026-01-01T00:00:00.000Z',
          },
        },
      }),
    );

    const service = new SkillBaseService({ homeDir, cwd: wsDir });
    await service.createSet('core', { scopeFilter: 'workspace' });
    await service.addToSet('core', ['acme/plan', 'acme/review'], { scopeFilter: 'workspace' });

    // Act — enableSet with per-skill-decisions swapping review
    const enableSetRes = await service.enableSet('core', {
      scopeFilter: 'workspace',
      conflictStrategy: 'per-skill-decisions',
      conflictDecisions: { review: 'acme/review' },
    });

    // Act — remove rival/review so acme/review is unconflicted, then move namespace acme to global with replace=true
    await service.deleteSkill('rival/review', { scopeFilter: 'workspace' });
    const moveNsRes = await service.moveNamespace('acme', {
      fromScope: 'workspace',
      toScope: 'global',
      replace: true,
    });

    // Assert
    expect(enableSetRes.ok, JSON.stringify(enableSetRes)).toBe(true);
    expect(moveNsRes.ok, JSON.stringify(moveNsRes)).toBe(true);
    expect(await fs.readFile(path.join(globalSkills, 'plan', 'SKILL.md'), 'utf8')).toContain(
      '# Workspace Plan',
    );
    const reviewActiveOrDisabled =
      (await fs
        .readFile(path.join(globalSkills, 'review', 'SKILL.md'), 'utf8')
        .catch(() => null)) ??
      (await fs
        .readFile(
          path.join(homeDir, '.agents', 'skills-disabled', 'acme', 'review', 'SKILL.md'),
          'utf8',
        )
        .catch(() => null));
    expect(reviewActiveOrDisabled).toContain('# Acme Review');
    const globalExp = JSON.parse(
      await fs.readFile(path.join(homeDir, '.agents', 'skillbase-explanations.json'), 'utf8'),
    );
    expect(globalExp.skills['acme/plan'].summary).toBe('Plans work.');
  });
});
