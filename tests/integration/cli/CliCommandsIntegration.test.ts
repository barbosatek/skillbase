import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import {
  computeSkillContentHash,
  computeNamespaceGraphHash,
  SkillBaseService,
} from '@skillbase/core';
import { runCli, type CliIo } from '../../../packages/cli/src/commands/runCli.js';

const tempDirs: string[] = [];

async function makeTempDir(prefix: string): Promise<string> {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), prefix));
  tempDirs.push(dir);
  return dir;
}

function createIo(): { io: CliIo; stdout: () => string; stderr: () => string } {
  const out: string[] = [];
  const errOut: string[] = [];
  return {
    io: {
      stdout: (t) => out.push(t),
      stderr: (t) => errOut.push(t),
    },
    stdout: () => out.join(''),
    stderr: () => errOut.join(''),
  };
}

afterEach(async () => {
  while (tempDirs.length > 0) {
    const dir = tempDirs.pop()!;
    await fs.rm(dir, { recursive: true, force: true });
  }
});

describe('CLI full command suite integration (real filesystem)', () => {
  it('Given a real multi-scope workspace with skills, sets, rivals, and git repo, when running CLI list, enable/disable, swap, resolve, namespace, set, scope, gitignore, and move commands, then disk state and outputs match', async () => {
    // Arrange
    const root = await makeTempDir('skillbase-cli-int-');
    const homeDir = path.join(root, 'home');
    const wsDir = path.join(root, 'workspace');
    const customDir = path.join(root, 'custom-skills', 'skills');

    const wsSkills = path.join(wsDir, '.agents', 'skills');
    const wsDisabled = path.join(wsDir, '.agents', 'skills-disabled');
    const globalSkills = path.join(homeDir, '.agents', 'skills');

    await fs.mkdir(path.join(wsDir, '.git', 'info'), { recursive: true });
    await fs.mkdir(path.join(wsSkills, 'tdd'), { recursive: true });
    await fs.mkdir(path.join(wsDisabled, 'author-b', 'tdd'), { recursive: true });
    await fs.mkdir(path.join(wsSkills, 'grill-me'), { recursive: true });
    await fs.mkdir(path.join(globalSkills, 'global-only'), { recursive: true });
    await fs.mkdir(customDir, { recursive: true });

    await fs.writeFile(
      path.join(wsSkills, 'tdd', 'SKILL.md'),
      '---\nname: tdd\nauthor: author-a\ndescription: Red-green-refactor\n---\n# TDD A\n',
    );
    await fs.writeFile(
      path.join(wsDisabled, 'author-b', 'tdd', 'SKILL.md'),
      '---\nname: tdd\nauthor: author-b\ndescription: Rival TDD\n---\n# TDD B\n',
    );
    await fs.writeFile(
      path.join(wsSkills, 'grill-me', 'SKILL.md'),
      '---\nname: grill-me\nauthor: author-a\ndisable-model-invocation: true\n---\n# Grill\n',
    );
    await fs.writeFile(
      path.join(globalSkills, 'global-only', 'SKILL.md'),
      '---\nname: global-only\nauthor: global-ns\n---\n# Global\n',
    );

    const service = new SkillBaseService({ homeDir, cwd: wsDir });

    // Act 1 — list (human + JSON + invocation filter)
    const listIo = createIo();
    expect(await runCli(['list'], { service, io: listIo.io })).toBe(0);
    expect(listIo.stdout()).toContain('author-a/tdd');
    expect(listIo.stdout()).toContain('author-b/tdd');

    const jsonListIo = createIo();
    expect(
      await runCli(['list', '--invocation', 'user-only', '--json'], { service, io: jsonListIo.io }),
    ).toBe(0);
    const parsedList = JSON.parse(jsonListIo.stdout()) as { skills: Array<{ name: string }> };
    expect(parsedList.skills.map((s) => s.name)).toEqual(['grill-me']);

    // Act 2 — enable rival (atomic swap on real disk!) + disable + re-enable
    const swapIo = createIo();
    expect(
      await runCli(['enable', 'author-b/tdd', '--scope', 'workspace'], { service, io: swapIo.io }),
    ).toBe(0);
    expect(swapIo.stdout()).toContain('Enabled author-b/tdd (disabled author-a/tdd).');

    const disableIo = createIo();
    expect(
      await runCli(['disable', 'grill-me', '--scope', 'workspace'], { service, io: disableIo.io }),
    ).toBe(0);
    expect(disableIo.stdout()).toContain('Disabled grill-me.');

    const enableIo = createIo();
    expect(
      await runCli(['enable', 'grill-me', '--scope', 'workspace'], { service, io: enableIo.io }),
    ).toBe(0);
    expect(enableIo.stdout()).toContain('Enabled grill-me.');

    // Act 3 — resolve cross-namespace conflict dry-run then real (--yes)
    const resolveDryIo = createIo();
    expect(
      await runCli(['resolve', 'tdd', '--keep', 'author-b', '--dry-run', '--scope', 'workspace'], {
        service,
        io: resolveDryIo.io,
      }),
    ).toBe(0);
    expect(resolveDryIo.stdout()).toContain('Would resolve conflict for tdd');

    const resolveRealIo = createIo();
    expect(
      await runCli(['resolve', 'tdd', '--keep', 'author-b', '--yes', '--scope', 'workspace'], {
        service,
        io: resolveRealIo.io,
      }),
    ).toBe(0);
    expect(resolveRealIo.stdout()).toContain('Resolved conflict for tdd');

    // Act 4 — namespace set/clear
    const nsSetIo = createIo();
    expect(
      await runCli(['namespace', 'set', 'grill-me', 'custom-team', '--scope', 'workspace'], {
        service,
        io: nsSetIo.io,
      }),
    ).toBe(0);
    expect(nsSetIo.stdout()).toContain('custom-team');
    const nsClearIo = createIo();
    expect(
      await runCli(['namespace', 'clear', 'grill-me', '--scope', 'workspace'], {
        service,
        io: nsClearIo.io,
      }),
    ).toBe(0);
    expect(nsClearIo.stdout()).toContain('Cleared manual namespace');

    // Act 5 — set create / add / list / disable --set / enable --set / remove / delete
    const setIo = createIo();
    expect(
      await runCli(['set', 'create', 'core-flow', '--scope', 'workspace'], {
        service,
        io: setIo.io,
      }),
    ).toBe(0);
    expect(
      await runCli(['set', 'add', 'core-flow', 'grill-me', '--scope', 'workspace'], {
        service,
        io: setIo.io,
      }),
    ).toBe(0);
    expect(await runCli(['set', 'list', '--scope', 'workspace'], { service, io: setIo.io })).toBe(
      0,
    );
    expect(
      await runCli(['disable', '--set', 'core-flow', '--scope', 'workspace'], {
        service,
        io: setIo.io,
      }),
    ).toBe(0);
    expect(
      await runCli(['enable', '--set', 'core-flow', '--scope', 'workspace'], {
        service,
        io: setIo.io,
      }),
    ).toBe(0);
    expect(
      await runCli(['set', 'remove', 'core-flow', 'grill-me', '--scope', 'workspace'], {
        service,
        io: setIo.io,
      }),
    ).toBe(0);
    expect(
      await runCli(['set', 'delete', 'core-flow', '--scope', 'workspace'], {
        service,
        io: setIo.io,
      }),
    ).toBe(0);
    expect(setIo.stdout()).toContain('Deleted skill set "core-flow"');

    // Act 6 — scope add / list / remove + gitignore (.gitignore & .git/info/exclude)
    const scopeIo = createIo();
    expect(await runCli(['scope', 'add', 'team', customDir], { service, io: scopeIo.io })).toBe(0);
    expect(await runCli(['scope', 'list'], { service, io: scopeIo.io })).toBe(0);
    expect(await runCli(['scope', 'remove', 'team'], { service, io: scopeIo.io })).toBe(0);
    expect(scopeIo.stdout()).toContain('Removed custom scope "team"');

    const gitIo = createIo();
    expect(await runCli(['gitignore', '--scope', 'workspace'], { service, io: gitIo.io })).toBe(0);
    expect(
      await runCli(['gitignore', '--local', '--scope', 'workspace'], { service, io: gitIo.io }),
    ).toBe(0);
    expect(gitIo.stdout()).toContain('.gitignore');
    expect(gitIo.stdout()).toContain('exclude');

    // Act 7 — promote / demote / delete --dry-run / delete --yes
    const moveIo = createIo();
    expect(await runCli(['promote', 'grill-me', '--dry-run'], { service, io: moveIo.io })).toBe(0);
    expect(await runCli(['promote', 'grill-me'], { service, io: moveIo.io })).toBe(0);
    expect(
      await runCli(['demote', 'grill-me', '--to', 'workspace'], { service, io: moveIo.io }),
    ).toBe(0);
    expect(moveIo.stdout()).toContain('Moved: 1');

    const delIo = createIo();
    expect(
      await runCli(['delete', 'grill-me', '--scope', 'workspace', '--dry-run'], {
        service,
        io: delIo.io,
      }),
    ).toBe(0);
    expect(
      await runCli(['delete', 'grill-me', '--scope', 'workspace', '--yes'], {
        service,
        io: delIo.io,
      }),
    ).toBe(0);
    expect(delIo.stdout()).toContain('Deleted (1 skill)');
  });

  it('Given real explanation and skill graph stores on disk, when running setup-skill, explain, and graph CLI commands, then formatted markdown, mermaid, status, and validation succeed', async () => {
    // Arrange
    const root = await makeTempDir('skillbase-cli-meta-int-');
    const homeDir = path.join(root, 'home');
    const wsDir = path.join(root, 'workspace');
    const wsSkills = path.join(wsDir, '.agents', 'skills');
    await fs.mkdir(path.join(wsSkills, 'plan'), { recursive: true });
    await fs.mkdir(path.join(wsSkills, 'build'), { recursive: true });

    const planContent = '---\nname: plan\nauthor: acme\n---\n# Plan\n';
    const buildContent = '---\nname: build\nauthor: acme\n---\n# Build\n';
    await fs.writeFile(path.join(wsSkills, 'plan', 'SKILL.md'), planContent);
    await fs.writeFile(path.join(wsSkills, 'build', 'SKILL.md'), buildContent);

    const planHash = computeSkillContentHash(planContent);
    const buildHash = computeSkillContentHash(buildContent);
    const graphHash = computeNamespaceGraphHash([
      { name: 'plan', contentHash: planHash },
      { name: 'build', contentHash: buildHash },
    ]);

    await fs.writeFile(
      path.join(wsDir, '.agents', 'skillbase-explanations.json'),
      JSON.stringify({
        schemaVersion: 2,
        skills: {
          'acme/plan': {
            summary: 'Plans features.',
            whenToUse: ['Before building'],
            howItWorks: ['Writes a spec'],
            taskGroup: 'Planning',
            platformLimits: [],
            differences: [],
            examples: ['/plan auth'],
            docsRead: [{ path: 'README.md', purpose: 'Read context' }],
            docsWritten: [{ path: 'docs/spec.md', purpose: 'Write spec' }],
            contentHash: planHash,
          },
        },
        namespaces: {
          acme: {
            authorDisplayName: 'Acme Corp',
            aliases: ['ac'],
            suggestedWorkflow: ['1. /plan', '2. /build'],
          },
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
            authorDisplayName: 'Acme Corp',
            mentalModel: {
              headline: 'Plan then build',
              summary: 'Two-step loop.',
              routerSkill: null,
              setupSkill: null,
              principles: ['Plan first'],
            },
            layers: [{ id: 'core', label: 'Core', band: 'spine', order: 0, color: '#58a6ff' }],
            nodes: [
              { id: 'plan', layer: 'core', order: 0, role: 'Planner' },
              { id: 'build', layer: 'core', order: 1, role: 'Builder' },
            ],
            edges: [
              {
                from: 'plan',
                to: 'build',
                kind: 'flows-into',
                label: 'spec',
                evidence: 'SKILL.md',
              },
            ],
            journeys: [
              {
                id: 'ship',
                title: 'Plan to Build',
                category: 'Feature',
                userPrompt: 'Build a feature',
                tagline: 'Two clean steps',
                steps: [
                  { node: 'plan', invokes: [], note: 'Plan first', prompt: '/plan auth' },
                  { node: 'build', invokes: [], note: 'Then build', prompt: '/build auth' },
                ],
              },
            ],
            sourceHash: graphHash,
            updatedAt: '2026-01-01T00:00:00.000Z',
          },
        },
      }),
    );

    const service = new SkillBaseService({ homeDir, cwd: wsDir });

    // Act
    const setupIo = createIo();
    expect(await runCli(['setup-skill'], { service, io: setupIo.io })).toBe(0);
    expect(await runCli(['setup-skill'], { service, io: setupIo.io })).toBe(0);

    const explainIo = createIo();
    expect(
      await runCli(['explain', '--status', '--scope', 'workspace'], { service, io: explainIo.io }),
    ).toBe(0);
    expect(
      await runCli(['explain', '--validate', '--scope', 'workspace'], {
        service,
        io: explainIo.io,
      }),
    ).toBe(0);
    expect(
      await runCli(['explain', 'plan', '--scope', 'workspace'], { service, io: explainIo.io }),
    ).toBe(0);
    expect(
      await runCli(['explain', 'acme', '--scope', 'workspace'], { service, io: explainIo.io }),
    ).toBe(0);

    const graphIo = createIo();
    expect(
      await runCli(['graph', '--status', '--scope', 'workspace'], { service, io: graphIo.io }),
    ).toBe(0);
    expect(
      await runCli(['graph', '--validate', '--scope', 'workspace'], { service, io: graphIo.io }),
    ).toBe(0);
    expect(
      await runCli(['graph', 'acme', '--scope', 'workspace'], { service, io: graphIo.io }),
    ).toBe(0);
    expect(
      await runCli(['graph', 'acme', '--mermaid', '--scope', 'workspace'], {
        service,
        io: graphIo.io,
      }),
    ).toBe(0);

    // Assert
    expect(setupIo.stdout()).toContain('Installed companion skill');
    expect(setupIo.stdout()).toContain('already up-to-date');
    expect(explainIo.stdout()).toContain('Plans features.');
    expect(explainIo.stdout()).toContain('Acme Corp');
    expect(graphIo.stdout()).toContain('Plan then build');
    expect(graphIo.stdout()).toContain('flowchart');
  });
});
