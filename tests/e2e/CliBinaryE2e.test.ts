import { spawnSync } from 'node:child_process';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';

const BIN_PATH = path.resolve('packages/cli/dist/bin.js');
const tempDirs: string[] = [];

async function createTempDir(prefix: string): Promise<string> {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), prefix));
  tempDirs.push(dir);
  return dir;
}

function execSkillbase(
  args: readonly string[],
  options: { readonly cwd: string; readonly homeDir: string },
): { readonly exitCode: number; readonly stdout: string; readonly stderr: string; readonly elapsedMs: number } {
  const start = performance.now();
  const result = spawnSync(process.execPath, [BIN_PATH, ...args], {
    cwd: options.cwd,
    encoding: 'utf8',
    env: {
      ...process.env,
      HOME: options.homeDir,
      USERPROFILE: options.homeDir,
    },
  });
  const elapsedMs = Math.round(performance.now() - start);
  return {
    exitCode: result.status ?? 1,
    stdout: result.stdout ?? '',
    stderr: result.stderr ?? '',
    elapsedMs,
  };
}

afterEach(async () => {
  while (tempDirs.length > 0) {
    const dir = tempDirs.pop()!;
    await fs.rm(dir, { recursive: true, force: true });
  }
});

describe('Compiled SkillBase CLI binary E2E (isolated temp environment)', () => {
  it('Given a fully isolated multi-scope workspace with real lockfiles, frontmatter, relative symlinks, and git repo, when exercising every CLI workflow end to end, then all invariants hold', async () => {
    // Arrange
    const sandboxRoot = await createTempDir('skillbase-e2e-');
    const homeDir = path.join(sandboxRoot, 'home');
    const repoDir = path.join(sandboxRoot, 'workspace');
    const customDir = path.join(sandboxRoot, 'team-skills');

    await fs.mkdir(path.join(repoDir, '.git', 'info'), { recursive: true });

    // Global skill (will be shadowed by workspace copy of 'tdd')
    await fs.mkdir(path.join(homeDir, '.agents', 'skills', 'tdd'), { recursive: true });
    await fs.writeFile(
      path.join(homeDir, '.agents', 'skills', 'tdd', 'SKILL.md'),
      '---\nname: tdd\ndescription: Global TDD\n---\n',
    );

    // Workspace skills: Matt Pocock (lockfile), Poteto (frontmatter), local unassigned, and relative symlink
    await fs.writeFile(
      path.join(repoDir, 'skills-lock.json'),
      JSON.stringify({
        skills: {
          tdd: { source: 'mattpocock/skills', sourceType: 'github' },
          'grill-me': { source: 'mattpocock/skills', sourceType: 'github' },
        },
      }),
    );

    await fs.mkdir(path.join(repoDir, '.agents', 'skills', 'tdd'), { recursive: true });
    await fs.writeFile(
      path.join(repoDir, '.agents', 'skills', 'tdd', 'SKILL.md'),
      '---\nname: tdd\ndescription: Workspace TDD\n---\n',
    );

    await fs.mkdir(path.join(repoDir, 'vendor', 'grill-me-src'), { recursive: true });
    await fs.writeFile(
      path.join(repoDir, 'vendor', 'grill-me-src', 'SKILL.md'),
      '---\nname: grill-me\ndescription: Symlinked grill-me\ndisable-model-invocation: true\n---\n',
    );
    await fs.symlink(
      path.join('..', '..', 'vendor', 'grill-me-src'),
      path.join(repoDir, '.agents', 'skills', 'grill-me'),
    );

    await fs.mkdir(path.join(repoDir, '.agents', 'skills', 'react-compiler'), { recursive: true });
    await fs.writeFile(
      path.join(repoDir, '.agents', 'skills', 'react-compiler', 'SKILL.md'),
      '---\nname: react-compiler\nmetadata:\n  author: poteto\n---\n',
    );

    await fs.mkdir(path.join(repoDir, '.agents', 'skills', 'local-notes'), { recursive: true });
    await fs.writeFile(
      path.join(repoDir, '.agents', 'skills', 'local-notes', 'SKILL.md'),
      '---\nname: local-notes\n---\n',
    );

    // Nested monorepo skill
    await fs.mkdir(path.join(repoDir, 'packages', 'ui', '.agents', 'skills', 'ui-lint'), {
      recursive: true,
    });
    await fs.writeFile(
      path.join(repoDir, 'packages', 'ui', '.agents', 'skills', 'ui-lint', 'SKILL.md'),
      '---\nname: ui-lint\n---\n',
    );

    // Custom scope skill
    await fs.mkdir(path.join(customDir, 'shared-review'), { recursive: true });
    await fs.writeFile(
      path.join(customDir, 'shared-review', 'SKILL.md'),
      '---\nname: shared-review\n---\n',
    );

    const envOpts = { cwd: repoDir, homeDir };

    // 1. Register custom scope and verify list --json discovers all 4 scopes + provenance + shadowing
    const addScope = execSkillbase(['scope', 'add', 'team', customDir], envOpts);
    expect(addScope.exitCode).toBe(0);

    const listRes = execSkillbase(['list', '--json'], envOpts);
    expect(listRes.exitCode).toBe(0);
    const listed = (JSON.parse(listRes.stdout) as { skills: Array<Record<string, unknown>> }).skills;
    expect(listed.length).toBe(7);

    const globalTdd = listed.find((s) => s.scopeKind === 'global' && s.name === 'tdd');
    expect(globalTdd?.shadowedBy).toEqual(
      expect.objectContaining({ shadowedByScopeLabel: 'workspace' }),
    );
    const potetoSkill = listed.find((s) => s.name === 'react-compiler');
    expect(potetoSkill?.namespace).toBe('poteto');
    expect(potetoSkill?.namespaceSource).toBe('frontmatter');
    expect(listed.some((s) => s.scopeKind === 'nested' && s.name === 'ui-lint')).toBe(true);
    expect(listed.some((s) => s.scopeKind === 'custom' && s.name === 'shared-review')).toBe(true);

    // 1b. Filter by --invocation user-only returns only grill-me, and invalid filter exits 1
    const userOnlyList = execSkillbase(['list', '--invocation', 'user-only', '--json'], envOpts);
    expect(userOnlyList.exitCode).toBe(0);
    const userOnlySkills = (
      JSON.parse(userOnlyList.stdout) as { skills: Array<{ name: string; invocationMode: string }> }
    ).skills;
    expect(userOnlySkills).toEqual([
      expect.objectContaining({ name: 'grill-me', invocationMode: 'user-only' }),
    ]);
    const badInvocation = execSkillbase(['list', '--invocation', 'invalid'], envOpts);
    expect(badInvocation.exitCode).toBe(1);
    expect(badInvocation.stderr).toContain('InvalidArgument');

    // 1c. Filtered disable mattpocock/* --invocation user-only disables ONLY grill-me, leaving tdd active
    const disUserOnly = execSkillbase(
      ['disable', 'mattpocock/*', '--scope', 'workspace', '--invocation', 'user-only'],
      envOpts,
    );
    expect(disUserOnly.exitCode).toBe(0);
    expect(disUserOnly.stdout).toContain('Disable: 1 changed, 0 skipped, 0 conflicts.');
    expect(
      await fs
        .access(path.join(repoDir, '.agents', 'skills', 'tdd', 'SKILL.md'))
        .then(() => true)
        .catch(() => false),
    ).toBe(true);
    expect(
      execSkillbase(
        ['enable', 'mattpocock/*', '--scope', 'workspace', '--invocation', 'user-only'],
        envOpts,
      ).exitCode,
    ).toBe(0);

    // 2. Disable entire mattpocock/* namespace and verify relative symlink still reads cleanly in disabled dir
    const disNs = execSkillbase(['disable', 'mattpocock/*', '--scope', 'workspace'], envOpts);
    expect(disNs.exitCode).toBe(0);
    expect(disNs.stdout).toContain('Disable: 2 changed, 0 skipped, 0 conflicts.');
    const linkedDisabledContent = await fs.readFile(
      path.join(repoDir, '.agents', 'skills-disabled', 'grill-me', 'SKILL.md'),
      'utf8',
    );
    expect(linkedDisabledContent).toContain('Symlinked grill-me');

    // 3. Simulate external reinstall creating a conflict on 'tdd'
    await fs.mkdir(path.join(repoDir, '.agents', 'skills', 'tdd'), { recursive: true });
    await fs.writeFile(
      path.join(repoDir, '.agents', 'skills', 'tdd', 'SKILL.md'),
      '---\nname: tdd\ndescription: Reinstalled copy\n---\n',
    );

    const conflictEnable = execSkillbase(['enable', 'tdd', '--scope', 'workspace'], envOpts);
    expect(conflictEnable.exitCode).toBe(1);
    expect(conflictEnable.stderr).toContain('SkillConflict');

    // Resolve conflict keeping active copy
    const resolveRes = execSkillbase(
      ['resolve', 'tdd', '--keep', 'active', '--scope', 'workspace'],
      envOpts,
    );
    expect(resolveRes.exitCode).toBe(0);
    const survivingTdd = await fs.readFile(
      path.join(repoDir, '.agents', 'skills', 'tdd', 'SKILL.md'),
      'utf8',
    );
    expect(survivingTdd).toContain('Reinstalled copy');

    // 4. Manual namespace override + deterministic manifest check
    const setNs = execSkillbase(
      ['namespace', 'set', 'local-notes', 'barbosatek', '--scope', 'workspace'],
      envOpts,
    );
    expect(setNs.exitCode).toBe(0);

    // 5. Custom Skill Set workflow + imperative toggle
    expect(execSkillbase(['set', 'create', 'frontend', '--scope', 'workspace'], envOpts).exitCode).toBe(0);
    expect(
      execSkillbase(['set', 'add', 'frontend', 'react-compiler', 'tdd', '--scope', 'workspace'], envOpts)
        .exitCode,
    ).toBe(0);
    expect(execSkillbase(['disable', '--set', 'frontend', '--scope', 'workspace'], envOpts).exitCode).toBe(0);
    const setList = execSkillbase(['set', 'list', '--scope', 'workspace'], envOpts);
    expect(setList.stdout).toContain('[disabled] frontend (workspace) — 0/2 enabled');
    expect(execSkillbase(['enable', '--set', 'frontend', '--scope', 'workspace'], envOpts).exitCode).toBe(0);

    // 6. Gitignore helper (both .gitignore and --local .git/info/exclude, idempotent)
    expect(execSkillbase(['gitignore'], envOpts).exitCode).toBe(0);
    const secondGi = execSkillbase(['gitignore'], envOpts);
    expect(secondGi.exitCode).toBe(0);
    expect(secondGi.stdout).toContain('already present');
    expect(execSkillbase(['gitignore', '--local'], envOpts).exitCode).toBe(0);
    expect(await fs.readFile(path.join(repoDir, '.git', 'info', 'exclude'), 'utf8')).toContain(
      '.agents/skills-disabled/',
    );

    // 7. Delete skill with --dry-run and --yes (verifying lockfile + manifest cleanup and symlink target safety)
    const dryDel = execSkillbase(
      ['delete', 'grill-me', '--scope', 'workspace', '--dry-run'],
      envOpts,
    );
    expect(dryDel.exitCode).toBe(0);
    expect(dryDel.stdout).toContain('Dry run');

    const blockedDel = execSkillbase(['delete', 'grill-me', '--scope', 'workspace'], envOpts);
    expect(blockedDel.exitCode).toBe(1);
    expect(blockedDel.stderr).toContain('--yes');

    const realDel = execSkillbase(
      ['rm', 'grill-me', '--scope', 'workspace', '--yes', '--json'],
      envOpts,
    );
    expect(realDel.exitCode).toBe(0);
    expect(
      await fs
        .access(path.join(repoDir, 'vendor', 'grill-me-src', 'SKILL.md'))
        .then(() => true)
        .catch(() => false),
    ).toBe(true);
    const lockAfterDel = JSON.parse(
      await fs.readFile(path.join(repoDir, 'skills-lock.json'), 'utf8'),
    ) as { skills: Record<string, unknown> };
    expect(lockAfterDel.skills['grill-me']).toBeUndefined();

    // 8. Remove custom scope cleanly
    expect(execSkillbase(['scope', 'remove', 'team'], envOpts).exitCode).toBe(0);
  });

  it('Given more than 120 skills producing >64 KB of JSON stdout over a pipe, when compiled CLI runs list --json, then output is never truncated before exit', async () => {
    // Arrange
    const sandboxRoot = await createTempDir('skillbase-e2e-large-');
    const homeDir = path.join(sandboxRoot, 'home');
    const repoDir = path.join(sandboxRoot, 'workspace');
    const skillCount = 130;

    await Promise.all(
      Array.from({ length: skillCount }, async (_, idx) => {
        const name = `skill-${String(idx).padStart(3, '0')}`;
        const dir = path.join(repoDir, '.agents', 'skills', name);
        await fs.mkdir(dir, { recursive: true });
        await fs.writeFile(
          path.join(dir, 'SKILL.md'),
          `---\nname: ${name}\ndescription: Large output pipe flush test skill number ${idx}\n---\n`,
        );
      }),
    );

    // Act
    const res = execSkillbase(['list', '--scope', 'workspace', '--json'], {
      cwd: repoDir,
      homeDir,
    });
    const parsed = JSON.parse(res.stdout) as { skills: Array<{ name: string }> };

    // Assert
    expect(res.exitCode).toBe(0);
    expect(res.stdout.length).toBeGreaterThan(65536);
    expect(parsed.skills).toHaveLength(skillCount);
  });

  it('Given an isolated workspace, when running setup-skill and explain commands across missing, fresh, and stale states, then compiled CLI handles the full workflow', async () => {
    // Arrange
    const sandboxRoot = await createTempDir('skillbase-e2e-explain-');
    const homeDir = path.join(sandboxRoot, 'home');
    const repoDir = path.join(sandboxRoot, 'workspace');
    await fs.mkdir(path.join(repoDir, '.agents', 'skills', 'grill-me'), { recursive: true });
    await fs.writeFile(
      path.join(repoDir, 'skills-lock.json'),
      JSON.stringify({ skills: { 'grill-me': { source: 'mattpocock/skills' } } }),
    );
    const skillPath = path.join(repoDir, '.agents', 'skills', 'grill-me', 'SKILL.md');
    await fs.writeFile(skillPath, '---\nname: grill-me\ndisable-model-invocation: true\n---\n');
    const envOpts = { cwd: repoDir, homeDir };

    // Act — 1. setup-skill installs unified skillbase-setup companion skill globally
    const setupRes = execSkillbase(['setup-skill', '--json'], envOpts);
    expect(setupRes.exitCode).toBe(0);
    const setupJson = JSON.parse(setupRes.stdout) as {
      action: string;
      skills: Array<{ status: { name: string } }>;
      removedLegacySkills: string[];
    };
    expect(setupJson.action).toBe('installed');
    expect(setupJson.skills.map((s) => s.status.name)).toEqual(['skillbase-setup']);
    expect(setupJson.removedLegacySkills).toEqual([]);
    expect(
      await fs
        .access(path.join(homeDir, '.agents', 'skills', 'skillbase-setup', 'SKILL.md'))
        .then(() => true)
        .catch(() => false),
    ).toBe(true);

    // Act — 1b. graph --status -> write skillbase-graphs.json -> validate + mermaid export
    const graphStatusMissing = execSkillbase(
      ['graph', '--status', '--scope', 'workspace', '--json'],
      envOpts,
    );
    expect(graphStatusMissing.exitCode).toBe(0);
    const graphEntry = (
      JSON.parse(graphStatusMissing.stdout) as {
        entries: Array<{ namespace: string; status: string; sourceHash: string }>;
      }
    ).entries[0]!;
    expect(graphEntry.status).toBe('missing');

    await fs.writeFile(
      path.join(repoDir, '.agents', 'skillbase-graphs.json'),
      JSON.stringify({
        schemaVersion: 1,
        namespaces: {
          'mattpocock/skills': {
            namespace: 'mattpocock/skills',
            authorDisplayName: 'Matt Pocock',
            mentalModel: {
              headline: 'Single entry interview',
              summary: 'Start with grill-me.',
              routerSkill: 'grill-me',
              setupSkill: null,
              principles: ['Explore before building.'],
            },
            layers: [{ id: 'spine', label: 'Spine', band: 'spine', color: '#4ec9b0' }],
            nodes: [{ id: 'grill-me', layer: 'spine', order: 0, role: 'Discovery' }],
            edges: [],
            journeys: [
              {
                id: 'intro',
                title: 'Intro',
                steps: [{ node: 'grill-me', invokes: [], note: 'Interview user.' }],
              },
            ],
            sourceHash: graphEntry.sourceHash,
            updatedAt: '2026-12-28T00:00:00Z',
          },
        },
      }),
    );
    const graphValidate = execSkillbase(['graph', '--validate', '--scope', 'workspace'], envOpts);
    const graphMermaid = execSkillbase(
      ['graph', 'mattpocock', '--mermaid', '--scope', 'workspace'],
      envOpts,
    );
    expect(graphValidate.exitCode).toBe(0);
    expect(graphMermaid.exitCode).toBe(0);
    expect(graphMermaid.stdout).toContain('flowchart LR');
    expect(graphMermaid.stdout).toContain('grill_me["/grill-me"]');

    // Act — 2. explain --status reports missing and returns exact contentHash
    const statusMissing = execSkillbase(['explain', '--status', '--scope', 'workspace', '--json'], envOpts);
    expect(statusMissing.exitCode).toBe(0);
    const entry = (
      JSON.parse(statusMissing.stdout) as {
        entries: Array<{ skillName: string; status: string; contentHash: string }>;
      }
    ).entries[0]!;
    expect(entry.status).toBe('missing');

    // Act — 3. Write explanation store and validate + read skill & namespace guide
    const storePath = path.join(repoDir, '.agents', 'skillbase-explanations.json');
    await fs.writeFile(
      storePath,
      JSON.stringify({
        schemaVersion: 1,
        skills: {
          'grill-me': {
            summary: 'Runs a structured design interview.',
            produces: 'Design decisions',
            taskGroup: 'Planning',
            externalWrites: ['none'],
            platformLimits: [],
            differences: [],
            examples: ['/grill-me design a CLI'],
            contentHash: entry.contentHash,
            updatedAt: '2026-12-27T00:00:00Z',
          },
        },
        namespaces: {
          'mattpocock/skills': {
            authorDisplayName: 'Matt Pocock',
            aliases: ['mattpocock'],
            suggestedWorkflow: ['1. /grill-me'],
            updatedAt: '2026-12-27T00:00:00Z',
          },
        },
      }),
    );

    const validateRes = execSkillbase(['explain', '--validate', '--scope', 'workspace'], envOpts);
    const explainSkill = execSkillbase(['explain', 'grill-me', '--scope', 'workspace'], envOpts);
    const explainNs = execSkillbase(['explain', 'mattpocock', '--scope', 'workspace'], envOpts);

    // Act — 4. Mutate SKILL.md to verify staleness detection
    await fs.writeFile(skillPath, '---\nname: grill-me\ndisable-model-invocation: true\n---\nUpdated body\n');
    const statusStale = execSkillbase(['explain', '--status', '--scope', 'workspace', '--json'], envOpts);

    // Assert
    expect(validateRes.exitCode).toBe(0);
    expect(explainSkill.exitCode).toBe(0);
    expect(explainSkill.stdout).toContain('Runs a structured design interview.');
    expect(explainNs.exitCode).toBe(0);
    expect(explainNs.stdout).toContain('# Matt Pocock');
    expect(statusStale.exitCode).toBe(0);
    const staleEntry = (
      JSON.parse(statusStale.stdout) as { entries: Array<{ status: string }> }
    ).entries[0]!;
    expect(staleEntry.status).toBe('stale');
  });

  it('Given a v1.1.0 skillbase-graphs.json with Learning Journey fields, when running compiled graph validate, markdown, json, and mermaid commands, then optional fields round-trip cleanly and invalid optional types fail validation', async () => {
    // Arrange
    const sandboxRoot = await createTempDir('skillbase-e2e-graph-v11-');
    const homeDir = path.join(sandboxRoot, 'home');
    const repoDir = path.join(sandboxRoot, 'workspace');
    await fs.mkdir(path.join(repoDir, '.agents', 'skills', 'grill-me'), { recursive: true });
    await fs.mkdir(path.join(repoDir, '.agents', 'skills', 'tdd'), { recursive: true });
    await fs.writeFile(
      path.join(repoDir, 'skills-lock.json'),
      JSON.stringify({
        skills: {
          'grill-me': { source: 'mattpocock/skills' },
          tdd: { source: 'mattpocock/skills' },
        },
      }),
    );
    await fs.writeFile(
      path.join(repoDir, '.agents', 'skills', 'grill-me', 'SKILL.md'),
      '---\nname: grill-me\ndisable-model-invocation: true\n---\n# Grill\n',
    );
    await fs.writeFile(
      path.join(repoDir, '.agents', 'skills', 'tdd', 'SKILL.md'),
      '---\nname: tdd\n---\n# TDD\n',
    );
    const envOpts = { cwd: repoDir, homeDir };

    const statusRes = execSkillbase(['graph', '--status', '--scope', 'workspace', '--json'], envOpts);
    expect(statusRes.exitCode).toBe(0);
    const sourceHash = (
      JSON.parse(statusRes.stdout) as { entries: Array<{ sourceHash: string }> }
    ).entries[0]!.sourceHash;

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
                label: 'guides tests',
                evidence: 'Decisions feed TDD.',
              },
            ],
            journeys: [
              {
                id: 'idea-to-tests',
                title: 'Idea to Tested Code',
                category: '  Core Delivery  ',
                userPrompt: '  Build a billing webhook handler  ',
                tagline: '  Clarify requirements, then build with tests.  ',
                steps: [
                  {
                    node: 'grill-me',
                    invokes: [],
                    note: 'Interview user.',
                    prompt: '  /grill-me design the webhook handler  ',
                  },
                  {
                    node: 'tdd',
                    invokes: [],
                    note: 'Drive implementation with tests.',
                    prompt: '   ',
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

    // Act
    const validateRes = execSkillbase(['graph', '--validate', '--scope', 'workspace'], envOpts);
    const mdRes = execSkillbase(['graph', 'mattpocock', '--scope', 'workspace'], envOpts);
    const jsonRes = execSkillbase(
      ['graph', 'mattpocock', '--scope', 'workspace', '--json'],
      envOpts,
    );
    const mermaidRes = execSkillbase(
      ['graph', 'mattpocock', '--mermaid', '--scope', 'workspace'],
      envOpts,
    );

    // Corrupt step prompt to non-string and confirm --validate fails with exitCode 1
    const invalidDoc = JSON.parse(await fs.readFile(graphsPath, 'utf8')) as {
      namespaces: Record<string, { journeys: Array<{ steps: Array<Record<string, unknown>> }> }>;
    };
    invalidDoc.namespaces['mattpocock/skills']!.journeys[0]!.steps[0]!.prompt = 12345;
    await fs.writeFile(graphsPath, JSON.stringify(invalidDoc));
    const invalidRes = execSkillbase(['graph', '--validate', '--scope', 'workspace'], envOpts);

    // Assert
    expect(validateRes.exitCode).toBe(0);
    expect(mdRes.exitCode).toBe(0);
    expect(mdRes.stdout).toContain('**Category:** Core Delivery');
    expect(mdRes.stdout).toContain('*Clarify requirements, then build with tests.*');
    expect(mdRes.stdout).toContain('> "Build a billing webhook handler"');
    expect(mdRes.stdout).toContain('   - **Prompt:** `/grill-me design the webhook handler`');

    expect(jsonRes.exitCode).toBe(0);
    const parsedJson = JSON.parse(jsonRes.stdout) as {
      graph: {
        journeys: Array<{
          category?: string;
          userPrompt?: string;
          tagline?: string;
          steps: Array<{ prompt?: string }>;
        }>;
      };
    };
    expect(parsedJson.graph.journeys[0]?.category).toBe('Core Delivery');
    expect(parsedJson.graph.journeys[0]?.userPrompt).toBe('Build a billing webhook handler');
    expect(parsedJson.graph.journeys[0]?.tagline).toBe(
      'Clarify requirements, then build with tests.',
    );
    expect(parsedJson.graph.journeys[0]?.steps[0]?.prompt).toBe(
      '/grill-me design the webhook handler',
    );
    expect('prompt' in (parsedJson.graph.journeys[0]?.steps[1] ?? {})).toBe(false);

    expect(mermaidRes.exitCode).toBe(0);
    expect(mermaidRes.stdout).toContain('flowchart LR');
    expect(mermaidRes.stdout).toContain('grill_me -->|"flows-into: guides tests"| tdd');

    expect(invalidRes.exitCode).toBe(1);
    expect(invalidRes.stderr).toContain('steps[0].prompt must be a string.');
  });

  it('Given an isolated home directory with one SkillBase-managed legacy skill and one custom user skill, when running compiled skillbase setup-skill, then skillbase-setup installs, only the managed legacy skill is removed, and the custom skill is preserved', async () => {
    // Arrange
    const sandboxRoot = await createTempDir('skillbase-e2e-setup-legacy-');
    const homeDir = path.join(sandboxRoot, 'home');
    const repoDir = path.join(sandboxRoot, 'workspace');
    const managedExplainDir = path.join(homeDir, '.agents', 'skills', 'skillbase-explain');
    const customGraphDir = path.join(homeDir, '.agents', 'skills', 'skillbase-graph');
    const managedDisabledGraphDir = path.join(
      homeDir,
      '.agents',
      'skills-disabled',
      'skillbase-graph',
    );
    await fs.mkdir(repoDir, { recursive: true });
    await fs.mkdir(managedExplainDir, { recursive: true });
    await fs.mkdir(customGraphDir, { recursive: true });
    await fs.mkdir(managedDisabledGraphDir, { recursive: true });

    await fs.writeFile(
      path.join(managedExplainDir, 'SKILL.md'),
      '---\nname: skillbase-explain\nskillbase-companion-version: 1.1.0\n---\nLegacy explain\n',
    );
    await fs.writeFile(
      path.join(customGraphDir, 'SKILL.md'),
      '---\nname: skillbase-graph\ndescription: Custom graph helper\n---\nUser custom content\n',
    );
    await fs.writeFile(
      path.join(managedDisabledGraphDir, 'SKILL.md'),
      '---\nname: skillbase-graph\nskillbase-companion-version: 1.0.0\n---\nLegacy disabled graph\n',
    );

    const envOpts = { cwd: repoDir, homeDir };

    // Act
    const humanRes = execSkillbase(['setup-skill'], envOpts);
    const jsonRes = execSkillbase(['setup-skill', '--json'], envOpts);

    const setupMd = await fs.readFile(
      path.join(homeDir, '.agents', 'skills', 'skillbase-setup', 'SKILL.md'),
      'utf8',
    );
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
    expect(humanRes.exitCode).toBe(0);
    expect(humanRes.stdout).toContain('Installed companion skill skillbase-setup v1.0.0');
    expect(humanRes.stdout).toContain(
      'Removed legacy companion skills: skillbase-explain, skillbase-graph.',
    );
    expect(setupMd).toContain('name: skillbase-setup');
    expect(setupMd).toContain('disable-model-invocation: true');
    expect(setupMd).toContain('skillbase-companion-version: 1.0.0');
    expect(managedExplainExists).toBe(false);
    expect(managedDisabledGraphExists).toBe(false);
    expect(customGraphContent).toContain('User custom content');

    expect(jsonRes.exitCode).toBe(0);
    const secondJson = JSON.parse(jsonRes.stdout) as {
      action: string;
      skills: Array<{ status: { name: string } }>;
      removedLegacySkills: string[];
    };
    expect(secondJson.action).toBe('up-to-date');
    expect(secondJson.skills.map((s) => s.status.name)).toEqual(['skillbase-setup']);
    expect(secondJson.removedLegacySkills).toEqual([]);
  });
});
