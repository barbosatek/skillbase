import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import {
  computeNamespaceGraphHash,
  computeSkillContentHash,
  NodeFileSystem,
  SETUP_COMPANION_SKILL_NAME,
  SETUP_COMPANION_SKILL_VERSION,
  SkillBaseService,
  type NamespaceSkillGraph,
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

describe('Skill Graph Store and Unified Companion Skill integration (real filesystem)', () => {
  it('Given a real workspace and clean home dir, when installing companion skill, writing skillbase-graphs.json, editing a skill, and deleting a skill, then install, validation, staleness, and pruning work end-to-end on disk', async () => {
    // Arrange
    const root = await createTempDir('skillbase-graph-int-');
    const homeDir = path.join(root, 'home');
    const repoDir = path.join(root, 'repo');

    const grillMd = '---\nname: grill-me\ndisable-model-invocation: true\n---\n# Grill\n';
    const tddMd = '---\nname: tdd\n---\n# TDD\n';

    await fs.mkdir(path.join(repoDir, '.agents', 'skills', 'grill-me'), { recursive: true });
    await fs.mkdir(path.join(repoDir, '.agents', 'skills', 'tdd'), { recursive: true });
    await fs.writeFile(path.join(repoDir, '.agents', 'skills', 'grill-me', 'SKILL.md'), grillMd);
    await fs.writeFile(path.join(repoDir, '.agents', 'skills', 'tdd', 'SKILL.md'), tddMd);
    await fs.writeFile(
      path.join(repoDir, 'skills-lock.json'),
      JSON.stringify({
        skills: {
          'grill-me': { source: 'mattpocock/skills' },
          tdd: { source: 'mattpocock/skills' },
        },
      }),
    );

    const service = new SkillBaseService({ fs: new NodeFileSystem(), homeDir, cwd: repoDir });

    // Act — 1. Install bundled companion skill to real disk
    const installed = await service.installAllCompanionSkills();
    const setupSkillContent = await fs.readFile(
      path.join(homeDir, '.agents', 'skills', SETUP_COMPANION_SKILL_NAME, 'SKILL.md'),
      'utf8',
    );

    // Act — 2. Write real skillbase-graphs.json with matching sourceHash and validate
    const sourceHash = computeNamespaceGraphHash([
      { name: 'grill-me', contentHash: computeSkillContentHash(grillMd, null) },
      { name: 'tdd', contentHash: computeSkillContentHash(tddMd, null) },
    ]);
    const graphsPath = path.join(repoDir, '.agents', 'skillbase-graphs.json');
    await fs.writeFile(
      graphsPath,
      JSON.stringify({
        schemaVersion: 1,
        namespaces: {
          'mattpocock/skills': {
            namespace: 'mattpocock/skills',
            authorDisplayName: 'Matt Pocock',
            mentalModel: {
              headline: 'Interview then test-drive',
              summary: 'Clarify design before writing tests.',
              routerSkill: 'grill-me',
              setupSkill: null,
              principles: ['Resolve ambiguities first.'],
            },
            layers: [{ id: 'spine', label: 'Spine', band: 'spine', color: '#4ec9b0' }],
            nodes: [
              { id: 'grill-me', layer: 'spine', order: 0, role: 'Discovery' },
              { id: 'tdd', layer: 'spine', order: 1, role: 'Testing' },
            ],
            edges: [
              {
                from: 'grill-me',
                to: 'tdd',
                kind: 'flows-into',
                label: 'feeds decisions',
                evidence: 'Resolved design guides tests.',
              },
            ],
            journeys: [
              {
                id: 'main',
                title: 'Main',
                category: 'Core Delivery',
                userPrompt: 'Design and test a new capability.',
                tagline: 'Interview first, then test-drive.',
                steps: [
                  {
                    node: 'grill-me',
                    invokes: [],
                    note: 'Interview.',
                    prompt: '/grill-me clarify design',
                  },
                  {
                    node: 'tdd',
                    invokes: [],
                    note: 'Test.',
                    prompt: '/tdd write red-green tests',
                  },
                ],
              },
            ],
            sourceHash,
            updatedAt: '2026-12-28T00:00:00.000Z',
          },
        },
      }),
    );

    const validated = await service.validateGraphs({ scopeFilter: 'workspace' });
    const freshGraph = await service.getNamespaceGraph('mattpocock', { scopeFilter: 'workspace' });

    // Act — 3. Edit tdd/SKILL.md on disk -> graph becomes stale
    await fs.writeFile(
      path.join(repoDir, '.agents', 'skills', 'tdd', 'SKILL.md'),
      '---\nname: tdd\n---\n# TDD Updated\n',
    );
    const staleGraph = await service.getNamespaceGraph('mattpocock', { scopeFilter: 'workspace' });

    // Act — 4. Delete tdd -> graph store prunes tdd node and edge on disk
    await service.deleteSkill('tdd', { scopeFilter: 'workspace' });
    const afterDelete = JSON.parse(await fs.readFile(graphsPath, 'utf8')) as {
      namespaces: Record<string, NamespaceSkillGraph>;
    };

    // Assert
    expect(installed.map((r) => [r.status.name, r.action])).toEqual([
      [SETUP_COMPANION_SKILL_NAME, 'installed'],
    ]);
    expect(setupSkillContent).toContain(
      `skillbase-companion-version: ${SETUP_COMPANION_SKILL_VERSION}`,
    );
    expect(validated.ok).toBe(true);
    if (validated.ok) {
      expect(validated.value[0]?.valid).toBe(true);
      expect(validated.value[0]?.formatted).toBe(true);
    }
    expect(freshGraph.ok).toBe(true);
    if (freshGraph.ok) {
      expect(freshGraph.value.status).toBe('fresh');
    }
    expect(staleGraph.ok).toBe(true);
    if (staleGraph.ok) {
      expect(staleGraph.value.status).toBe('stale');
    }
    expect(afterDelete.namespaces['mattpocock/skills']?.nodes.map((n) => n.id)).toEqual([
      'grill-me',
    ]);
    expect(afterDelete.namespaces['mattpocock/skills']?.edges).toEqual([]);
  });

  it('Given a real skillbase-graphs.json with Learning Journeys and scrambled keys, when validating, formatting, and deleting skills on disk, then deterministic serialization and deletion pruning preserve required fields and reject invalid or blank fields', async () => {
    // Arrange
    const root = await createTempDir('skillbase-graph-v11-int-');
    const homeDir = path.join(root, 'home');
    const repoDir = path.join(root, 'repo');

    const grillMd = '---\nname: grill-me\ndisable-model-invocation: true\n---\n# Grill\n';
    const implMd = '---\nname: implement\n---\n# Implement\n';
    const tddMd = '---\nname: tdd\n---\n# TDD\n';

    await fs.mkdir(path.join(repoDir, '.agents', 'skills', 'grill-me'), { recursive: true });
    await fs.mkdir(path.join(repoDir, '.agents', 'skills', 'implement'), { recursive: true });
    await fs.mkdir(path.join(repoDir, '.agents', 'skills', 'tdd'), { recursive: true });
    await fs.writeFile(path.join(repoDir, '.agents', 'skills', 'grill-me', 'SKILL.md'), grillMd);
    await fs.writeFile(path.join(repoDir, '.agents', 'skills', 'implement', 'SKILL.md'), implMd);
    await fs.writeFile(path.join(repoDir, '.agents', 'skills', 'tdd', 'SKILL.md'), tddMd);
    await fs.writeFile(
      path.join(repoDir, 'skills-lock.json'),
      JSON.stringify({
        skills: {
          'grill-me': { source: 'mattpocock/skills' },
          implement: { source: 'mattpocock/skills' },
          tdd: { source: 'mattpocock/skills' },
        },
      }),
    );

    const sourceHash = computeNamespaceGraphHash([
      { name: 'grill-me', contentHash: computeSkillContentHash(grillMd, null) },
      { name: 'implement', contentHash: computeSkillContentHash(implMd, null) },
      { name: 'tdd', contentHash: computeSkillContentHash(tddMd, null) },
    ]);
    const graphsPath = path.join(repoDir, '.agents', 'skillbase-graphs.json');
    await fs.writeFile(
      graphsPath,
      JSON.stringify({
        schemaVersion: 1,
        namespaces: {
          'mattpocock/skills': {
            namespace: 'mattpocock/skills',
            authorDisplayName: 'Matt Pocock',
            mentalModel: {
              headline: 'Interview then build with TDD',
              summary: 'Explore requirements, then drive implementation with tests.',
              routerSkill: 'grill-me',
              setupSkill: null,
              principles: ['Resolve ambiguities before coding.'],
            },
            layers: [
              { id: 'spine', label: 'Spine', band: 'spine', color: '#4ec9b0' },
              { id: 'primitives', label: 'Primitives', band: 'bottom', color: '#e5c07b' },
            ],
            nodes: [
              { id: 'grill-me', layer: 'spine', order: 0, role: 'Discovery' },
              { id: 'implement', layer: 'spine', order: 1, role: 'Delivery' },
              { id: 'tdd', layer: 'primitives', order: 0, role: 'Testing' },
            ],
            edges: [
              {
                from: 'grill-me',
                to: 'implement',
                kind: 'flows-into',
                label: 'feeds decisions',
                evidence: 'Design decisions guide implementation.',
              },
              {
                from: 'implement',
                to: 'tdd',
                kind: 'invokes',
                label: 'runs test loop',
                evidence: 'Implement runs TDD loop.',
              },
            ],
            journeys: [
              {
                steps: [
                  {
                    prompt: '  /grill-me design the webhook handler  ',
                    note: 'Interview first.',
                    invokes: [],
                    node: 'grill-me',
                  },
                  {
                    node: 'implement',
                    invokes: ['tdd'],
                    note: 'Build vertically.',
                    prompt: '  /implement build the webhook handler  ',
                  },
                ],
                tagline: '  Clarify, then ship tested code.  ',
                userPrompt: '  Build a billing webhook handler  ',
                category: '  Core Delivery  ',
                title: 'Idea to Code',
                id: 'idea-to-code',
              },
              {
                id: 'quick-check',
                title: 'Quick Design Check',
                category: 'Planning',
                userPrompt: 'Review a small API change.',
                tagline: 'Short interview before editing.',
                steps: [
                  {
                    node: 'grill-me',
                    invokes: [],
                    note: 'Quick check.',
                    prompt: '/grill-me review small API change',
                  },
                ],
              },
            ],
            sourceHash,
            updatedAt: '2026-12-30T00:00:00.000Z',
          },
        },
      }),
    );

    const service = new SkillBaseService({ fs: new NodeFileSystem(), homeDir, cwd: repoDir });

    // Act — 1. Validate & deterministically reformat on real disk
    const firstValidate = await service.validateGraphs({ scopeFilter: 'workspace' });
    const formattedDiskText = await fs.readFile(graphsPath, 'utf8');
    const secondValidate = await service.validateGraphs({ scopeFilter: 'workspace' });

    // Act — 2. Delete invoked helper 'tdd' and verify v1.1.0 optional fields survive on disk
    const delHelper = await service.deleteSkill('tdd', { scopeFilter: 'workspace' });
    const afterHelperDelete = JSON.parse(await fs.readFile(graphsPath, 'utf8')) as {
      namespaces: Record<string, NamespaceSkillGraph>;
    };

    // Act — 3. Corrupt optional field to non-string and verify validation rejects it cleanly
    const corrupted = JSON.parse(await fs.readFile(graphsPath, 'utf8')) as Record<string, unknown>;
    const corruptedNs = (corrupted.namespaces as Record<string, Record<string, unknown>>)[
      'mattpocock/skills'
    ]!;
    const corruptedJourneys = corruptedNs.journeys as Array<Record<string, unknown>>;
    corruptedJourneys[0]!.category = 999;
    await fs.writeFile(graphsPath, JSON.stringify(corrupted));
    const invalidValidate = await service.validateGraphs({ scopeFilter: 'workspace' });

    // Assert
    expect(firstValidate.ok).toBe(true);
    if (firstValidate.ok) {
      expect(firstValidate.value[0]).toEqual(
        expect.objectContaining({ valid: true, formatted: true, errors: [] }),
      );
    }
    expect(secondValidate.ok).toBe(true);
    if (secondValidate.ok) {
      expect(secondValidate.value[0]).toEqual(
        expect.objectContaining({ valid: true, formatted: false, errors: [] }),
      );
    }
    expect(formattedDiskText.indexOf('"category": "Core Delivery"')).toBeLessThan(
      formattedDiskText.indexOf('"userPrompt": "Build a billing webhook handler"'),
    );
    expect(formattedDiskText.indexOf('"userPrompt": "Build a billing webhook handler"')).toBeLessThan(
      formattedDiskText.indexOf('"tagline": "Clarify, then ship tested code."'),
    );

    expect(delHelper.ok).toBe(true);
    const mpAfter = afterHelperDelete.namespaces['mattpocock/skills']!;
    expect(mpAfter.journeys[0]).toEqual({
      id: 'idea-to-code',
      title: 'Idea to Code',
      category: 'Core Delivery',
      userPrompt: 'Build a billing webhook handler',
      tagline: 'Clarify, then ship tested code.',
      steps: [
        {
          node: 'grill-me',
          invokes: [],
          note: 'Interview first.',
          prompt: '/grill-me design the webhook handler',
        },
        {
          node: 'implement',
          invokes: [],
          note: 'Build vertically.',
          prompt: '/implement build the webhook handler',
        },
      ],
    });
    expect(mpAfter.journeys[1]).toEqual({
      id: 'quick-check',
      title: 'Quick Design Check',
      category: 'Planning',
      userPrompt: 'Review a small API change.',
      tagline: 'Short interview before editing.',
      steps: [
        {
          node: 'grill-me',
          invokes: [],
          note: 'Quick check.',
          prompt: '/grill-me review small API change',
        },
      ],
    });

    expect(invalidValidate.ok).toBe(true);
    if (invalidValidate.ok) {
      expect(invalidValidate.value[0]?.valid).toBe(false);
      expect(invalidValidate.value[0]?.errors).toEqual([
        'namespaces["mattpocock/skills"].journeys[0].category must be a non-empty string.',
      ]);
    }
  });
});
