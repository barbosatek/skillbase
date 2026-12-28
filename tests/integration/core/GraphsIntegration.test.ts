import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import {
  COMPANION_SKILL_NAME,
  computeNamespaceGraphHash,
  computeSkillContentHash,
  GRAPH_COMPANION_SKILL_NAME,
  GRAPH_COMPANION_SKILL_VERSION,
  NodeFileSystem,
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

describe('Skill Graph Store and Dual Companion Skill integration (real filesystem)', () => {
  it('Given a real workspace and clean home dir, when installing companion skills, writing skillbase-graphs.json, editing a skill, and deleting a skill, then install, validation, staleness, and pruning work end-to-end on disk', async () => {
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

    // Act — 1. Install both bundled companion skills to real disk
    const installed = await service.installAllCompanionSkills();
    const graphSkillContent = await fs.readFile(
      path.join(homeDir, '.agents', 'skills', GRAPH_COMPANION_SKILL_NAME, 'SKILL.md'),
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
                steps: [
                  { node: 'grill-me', invokes: [], note: 'Interview.' },
                  { node: 'tdd', invokes: [], note: 'Test.' },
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
      [COMPANION_SKILL_NAME, 'installed'],
      [GRAPH_COMPANION_SKILL_NAME, 'installed'],
    ]);
    expect(graphSkillContent).toContain(`skillbase-companion-version: ${GRAPH_COMPANION_SKILL_VERSION}`);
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
});
