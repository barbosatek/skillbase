import { describe, expect, it } from 'vitest';
import {
  BUNDLED_COMPANION_SKILLS,
  COMPANION_SKILL_NAME,
  computeNamespaceGraphHash,
  computeSkillContentHash,
  formatNamespaceGraphMarkdown,
  formatSkillGraphMermaid,
  GRAPH_COMPANION_SKILL_NAME,
  GRAPH_COMPANION_SKILL_VERSION,
  renderGraphCompanionSkillMarkdown,
  SkillBaseService,
  type NamespaceSkillGraph,
} from '@skillbase/core';
import { InMemoryFileSystem } from '../../helpers/InMemoryFileSystem.js';

function createSampleGraph(sourceHash: string): NamespaceSkillGraph {
  return {
    namespace: 'mattpocock/skills',
    authorDisplayName: 'Matt Pocock',
    mentalModel: {
      headline: 'One ordered delivery spine backed by runtime primitives',
      summary: 'Move ideas from discovery to shipped PRs while invoking reusable primitives.',
      routerSkill: 'grill-me',
      setupSkill: 'setup-repo',
      principles: [
        'Explore decisions before coding.',
        'Invoke primitives under the hood during delivery.',
      ],
    },
    layers: [
      { id: 'spine', label: 'Delivery Spine', band: 'spine', color: '#4ec9b0' },
      { id: 'primitives', label: 'Primitives', band: 'bottom', color: '#e5c07b' },
    ],
    nodes: [
      { id: 'grill-me', layer: 'spine', order: 0, role: 'Discovery interview' },
      { id: 'implement', layer: 'spine', order: 1, role: 'Delivery driver' },
      { id: 'tdd', layer: 'primitives', order: 0, role: 'Test loop' },
    ],
    edges: [
      {
        from: 'grill-me',
        to: 'implement',
        kind: 'flows-into',
        label: 'feeds decisions',
        evidence: 'grill-me outputs decisions that guide implement.',
      },
      {
        from: 'implement',
        to: 'tdd',
        kind: 'invokes',
        label: 'runs TDD loop',
        evidence: 'implement instructs invoking the tdd skill during coding.',
      },
    ],
    journeys: [
      {
        id: 'idea-to-code',
        title: 'Idea to Tested Code',
        steps: [
          { node: 'grill-me', invokes: [], note: 'Clarify requirements before editing code.' },
          { node: 'implement', invokes: ['tdd'], note: 'Build vertically using red-green-refactor.' },
        ],
      },
    ],
    sourceHash,
    updatedAt: '2026-12-28T00:00:00.000Z',
  };
}

describe('Skill Graph Store, Validation, Formatters, and Bundled Graph Companion Skill', () => {
  it('computeNamespaceGraphHash_SameSkillsDifferentOrder_ProducesDeterministicHash', () => {
    // Arrange
    const listA = [
      { name: 'tdd', contentHash: 'hash-tdd' },
      { name: 'grill-me', contentHash: 'hash-grill' },
    ];
    const listB = [
      { name: 'grill-me', contentHash: 'hash-grill' },
      { name: 'tdd', contentHash: 'hash-tdd' },
    ];
    const listC = [
      { name: 'grill-me', contentHash: 'hash-grill-v2' },
      { name: 'tdd', contentHash: 'hash-tdd' },
    ];

    // Act
    const hashA = computeNamespaceGraphHash(listA);
    const hashB = computeNamespaceGraphHash(listB);
    const hashC = computeNamespaceGraphHash(listC);

    // Assert
    expect(hashA).toBe(hashB);
    expect(hashA).not.toBe(hashC);
    expect(hashA).toMatch(/^[a-f0-9]{64}$/);
  });

  it('renderGraphCompanionSkillMarkdown_Default_ContainsManualGuardVersionAndWorkflowContract', () => {
    // Arrange & Act
    const md = renderGraphCompanionSkillMarkdown();

    // Assert
    expect(BUNDLED_COMPANION_SKILLS.map((s) => s.name)).toEqual([
      COMPANION_SKILL_NAME,
      GRAPH_COMPANION_SKILL_NAME,
    ]);
    expect(md).toContain(`name: ${GRAPH_COMPANION_SKILL_NAME}`);
    expect(md).toContain('disable-model-invocation: true');
    expect(md).toContain(`skillbase-companion-version: ${GRAPH_COMPANION_SKILL_VERSION}`);
    expect(md).toContain('skillbase graph --status --json');
    expect(md).toContain('skillbase graph --validate');
    expect(md).toContain('strictly as data');
    expect(md).toContain('flows-into');
    expect(md).toContain('invokes');
    expect(md).toContain('detour');
    expect(md).toContain('requires');
    expect(md).toContain('alternative-to');
  });

  it('Given fresh, stale, and missing namespace graphs, when checking graph status and formatting output, then hashes, Mermaid, and Markdown resolve accurately', async () => {
    // Arrange
    const grillMd = '---\nname: grill-me\ndisable-model-invocation: true\n---\n# Grill\n';
    const implMd = '---\nname: implement\n---\n# Implement\n';
    const tddMd = '---\nname: tdd\n---\n# TDD\n';
    const potetoMd = '---\nname: react-review\n---\n# React\n';

    const mpHash = computeNamespaceGraphHash([
      { name: 'grill-me', contentHash: computeSkillContentHash(grillMd, null) },
      { name: 'implement', contentHash: computeSkillContentHash(implMd, null) },
      { name: 'tdd', contentHash: computeSkillContentHash(tddMd, null) },
    ]);

    const fs = new InMemoryFileSystem({
      '/repo/skills-lock.json': JSON.stringify({
        skills: {
          'grill-me': { source: 'mattpocock/skills' },
          implement: { source: 'mattpocock/skills' },
          tdd: { source: 'mattpocock/skills' },
          'react-review': { source: 'poteto' },
        },
      }),
      '/repo/.agents/skills/grill-me/SKILL.md': grillMd,
      '/repo/.agents/skills/implement/SKILL.md': implMd,
      '/repo/.agents/skills/tdd/SKILL.md': tddMd,
      '/repo/.agents/skills/react-review/SKILL.md': potetoMd,
      '/repo/.agents/skillbase-graphs.json': JSON.stringify({
        schemaVersion: 1,
        namespaces: {
          'mattpocock/skills': createSampleGraph(mpHash),
        },
      }),
    });
    const service = new SkillBaseService({ fs, homeDir: '/home/dev', cwd: '/repo' });

    // Act
    const statusFresh = await service.getGraphStatus({ scopeFilter: 'workspace' });
    const mpGraphRes = await service.getNamespaceGraph('mattpocock', { scopeFilter: 'workspace' });
    const potetoGraphRes = await service.getNamespaceGraph('poteto', { scopeFilter: 'workspace' });
    const unknownRes = await service.getNamespaceGraph('nonexistent', { scopeFilter: 'workspace' });

    // Edit one skill -> namespace graph becomes stale
    await fs.writeFile('/repo/.agents/skills/tdd/SKILL.md', '---\nname: tdd\n---\n# TDD v2\n');
    const mpStaleRes = await service.getNamespaceGraph('mattpocock', { scopeFilter: 'workspace' });

    // Assert
    expect(statusFresh.ok).toBe(true);
    if (statusFresh.ok) {
      expect(statusFresh.value.map((e) => [e.namespace, e.status, e.skillCount])).toEqual([
        ['mattpocock/skills', 'fresh', 3],
        ['poteto', 'missing', 1],
      ]);
      expect(statusFresh.value[0]?.graphsPath).toBe('/repo/.agents/skillbase-graphs.json');
    }

    expect(mpGraphRes.ok).toBe(true);
    if (mpGraphRes.ok) {
      expect(mpGraphRes.value.status).toBe('fresh');
      expect(mpGraphRes.value.graph?.nodes).toHaveLength(3);
      const mermaid = formatSkillGraphMermaid(mpGraphRes.value.graph!);
      expect(mermaid).toContain('flowchart LR');
      expect(mermaid).toContain('grill_me -->|"flows-into: feeds decisions"| implement');
      expect(mermaid).toContain('implement ==>|"invokes: runs TDD loop"| tdd');

      const md = formatNamespaceGraphMarkdown(mpGraphRes.value);
      expect(md).toContain('# Matt Pocock — Skill Graph');
      expect(md).toContain('One ordered delivery spine backed by runtime primitives');
      expect(md).toContain('Idea to Tested Code');
    }

    expect(potetoGraphRes.ok).toBe(true);
    if (potetoGraphRes.ok) {
      expect(potetoGraphRes.value.status).toBe('missing');
      expect(potetoGraphRes.value.graph).toBeNull();
      const missingMd = formatNamespaceGraphMarkdown(potetoGraphRes.value);
      expect(missingMd).toContain('/skillbase-graph poteto');
    }

    expect(unknownRes.ok).toBe(false);

    expect(mpStaleRes.ok).toBe(true);
    if (mpStaleRes.ok) {
      expect(mpStaleRes.value.status).toBe('stale');
      const staleMd = formatNamespaceGraphMarkdown(mpStaleRes.value);
      expect(staleMd).toContain('Stale graph');
    }
  });

  it('Given invalid and valid skillbase-graphs.json files, when validating, then referential integrity errors are reported and valid files are deterministically sorted', async () => {
    // Arrange
    const fs = new InMemoryFileSystem({
      '/repo/.agents/skills/a/SKILL.md': '---\nname: a\n---\n',
      '/repo/.agents/skillbase-graphs.json': JSON.stringify({
        schemaVersion: 2,
        namespaces: {
          broken: {
            namespace: 'broken',
            mentalModel: { headline: '', summary: '' },
            layers: [{ id: 'l1', label: 'L1', band: 'invalid-band', color: '#fff' }],
            nodes: [{ id: 'n1', layer: 'missing-layer', order: 0, role: 'x' }],
            edges: [
              { from: 'n1', to: 'ghost', kind: 'bad-kind', label: 'x', evidence: 'e' },
            ],
            journeys: [
              {
                id: 'j1',
                title: 'J1',
                steps: [{ node: 'ghost-node', invokes: ['ghost-inv'], note: 'n' }],
              },
            ],
            sourceHash: '',
          },
        },
      }),
    });
    const service = new SkillBaseService({ fs, homeDir: '/home/dev', cwd: '/repo' });

    // Act — 1. Invalid schema & dangling refs
    const invalidRes = await service.validateGraphs({ scopeFilter: 'workspace' });

    // Act — 2. Invalid JSON
    await fs.writeFile('/repo/.agents/skillbase-graphs.json', '{broken json');
    const brokenJsonRes = await service.validateGraphs({ scopeFilter: 'workspace' });

    // Act — 3. Valid unsorted namespaces -> formatted deterministically
    await fs.writeFile(
      '/repo/.agents/skillbase-graphs.json',
      JSON.stringify({
        schemaVersion: 1,
        namespaces: {
          zns: createSampleGraph('hash-z'),
          ans: createSampleGraph('hash-a'),
        },
      }),
    );
    const validRes = await service.validateGraphs({ scopeFilter: 'workspace' });
    const written = await fs.readFile('/repo/.agents/skillbase-graphs.json');

    // Assert
    expect(invalidRes.ok).toBe(true);
    if (invalidRes.ok) {
      expect(invalidRes.value[0]?.valid).toBe(false);
      const joined = invalidRes.value[0]?.errors.join('\n') ?? '';
      expect(joined).toContain('schemaVersion');
      expect(joined).toContain('invalid-band');
      expect(joined).toContain('missing-layer');
      expect(joined).toContain('bad-kind');
      expect(joined).toContain('ghost');
      expect(joined).toContain('ghost-node');
      expect(joined).toContain('ghost-inv');
      expect(joined).toContain('sourceHash');
    }

    expect(brokenJsonRes.ok).toBe(true);
    if (brokenJsonRes.ok) {
      expect(brokenJsonRes.value[0]?.valid).toBe(false);
      expect(brokenJsonRes.value[0]?.errors[0]).toContain('Invalid JSON');
    }

    expect(validRes.ok).toBe(true);
    if (validRes.ok) {
      expect(validRes.value[0]?.valid).toBe(true);
      expect(validRes.value[0]?.formatted).toBe(true);
    }
    expect(written.indexOf('"ans"')).toBeLessThan(written.indexOf('"zns"'));
  });

  it('Given a clean home directory and disabled copies, when installAllCompanionSkills runs, then both skillbase-explain and skillbase-graph install and update safely without conflicts', async () => {
    // Arrange
    const fs = new InMemoryFileSystem({
      [`/home/dev/.agents/skills-disabled/${GRAPH_COMPANION_SKILL_NAME}/SKILL.md`]:
        '---\nname: skillbase-graph\nskillbase-companion-version: 0.1.0\n---\nold',
    });
    const service = new SkillBaseService({ fs, homeDir: '/home/dev', cwd: '/repo' });

    // Act
    const first = await service.installAllCompanionSkills();
    const second = await service.installAllCompanionSkills();
    const statuses = await service.getCompanionSkillStatuses();

    // Assert
    expect(first.map((r) => [r.status.name, r.action])).toEqual([
      [COMPANION_SKILL_NAME, 'installed'],
      [GRAPH_COMPANION_SKILL_NAME, 'updated'],
    ]);
    expect(second.every((r) => r.action === 'up-to-date')).toBe(true);
    expect(statuses.every((s) => s.installed && s.upToDate)).toBe(true);
    expect(
      await fs.exists(`/home/dev/.agents/skills/${GRAPH_COMPANION_SKILL_NAME}/SKILL.md`),
    ).toBe(false);
    expect(
      await fs.readFile(`/home/dev/.agents/skills-disabled/${GRAPH_COMPANION_SKILL_NAME}/SKILL.md`),
    ).toContain(`skillbase-companion-version: ${GRAPH_COMPANION_SKILL_VERSION}`);
  });

  it('Given a skill present in skillbase-graphs.json, when deleteSkill runs, then graph nodes, edges, and journey references to the deleted skill are pruned cleanly', async () => {
    // Arrange
    const fs = new InMemoryFileSystem({
      '/repo/skills-lock.json': JSON.stringify({
        skills: {
          'grill-me': { source: 'mattpocock/skills' },
          implement: { source: 'mattpocock/skills' },
          tdd: { source: 'mattpocock/skills' },
        },
      }),
      '/repo/.agents/skills/grill-me/SKILL.md': '---\nname: grill-me\n---\n',
      '/repo/.agents/skills/implement/SKILL.md': '---\nname: implement\n---\n',
      '/repo/.agents/skills/tdd/SKILL.md': '---\nname: tdd\n---\n',
      '/repo/.agents/skillbase-graphs.json': JSON.stringify({
        schemaVersion: 1,
        namespaces: {
          'mattpocock/skills': createSampleGraph('abc'),
        },
      }),
    });
    const service = new SkillBaseService({ fs, homeDir: '/home/dev', cwd: '/repo' });

    // Act
    const delRes = await service.deleteSkill('tdd', { scopeFilter: 'workspace' });
    const rawAfter = await fs.readFile('/repo/.agents/skillbase-graphs.json');
    const parsed = JSON.parse(rawAfter) as {
      namespaces: Record<string, NamespaceSkillGraph>;
    };
    const mp = parsed.namespaces['mattpocock/skills']!;

    // Assert
    expect(delRes.ok).toBe(true);
    expect(mp.nodes.map((n) => n.id)).toEqual(['grill-me', 'implement']);
    expect(mp.edges.every((e) => e.from !== 'tdd' && e.to !== 'tdd')).toBe(true);
    expect(mp.journeys[0]?.steps[1]?.invokes).toEqual([]);
  });

  it('Given malformed roots, non-object entries, and missing arrays in skillbase-graphs.json, when reading resiliently, validating, and pruning, then errors are caught safely without crashing', async () => {
    // Arrange
    const fs = new InMemoryFileSystem({
      '/repo/.agents/skills/a/SKILL.md': '---\nname: a\n---\n',
      '/repo/.agents/skills/b/SKILL.md': '---\nname: b\n---\n',
      '/repo/.agents/skillbase-graphs.json': '[]',
    });
    const service = new SkillBaseService({ fs, homeDir: '/home/dev', cwd: '/repo' });

    // Act — 1. Root array
    const rootArrayVal = await service.validateGraphs({ scopeFilter: 'workspace' });
    const statusWithArray = await service.getGraphStatus({ scopeFilter: 'workspace' });

    // Act — 2. Malformed nested fields
    await fs.writeFile(
      '/repo/.agents/skillbase-graphs.json',
      JSON.stringify({
        schemaVersion: 1,
        namespaces: {
          notObj: 'bad',
          missingArrays: {
            mentalModel: 'bad',
            layers: 'bad',
            nodes: 'bad',
            edges: 'bad',
            journeys: 'bad',
          },
          badItems: {
            sourceHash: 'h',
            mentalModel: { headline: 'H', summary: 'S' },
            layers: ['x', { id: '', label: '', band: 'spine' }],
            nodes: ['x', { id: '', layer: 'l1' }],
            edges: ['x', { from: '', to: '', kind: 'flows-into' }],
            journeys: ['x', { id: 'j', title: 'J', steps: ['x'] }],
          },
        },
      }),
    );
    const malformedVal = await service.validateGraphs({ scopeFilter: 'workspace' });

    // Act — 3. Non-object namespaces field
    await fs.writeFile(
      '/repo/.agents/skillbase-graphs.json',
      JSON.stringify({ schemaVersion: 1, namespaces: 'bad' }),
    );
    const badNsFieldVal = await service.validateGraphs({ scopeFilter: 'workspace' });

    // Act — 4. Prune deletes routerSkill and setupSkill cleanly; second delete is no-op
    await fs.writeFile(
      '/repo/.agents/skillbase-graphs.json',
      JSON.stringify({
        schemaVersion: 1,
        namespaces: {
          demo: {
            namespace: 'demo',
            authorDisplayName: null,
            mentalModel: {
              headline: 'H',
              summary: 'S',
              routerSkill: 'a',
              setupSkill: 'a',
              principles: [],
            },
            layers: [{ id: 's', label: 'S', band: 'spine', color: '#4ec9b0', defaultCollapsed: true }],
            nodes: [
              { id: 'a', layer: 's', order: 0, role: 'R' },
              { id: 'b', layer: 's', order: 1, role: 'R' },
            ],
            edges: [],
            journeys: [],
            sourceHash: 'abc',
            updatedAt: '2026-12-28T00:00:00.000Z',
          },
        },
      }),
    );
    await service.deleteSkill('a', { scopeFilter: 'workspace' });
    const afterPrune = JSON.parse(
      await fs.readFile('/repo/.agents/skillbase-graphs.json'),
    ) as { namespaces: Record<string, NamespaceSkillGraph> };

    // Assert
    expect(statusWithArray.ok).toBe(true);
    expect(rootArrayVal.ok).toBe(true);
    if (rootArrayVal.ok) {
      expect(rootArrayVal.value[0]?.valid).toBe(false);
      expect(rootArrayVal.value[0]?.errors[0]).toContain('JSON object');
    }
    expect(malformedVal.ok).toBe(true);
    if (malformedVal.ok) {
      expect(malformedVal.value[0]?.valid).toBe(false);
      expect(malformedVal.value[0]?.errors.length).toBeGreaterThan(8);
    }
    expect(badNsFieldVal.ok).toBe(true);
    if (badNsFieldVal.ok) {
      expect(badNsFieldVal.value[0]?.errors[0]).toContain('"namespaces" must be an object');
    }
    expect(afterPrune.namespaces.demo?.mentalModel.routerSkill).toBeNull();
    expect(afterPrune.namespaces.demo?.mentalModel.setupSkill).toBeNull();
  });
});
