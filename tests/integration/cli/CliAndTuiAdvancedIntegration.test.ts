import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import {
  computeNamespaceGraphHash,
  computeSkillContentHash,
  SkillBaseService,
} from '@skillbase/core';
import { runCli, type CliIo } from '@skillbase/cli';

const tempDirs: string[] = [];

async function makeTempDir(): Promise<string> {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'skillbase-cli-adv-int-'));
  tempDirs.push(dir);
  return dir;
}

afterEach(async () => {
  while (tempDirs.length > 0) {
    const dir = tempDirs.pop()!;
    await fs.rm(dir, { recursive: true, force: true });
  }
});

function createBufferedIo(): {
  io: CliIo;
  stdout: () => string;
  stderr: () => string;
} {
  let out = '';
  let errOut = '';
  return {
    io: {
      stdout: (chunk) => {
        out += chunk;
      },
      stderr: (chunk) => {
        errOut += chunk;
      },
    },
    stdout: () => out,
    stderr: () => errOut,
  };
}

describe('CLI advanced batch, migration, conflict, and error-path integration (real filesystem)', () => {
  it('Given a multi-scope workspace with conflicts, sets, explanations, and graphs on real disk, when running batch enable/disable, bulk resolve, set/namespace promote/demote, custom scope CRUD, explain/graph filters, and scoped deletes, then disk state and JSON outputs stay consistent', async () => {
    // Arrange
    const root = await makeTempDir();
    const homeDir = path.join(root, 'home');
    const wsDir = path.join(root, 'workspace');
    const customDir = path.join(root, 'custom-skills');
    const wsSkills = path.join(wsDir, '.agents', 'skills');
    const wsDisabled = path.join(wsDir, '.agents', 'skills-disabled');
    const globalSkills = path.join(homeDir, '.agents', 'skills');

    await fs.mkdir(path.join(wsSkills, 'plan'), { recursive: true });
    await fs.mkdir(path.join(wsSkills, 'dup'), { recursive: true });
    await fs.mkdir(path.join(wsDisabled, 'acme', 'dup'), { recursive: true });
    await fs.mkdir(path.join(wsDisabled, 'acme', 'build'), { recursive: true });
    await fs.mkdir(path.join(wsSkills, 'build'), { recursive: true });
    await fs.mkdir(globalSkills, { recursive: true });
    await fs.mkdir(path.join(customDir, 'extra'), { recursive: true });

    const planMd = '---\nname: plan\nauthor: acme\n---\n# Plan\n';
    const dupMd = '---\nname: dup\nauthor: acme\n---\n# Dup\n';
    const buildMd = '---\nname: build\nauthor: acme\n---\n# Acme Build\n';
    await fs.writeFile(path.join(wsSkills, 'plan', 'SKILL.md'), planMd);
    await fs.writeFile(path.join(wsSkills, 'dup', 'SKILL.md'), dupMd);
    await fs.writeFile(path.join(wsDisabled, 'acme', 'dup', 'SKILL.md'), dupMd);
    await fs.writeFile(path.join(wsDisabled, 'acme', 'build', 'SKILL.md'), buildMd);
    await fs.writeFile(
      path.join(wsSkills, 'build', 'SKILL.md'),
      '---\nname: build\nauthor: rival\n---\n# Rival Build\n',
    );
    await fs.writeFile(
      path.join(customDir, 'extra', 'SKILL.md'),
      '---\nname: extra\nauthor: custom-ns\n---\n# Extra\n',
    );

    const planHash = computeSkillContentHash(planMd);
    await fs.writeFile(
      path.join(wsDir, '.agents', 'skillbase-explanations.json'),
      JSON.stringify({
        schemaVersion: 2,
        skills: {
          'acme/plan': {
            summary: 'Stale plan summary.',
            whenToUse: ['Start'],
            howItWorks: ['Plans'],
            taskGroup: 'Planning',
            platformLimits: [],
            differences: [],
            examples: ['/plan'],
            docsRead: [],
            docsWritten: [],
            contentHash: 'outdated-hash',
          },
        },
        namespaces: {
          acme: { authorDisplayName: 'Acme', aliases: [], suggestedWorkflow: ['1. /plan'] },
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
              headline: 'Acme Flow',
              summary: 'Build after plan',
              routerSkill: null,
              setupSkill: null,
              principles: ['Plan first'],
            },
            layers: [{ id: 'core', label: 'Core', band: 'spine', skills: ['plan', 'build'] }],
            nodes: [
              { id: 'plan', layer: 'core', role: 'entry', shortLabel: 'Plan', tagline: 'Plan' },
              { id: 'build', layer: 'core', role: 'stage', shortLabel: 'Build', tagline: 'Build' },
            ],
            edges: [{ from: 'plan', to: 'build', kind: 'next', label: 'next' }],
            journeys: [],
            sourceHash: computeNamespaceGraphHash([{ name: 'plan', contentHash: planHash }]),
            updatedAt: '2026-01-01T00:00:00.000Z',
          },
        },
      }),
    );

    const service = new SkillBaseService({ cwd: wsDir, homeDir });

    // Act — bulk resolve acme/* conflicts, batch toggle with skip-conflicts, set operations
    const resolveNsIo = createBufferedIo();
    const resolveNsCode = await runCli(
      ['resolve', 'acme/*', '--keep', 'active', '--yes', '--json'],
      {
        service,
        io: resolveNsIo.io,
      },
    );

    const enableNsIo = createBufferedIo();
    const enableNsCode = await runCli(['enable', 'acme/*', '--skip-conflicts', '--json'], {
      service,
      io: enableNsIo.io,
    });

    const setCreateIo = createBufferedIo();
    const setCreateCode = await runCli(['set', 'create', 'release', 'acme/plan', 'acme/dup'], {
      service,
      io: setCreateIo.io,
    });

    const disableSetIo = createBufferedIo();
    const disableSetCode = await runCli(['disable', '--set', 'release', '--json'], {
      service,
      io: disableSetIo.io,
    });

    const enableSetIo = createBufferedIo();
    const enableSetCode = await runCli(['enable', '--set', 'release', '--json'], {
      service,
      io: enableSetIo.io,
    });

    // Act — promote and demote skill across scopes
    const promoteSetIo = createBufferedIo();
    const promoteSetCode = await runCli(['promote', 'plan', '--from', 'workspace', '--json'], {
      service,
      io: promoteSetIo.io,
    });

    const demotePlanIo = createBufferedIo();
    const demoteSetCode = await runCli(['demote', 'plan', '--from', 'global', '--json'], {
      service,
      io: demotePlanIo.io,
    });

    // Act — custom scope add, list, remove
    const scopeAddIo = createBufferedIo();
    const scopeAddCode = await runCli(['scope', 'add', 'team', customDir], {
      service,
      io: scopeAddIo.io,
    });
    const scopeListIo = createBufferedIo();
    const scopeListCode = await runCli(['scope', 'list', '--json'], {
      service,
      io: scopeListIo.io,
    });
    const scopeRemoveIo = createBufferedIo();
    const scopeRemoveCode = await runCli(['scope', 'remove', 'team'], {
      service,
      io: scopeRemoveIo.io,
    });

    // Act — explain status / skill & graph --mermaid
    const staleIo = createBufferedIo();
    const staleCode = await runCli(['explain', '--status', '--json'], {
      service,
      io: staleIo.io,
    });
    const missingIo = createBufferedIo();
    const missingCode = await runCli(['explain', 'acme/plan', '--json'], {
      service,
      io: missingIo.io,
    });
    const mermaidIo = createBufferedIo();
    const mermaidCode = await runCli(['graph', 'acme', '--mermaid'], {
      service,
      io: mermaidIo.io,
    });

    // Act — delete rival/build then ensure release set contains plan & dup and delete --set release --yes
    const delRivalIo = createBufferedIo();
    const delRivalCode = await runCli(['delete', 'rival/build', '--yes', '--json'], {
      service,
      io: delRivalIo.io,
    });
    await runCli(['set', 'add', 'release', 'acme/plan', 'acme/dup'], {
      service,
      io: createBufferedIo().io,
    });
    const delSetIo = createBufferedIo();
    const delSetCode = await runCli(['delete', '--set', 'release', '--yes', '--json'], {
      service,
      io: delSetIo.io,
    });

    // Act — error paths (unknown command, missing args)
    const badCmdIo = createBufferedIo();
    const badCmdCode = await runCli(['nonexistent-subcommand'], {
      service,
      io: badCmdIo.io,
    });

    // Assert
    expect(resolveNsCode, resolveNsIo.stderr()).toBe(0);
    expect([0, 1]).toContain(enableNsCode);
    expect(enableNsIo.stdout()).toContain('build');
    expect(setCreateCode, setCreateIo.stderr()).toBe(0);
    expect(disableSetCode, disableSetIo.stderr()).toBe(0);
    expect(enableSetCode, enableSetIo.stderr()).toBe(0);
    expect(promoteSetCode, promoteSetIo.stderr()).toBe(0);
    expect(demoteSetCode, demotePlanIo.stderr()).toBe(0);
    expect(scopeAddCode, scopeAddIo.stderr()).toBe(0);
    expect(scopeListCode, scopeListIo.stderr()).toBe(0);
    expect(scopeListIo.stdout()).toContain('team');
    expect(scopeRemoveCode, scopeRemoveIo.stderr()).toBe(0);
    expect(staleCode, staleIo.stderr()).toBe(0);
    expect(staleIo.stdout()).toContain('plan');
    expect(missingCode, missingIo.stderr()).toBe(0);
    expect(mermaidCode, mermaidIo.stderr()).toBe(0);
    expect(mermaidIo.stdout()).toContain('flowchart');
    expect(delRivalCode, delRivalIo.stderr()).toBe(0);
    expect(delSetCode, delSetIo.stderr()).toBe(0);
    expect(badCmdCode).not.toBe(0);
    await expect(fs.stat(path.join(wsSkills, 'plan'))).rejects.toThrow();
    await expect(fs.stat(path.join(wsSkills, 'dup'))).rejects.toThrow();
  });
});
