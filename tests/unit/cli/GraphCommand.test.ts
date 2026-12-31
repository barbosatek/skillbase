import { describe, expect, it } from 'vitest';
import { runCli } from '@skillbase/cli';
import {
  computeNamespaceGraphHash,
  computeSkillContentHash,
  SETUP_COMPANION_SKILL_NAME,
  SkillBaseService,
} from '@skillbase/core';
import { InMemoryFileSystem } from '../../helpers/InMemoryFileSystem.js';

function createCapturedIo() {
  let stdout = '';
  let stderr = '';
  return {
    io: {
      stdout: (text: string) => {
        stdout += text;
      },
      stderr: (text: string) => {
        stderr += text;
      },
    },
    getStdout: () => stdout,
    getStderr: () => stderr,
  };
}

describe('CLI graph command and unified setup-skill', () => {
  it('Given a clean home directory with legacy companion skills, when setup-skill runs, then skillbase-setup installs globally, legacy skills are cleaned up, and second run reports up-to-date', async () => {
    // Arrange
    const fs = new InMemoryFileSystem({
      '/home/dev/.agents/skills/skillbase-explain/SKILL.md':
        '---\nname: skillbase-explain\nskillbase-companion-version: 1.1.0\n---\n',
      '/home/dev/.agents/skills/skillbase-graph/SKILL.md':
        '---\nname: skillbase-graph\nskillbase-companion-version: 1.0.0\n---\n',
    });
    const service = new SkillBaseService({ fs, homeDir: '/home/dev', cwd: '/repo' });

    // Act
    const first = createCapturedIo();
    const firstCode = await runCli(['setup-skill'], { service, io: first.io });

    const second = createCapturedIo();
    const secondCode = await runCli(['setup-skill', '--json'], { service, io: second.io });

    // Assert
    expect(firstCode).toBe(0);
    expect(first.getStdout()).toContain(SETUP_COMPANION_SKILL_NAME);
    expect(first.getStdout()).toContain(
      'Removed legacy companion skills: skillbase-explain, skillbase-graph.',
    );
    expect(await fs.exists(`/home/dev/.agents/skills/${SETUP_COMPANION_SKILL_NAME}/SKILL.md`)).toBe(
      true,
    );
    expect(await fs.exists('/home/dev/.agents/skills/skillbase-explain')).toBe(false);
    expect(await fs.exists('/home/dev/.agents/skills/skillbase-graph')).toBe(false);

    expect(secondCode).toBe(0);
    const json = JSON.parse(second.getStdout()) as {
      action: string;
      skills: Array<{ action: string; status: { name: string } }>;
      removedLegacySkills: string[];
    };
    expect(json.action).toBe('up-to-date');
    expect(json.skills.map((s) => s.status.name)).toEqual([SETUP_COMPANION_SKILL_NAME]);
    expect(json.removedLegacySkills).toEqual([]);
  });

  it('Given namespaces with fresh and missing graphs, when graph runs with --status, --validate, --mermaid, --json, and target name, then outputs and exit codes match expectations', async () => {
    // Arrange
    const grillMd = '---\nname: grill-me\n---\n# Grill\n';
    const tddMd = '---\nname: tdd\n---\n# TDD\n';
    const mpHash = computeNamespaceGraphHash([
      { name: 'grill-me', contentHash: computeSkillContentHash(grillMd, null) },
      { name: 'tdd', contentHash: computeSkillContentHash(tddMd, null) },
    ]);

    const fs = new InMemoryFileSystem({
      '/repo/skills-lock.json': JSON.stringify({
        skills: {
          'grill-me': { source: 'mattpocock/skills' },
          tdd: { source: 'mattpocock/skills' },
          react: { source: 'poteto' },
        },
      }),
      '/repo/.agents/skills/grill-me/SKILL.md': grillMd,
      '/repo/.agents/skills/tdd/SKILL.md': tddMd,
      '/repo/.agents/skills/react/SKILL.md': '---\nname: react\n---\n',
      '/repo/.agents/skillbase-graphs.json': JSON.stringify({
        schemaVersion: 1,
        namespaces: {
          'mattpocock/skills': {
            namespace: 'mattpocock/skills',
            authorDisplayName: 'Matt Pocock',
            mentalModel: {
              headline: 'Spine plus primitives',
              summary: 'Explore then test.',
              routerSkill: 'grill-me',
              setupSkill: null,
              principles: ['Clarify first.'],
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
                label: 'guides tests',
                evidence: 'Decisions feed TDD.',
              },
            ],
            journeys: [
              {
                id: 'main',
                title: 'Main Flow',
                steps: [
                  { node: 'grill-me', invokes: [], note: 'Clarify.' },
                  { node: 'tdd', invokes: [], note: 'Test.' },
                ],
              },
            ],
            sourceHash: mpHash,
            updatedAt: '2026-12-28T00:00:00.000Z',
          },
        },
      }),
    });
    const service = new SkillBaseService({ fs, homeDir: '/home/dev', cwd: '/repo' });

    // Act
    const statusJsonIo = createCapturedIo();
    const statusJsonCode = await runCli(['graph', '--status', '--scope', 'workspace', '--json'], {
      service,
      io: statusJsonIo.io,
    });

    const statusHumanIo = createCapturedIo();
    const statusHumanCode = await runCli(['graph', '--status', '--scope', 'workspace'], {
      service,
      io: statusHumanIo.io,
    });

    const mdIo = createCapturedIo();
    const mdCode = await runCli(['graph', 'mattpocock', '--scope', 'workspace'], {
      service,
      io: mdIo.io,
    });

    const mermaidIo = createCapturedIo();
    const mermaidCode = await runCli(['graph', 'mattpocock', '--mermaid', '--scope', 'workspace'], {
      service,
      io: mermaidIo.io,
    });

    const jsonIo = createCapturedIo();
    const jsonCode = await runCli(['graph', 'mattpocock', '--json', '--scope', 'workspace'], {
      service,
      io: jsonIo.io,
    });

    const missingMermaidIo = createCapturedIo();
    const missingMermaidCode = await runCli(
      ['graph', 'poteto', '--mermaid', '--scope', 'workspace'],
      {
        service,
        io: missingMermaidIo.io,
      },
    );

    const validIo = createCapturedIo();
    const validCode = await runCli(['graph', '--validate', '--scope', 'workspace'], {
      service,
      io: validIo.io,
    });

    const validJsonIo = createCapturedIo();
    const validJsonCode = await runCli(['graph', '--validate', '--scope', 'workspace', '--json'], {
      service,
      io: validJsonIo.io,
    });

    await fs.writeFile('/repo/.agents/skillbase-graphs.json', '{broken');
    const invalidIo = createCapturedIo();
    const invalidCode = await runCli(['graph', '--validate', '--scope', 'workspace'], {
      service,
      io: invalidIo.io,
    });

    const usageIo = createCapturedIo();
    const usageCode = await runCli(['graph'], { service, io: usageIo.io });

    const unknownIo = createCapturedIo();
    const unknownCode = await runCli(['graph', 'nonexistent', '--scope', 'workspace'], {
      service,
      io: unknownIo.io,
    });

    // Assert
    expect(statusJsonCode).toBe(0);
    const entries = (
      JSON.parse(statusJsonIo.getStdout()) as {
        entries: Array<{ namespace: string; status: string }>;
      }
    ).entries;
    expect(entries.map((e) => [e.namespace, e.status])).toEqual([
      ['mattpocock/skills', 'fresh'],
      ['poteto', 'missing'],
    ]);

    expect(statusHumanCode).toBe(0);
    expect(statusHumanIo.getStdout()).toContain('[fresh] mattpocock/skills');
    expect(statusHumanIo.getStdout()).toContain('[missing] poteto');

    expect(mdCode).toBe(0);
    expect(mdIo.getStdout()).toContain('# Matt Pocock — Skill Graph');
    expect(mdIo.getStdout()).toContain('Spine plus primitives');

    expect(mermaidCode).toBe(0);
    expect(mermaidIo.getStdout()).toContain('flowchart LR');
    expect(mermaidIo.getStdout()).toContain('grill_me -->|"flows-into: guides tests"| tdd');

    expect(jsonCode).toBe(0);
    expect((JSON.parse(jsonIo.getStdout()) as { status: string }).status).toBe('fresh');

    expect(missingMermaidCode).toBe(1);
    expect(missingMermaidIo.getStderr()).toContain('/skillbase-setup poteto');

    expect(validCode).toBe(0);
    expect(validIo.getStdout()).toContain('[valid]');
    expect(validJsonCode).toBe(0);
    expect(invalidCode).toBe(1);
    expect(invalidIo.getStderr()).toContain('Invalid JSON');
    expect(usageCode).toBe(1);
    expect(unknownCode).toBe(1);
  });

  it('Given missing and stale namespace graphs, when graph command renders Markdown, then hints reference /skillbase-setup and never /skillbase-graph', async () => {
    // Arrange
    const grillMd = '---\nname: grill-me\n---\n# Grill v2\n';
    const fs = new InMemoryFileSystem({
      '/repo/skills-lock.json': JSON.stringify({
        skills: {
          'grill-me': { source: 'mattpocock/skills' },
          react: { source: 'poteto' },
        },
      }),
      '/repo/.agents/skills/grill-me/SKILL.md': grillMd,
      '/repo/.agents/skills/react/SKILL.md': '---\nname: react\n---\n',
      '/repo/.agents/skillbase-graphs.json': JSON.stringify({
        schemaVersion: 1,
        namespaces: {
          'mattpocock/skills': {
            namespace: 'mattpocock/skills',
            authorDisplayName: 'Matt Pocock',
            mentalModel: {
              headline: 'Spine',
              summary: 'Summary.',
              routerSkill: null,
              setupSkill: null,
              principles: [],
            },
            layers: [{ id: 'spine', label: 'Spine', band: 'spine', color: '#4ec9b0' }],
            nodes: [{ id: 'grill-me', layer: 'spine', order: 0, role: 'Discovery' }],
            edges: [],
            journeys: [],
            sourceHash: 'outdated-hash',
            updatedAt: '2026-12-28T00:00:00.000Z',
          },
        },
      }),
    });
    const service = new SkillBaseService({ fs, homeDir: '/home/dev', cwd: '/repo' });

    // Act
    const missingIo = createCapturedIo();
    const missingCode = await runCli(['graph', 'poteto', '--scope', 'workspace'], {
      service,
      io: missingIo.io,
    });
    const staleIo = createCapturedIo();
    const staleCode = await runCli(['graph', 'mattpocock', '--scope', 'workspace'], {
      service,
      io: staleIo.io,
    });

    // Assert
    expect(missingCode).toBe(0);
    expect(missingIo.getStdout()).toContain('/skillbase-setup poteto');
    expect(missingIo.getStdout()).not.toContain('/skillbase-graph');

    expect(staleCode).toBe(0);
    expect(staleIo.getStdout()).toContain('/skillbase-setup mattpocock/skills');
    expect(staleIo.getStdout()).not.toContain('/skillbase-graph');
  });
});
