import React from 'react';
import { render } from 'ink-testing-library';
import { describe, expect, it, vi } from 'vitest';
import { App, buildTuiRows, fuzzyMatch, runCli } from '@skillbase/cli';
import { computeSkillContentHash, SkillBaseService } from '@skillbase/core';
import { InMemoryFileSystem } from '../../helpers/InMemoryFileSystem.js';

async function flushUi(ms = 35): Promise<void> {
  await new Promise((resolve) => setTimeout(resolve, ms));
}

describe('TUI model helpers', () => {
  it('fuzzyMatch_ExactSubsequenceAndMismatch_ReturnsExpectedBoolean', () => {
    // Arrange & Act & Assert
    expect(fuzzyMatch('', 'anything')).toBe(true);
    expect(fuzzyMatch('tdd', 'mattpocock/skills tdd')).toBe(true);
    expect(fuzzyMatch('grm', 'grill-me')).toBe(true);
    expect(fuzzyMatch('xyz', 'grill-me')).toBe(false);
  });

  it('buildTuiRows_AcrossModesAndSearch_BuildsExpectedGroupedRows', async () => {
    // Arrange
    const fs = new InMemoryFileSystem({
      '/repo/skills-lock.json': JSON.stringify({
        skills: { tdd: { source: 'mattpocock/skills' } },
      }),
      '/repo/.agents/skillbase.json': JSON.stringify({
        schemaVersion: 2,
        namespaces: {},
        activeProvenance: {},
        sets: { core: ['mattpocock/skills/tdd'], emptySet: [] },
      }),
      '/repo/.agents/skills/tdd/SKILL.md': '---\nname: tdd\n---\n',
      '/repo/.agents/skills-disabled/unassigned/lone/SKILL.md': '---\nname: lone\n---\n',
    });
    const service = new SkillBaseService({ fs, homeDir: '/home/dev', cwd: '/repo' });
    const skillsRes = await service.discoverSkills();
    const setsRes = await service.listSets();
    if (!skillsRes.ok || !setsRes.ok) {
      throw new Error('Failed to load fixtures');
    }

    // Act
    const byNamespace = buildTuiRows(skillsRes.value, setsRes.value, 'namespace', '');
    const bySet = buildTuiRows(skillsRes.value, setsRes.value, 'set', '');
    const bySetFiltered = buildTuiRows(skillsRes.value, setsRes.value, 'set', 'tdd');
    const byScope = buildTuiRows(skillsRes.value, setsRes.value, 'scope', '');

    // Assert
    expect(byNamespace.some((r) => r.kind === 'group' && r.label === 'mattpocock/skills')).toBe(
      true,
    );
    expect(bySet.some((r) => r.kind === 'group' && r.label === 'emptySet')).toBe(true);
    expect(bySet.some((r) => r.kind === 'group' && r.label === '(no set)')).toBe(true);
    expect(bySetFiltered.some((r) => r.kind === 'group' && r.label === 'emptySet')).toBe(false);
    expect(byScope.some((r) => r.kind === 'group' && r.label === 'workspace')).toBe(true);
  });
});

describe('Interactive Ink TUI', () => {
  it('Given skills with namespaces, sets, shadowing, and conflicts, when navigating, searching, switching views, and toggling with Space, then UI and filesystem update accurately', async () => {
    // Arrange
    const fs = new InMemoryFileSystem({
      '/home/dev/.agents/skills/tdd/SKILL.md': '---\nname: tdd\n---\n',
      '/repo/skills-lock.json': JSON.stringify({
        skills: {
          tdd: { source: 'mattpocock/skills' },
          dup: { source: 'mattpocock/skills' },
        },
      }),
      '/repo/.agents/skillbase.json': JSON.stringify({
        schemaVersion: 2,
        namespaces: {},
        activeProvenance: {},
        sets: { core: ['mattpocock/skills/tdd'] },
      }),
      '/repo/.agents/skills/tdd/SKILL.md': '---\nname: tdd\n---\n',
      '/repo/.agents/skills/dup/SKILL.md': '---\nname: dup\n---\n',
      '/repo/.agents/skills-disabled/mattpocock/skills/dup/SKILL.md': '---\nname: dup\n---\n',
    });
    const service = new SkillBaseService({ fs, homeDir: '/home/dev', cwd: '/repo' });
    const onExit = vi.fn();

    // Act
    const instance = render(<App service={service} onExit={onExit} />);
    await flushUi();

    const initialFrame = instance.lastFrame() ?? '';
    expect(initialFrame).toContain('SkillBase');
    expect(initialFrame).toContain('mattpocock/skills');
    expect(initialFrame).toContain('CONFLICT');
    expect(initialFrame).toContain('shadowed by workspace');

    // Row 0 is group "mattpocock/skills", Row 1 is active conflicted "dup", Row 2 is disabled conflicted "dup", Row 3 is "tdd"
    instance.stdin.write('j'); // select active dup (same-namespace conflict)
    await flushUi();
    instance.stdin.write(' '); // try toggling conflicted skill
    await flushUi();
    expect(instance.lastFrame() ?? '').toContain('skillbase resolve dup');

    instance.stdin.write('j'); // select disabled dup
    await flushUi();
    instance.stdin.write('j'); // select tdd (enabled)
    await flushUi();
    instance.stdin.write(' '); // disable tdd
    await flushUi();
    expect(await fs.exists('/repo/.agents/skills-disabled/mattpocock/skills/tdd/SKILL.md')).toBe(
      true,
    );
    expect(instance.lastFrame() ?? '').toContain('Disabled tdd.');

    // Toggle tdd back on
    instance.stdin.write(' ');
    await flushUi();
    expect(await fs.exists('/repo/.agents/skills/tdd/SKILL.md')).toBe(true);

    // Switch to Skill Set view ('2') and toggle set header ("core")
    instance.stdin.write('2');
    await flushUi();
    expect(instance.lastFrame() ?? '').toContain('Grouped by set.');

    // Row 0 is "(no set)", row 2 is "core" — jump to core via search!
    instance.stdin.write('/');
    await flushUi();
    instance.stdin.write('tddx');
    await flushUi();
    instance.stdin.write('\x7f'); // backspace 'x' -> 'tdd'
    await flushUi();
    instance.stdin.write('\r'); // Enter exits search
    await flushUi();
    expect(instance.lastFrame() ?? '').toContain('Search: tdd');

    // Toggle set "core" header (row 0 when filtered to tdd in set view)
    instance.stdin.write(' ');
    await flushUi();
    expect(await fs.exists('/repo/.agents/skills-disabled/mattpocock/skills/tdd/SKILL.md')).toBe(
      true,
    );

    // Clear search with Esc, switch to scope ('3'), cycle with Tab, refresh ('r'), quit ('q')
    instance.stdin.write('\x1b');
    await flushUi();
    instance.stdin.write('3');
    await flushUi();
    expect(instance.lastFrame() ?? '').toContain('Grouped by scope.');
    instance.stdin.write(' '); // scope group message
    await flushUi();
    expect(instance.lastFrame() ?? '').toContain('Select an individual skill');

    instance.stdin.write('\t'); // Tab cycles back to namespace
    await flushUi();
    instance.stdin.write(' '); // Toggle mattpocock/skills namespace group!
    await flushUi();
    expect(instance.lastFrame() ?? '').toContain('namespace "mattpocock/skills"');

    instance.stdin.write('r');
    await flushUi();
    instance.stdin.write('q');
    await flushUi();

    // Assert
    expect(onExit).toHaveBeenCalledTimes(1);
    instance.unmount();
  });

  it('Given no args in TTY vs non-TTY, when runCli runs, then TTY launches TUI and non-TTY prints usage', async () => {
    // Arrange
    const service = new SkillBaseService({
      fs: new InMemoryFileSystem(),
      homeDir: '/home/dev',
      cwd: '/repo',
    });
    const launchTui = vi.fn(async () => 0);
    let nonTtyOut = '';

    // Act
    const ttyCode = await runCli([], { service, isTTY: true, launchTui });
    const nonTtyCode = await runCli([], {
      service,
      isTTY: false,
      launchTui,
      io: {
        stdout: (text) => {
          nonTtyOut += text;
        },
        stderr: () => {},
      },
    });

    // Assert
    expect(ttyCode).toBe(0);
    expect(launchTui).toHaveBeenCalledTimes(1);
    expect(nonTtyCode).toBe(0);
    expect(nonTtyOut).toContain('Usage: skillbase');
  });

  it('Given skills with mixed invocation modes, when pressing f in the TUI, then filter cycles, badges display, empty groups hide, and group Space toggles only visible filtered skills', async () => {
    // Arrange
    const fs = new InMemoryFileSystem({
      '/repo/skills-lock.json': JSON.stringify({
        skills: {
          'grill-me': { source: 'mattpocock/skills' },
          tdd: { source: 'mattpocock/skills' },
          internal: { source: 'poteto' },
        },
      }),
      '/repo/.agents/skillbase.json': JSON.stringify({
        schemaVersion: 2,
        namespaces: {},
        activeProvenance: {},
        sets: {
          workflow: ['mattpocock/skills/grill-me', 'mattpocock/skills/tdd'],
          backgroundOnly: ['poteto/internal'],
        },
      }),
      '/repo/.agents/skills/grill-me/SKILL.md':
        '---\nname: grill-me\ndisable-model-invocation: true\n---\n',
      '/repo/.agents/skills/tdd/SKILL.md': '---\nname: tdd\n---\n',
      '/repo/.agents/skills/internal/SKILL.md': '---\nname: internal\nuser-invocable: false\n---\n',
    });
    const service = new SkillBaseService({ fs, homeDir: '/home/dev', cwd: '/repo' });
    const instance = render(<App service={service} />);
    await flushUi();
    const initialFrame = instance.lastFrame() ?? '';

    // Act
    instance.stdin.write('f'); // -> User-only
    await flushUi();
    const userOnlyFrame = instance.lastFrame() ?? '';

    instance.stdin.write(' '); // Toggle mattpocock/skills namespace header (only grill-me)
    await flushUi();
    const grillDisabledAfterNs = await fs.exists(
      '/repo/.agents/skills-disabled/mattpocock/skills/grill-me/SKILL.md',
    );
    const tddActiveAfterNs = await fs.exists('/repo/.agents/skills/tdd/SKILL.md');

    // Switch to Skill Set view ('2') while User-only filter is active -> backgroundOnly hidden, workflow header re-enables ONLY grill-me
    instance.stdin.write('2');
    await flushUi();
    const filteredSetFrame = instance.lastFrame() ?? '';
    instance.stdin.write(' '); // Toggle workflow set header
    await flushUi();
    const grillReEnabledAfterSet = await fs.exists('/repo/.agents/skills/grill-me/SKILL.md');

    instance.stdin.write('f'); // -> User-invocable
    await flushUi();
    const userInvocableFrame = instance.lastFrame() ?? '';

    instance.stdin.write('f'); // -> Model-invocable
    await flushUi();
    const modelInvocableFrame = instance.lastFrame() ?? '';

    instance.stdin.write('f'); // -> All
    await flushUi();
    const allFrame = instance.lastFrame() ?? '';

    instance.unmount();

    // Assert
    expect(initialFrame).toContain('slash-only');
    expect(initialFrame).toContain('agent-only');
    expect(initialFrame).toContain('auto + slash');
    expect(initialFrame).toContain('poteto');
    expect(userOnlyFrame).toContain('Filter: User-only.');
    expect(userOnlyFrame).toContain('grill-me');
    expect(userOnlyFrame).not.toContain('poteto');
    expect(userOnlyFrame).not.toContain('tdd');
    expect(grillDisabledAfterNs).toBe(true);
    expect(tddActiveAfterNs).toBe(true);
    expect(filteredSetFrame).toContain('workflow');
    expect(filteredSetFrame).not.toContain('backgroundOnly');
    expect(grillReEnabledAfterSet).toBe(true);
    expect(userInvocableFrame).toContain('Filter: User-invocable');
    expect(modelInvocableFrame).toContain('Filter: Model-invocable');
    expect(allFrame).toContain('Filter: All');
  });

  it('Given skills, namespaces, and sets in the TUI, when pressing d on a single skill, a filtered namespace group, and a skill set group, then explicit confirmations and deletions behave safely', async () => {
    // Arrange
    const fs = new InMemoryFileSystem({
      '/repo/skills-lock.json': JSON.stringify({
        skills: {
          'grill-me': { source: 'mattpocock/skills' },
          tdd: { source: 'mattpocock/skills' },
          react: { source: 'poteto' },
        },
      }),
      '/repo/.agents/skillbase.json': JSON.stringify({
        schemaVersion: 2,
        namespaces: {},
        activeProvenance: {},
        sets: { frontend: ['poteto/react'], core: ['mattpocock/skills/tdd'] },
      }),
      '/repo/.agents/skills/grill-me/SKILL.md':
        '---\nname: grill-me\ndisable-model-invocation: true\n---\n',
      '/repo/.agents/skills/tdd/SKILL.md': '---\nname: tdd\n---\n',
      '/repo/.agents/skills/react/SKILL.md': '---\nname: react\n---\n',
    });
    const service = new SkillBaseService({ fs, homeDir: '/home/dev', cwd: '/repo' });
    const instance = render(<App service={service} />);
    await flushUi();

    // Act
    // 1. Activate User-only filter ('f') -> row 0 is mattpocock/skills (1 filtered of 2 total)
    instance.stdin.write('f');
    await flushUi();
    instance.stdin.write('d');
    await flushUi();
    const filteredPromptFrame = instance.lastFrame() ?? '';
    // Choose 'f' -> delete ONLY the 1 filtered skill ('grill-me'), keep 'tdd'
    instance.stdin.write('f');
    await flushUi();
    const grillGone = !(await fs.exists('/repo/.agents/skills/grill-me'));
    const tddKept = await fs.exists('/repo/.agents/skills/tdd/SKILL.md');

    // Reset filter to All (3 presses: user-invocable -> model-invocable -> all)
    instance.stdin.write('f');
    await flushUi();
    instance.stdin.write('f');
    await flushUi();
    instance.stdin.write('f');
    await flushUi();

    // 2. Switch to Skill Set view ('2') -> row 0 is 'core' -> press 'd' -> choose 's' (set definition only, keep tdd)
    instance.stdin.write('2');
    await flushUi();
    instance.stdin.write('d');
    await flushUi();
    const setChoiceFrame = instance.lastFrame() ?? '';
    instance.stdin.write('s');
    await flushUi();
    const tddKeptAfterSetDefDelete = await fs.exists('/repo/.agents/skills/tdd/SKILL.md');

    // 3. Row 0 is now 'frontend' (contains 'react') -> press 'j' to select single skill 'react' -> press 'd' then 'y'
    instance.stdin.write('j');
    await flushUi();
    instance.stdin.write('d');
    await flushUi();
    const singlePromptFrame = instance.lastFrame() ?? '';
    instance.stdin.write('y');
    await flushUi();
    const reactGone = !(await fs.exists('/repo/.agents/skills/react'));

    instance.unmount();

    // Assert
    expect(filteredPromptFrame).toContain('[f] Delete 1 filtered');
    expect(filteredPromptFrame).toContain('[a] Delete all 2');
    expect(grillGone).toBe(true);
    expect(tddKept).toBe(true);
    expect(setChoiceFrame).toContain('[s] Set definition only');
    expect(setChoiceFrame).toContain('[k] Delete skills on disk');
    expect(tddKeptAfterSetDefDelete).toBe(true);
    expect(singlePromptFrame).toContain('Delete "react"');
    expect(reactGone).toBe(true);
  });

  it('Given skills with fresh, stale, and missing explanations plus a namespace guide, when toggling the detail pane with i and Enter, then explanations and stale badges render accurately', async () => {
    // Arrange
    const grillMd = '---\nname: grill-me\ndisable-model-invocation: true\n---\n';
    const grillHash = computeSkillContentHash(grillMd, null);
    const fs = new InMemoryFileSystem({
      '/repo/skills-lock.json': JSON.stringify({
        skills: {
          'grill-me': { source: 'mattpocock/skills' },
          'stale-skill': { source: 'mattpocock/skills' },
          'missing-skill': { source: 'mattpocock/skills' },
        },
      }),
      '/repo/.agents/skills/grill-me/SKILL.md': grillMd,
      '/repo/.agents/skills/stale-skill/SKILL.md': '---\nname: stale-skill\n---\nNew body\n',
      '/repo/.agents/skills/missing-skill/SKILL.md':
        '---\nname: missing-skill\ndescription: Missing skill frontmatter\n---\n',
      '/repo/.agents/skills/unexplained-ns/SKILL.md': '---\nname: unexplained-ns\n---\n',
      '/repo/.agents/skillbase-explanations.json': JSON.stringify({
        schemaVersion: 2,
        skills: {
          'mattpocock/skills/grill-me': {
            summary: 'Runs a structured design interview.',
            whenToUse: ['Before writing a spec when design choices are open.'],
            howItWorks: ['Asks one question per branch.'],
            docsRead: [{ path: 'GLOSSARY.md', purpose: 'Loads canonical terms.' }],
            docsWritten: [{ path: 'docs/specs/*.md', purpose: 'Writes agreed specs.' }],
            taskGroup: 'Planning',
            platformLimits: ['Manual slash command'],
            differences: [],
            examples: ['/grill-me design a CLI'],
            contentHash: grillHash,
            updatedAt: '2026-12-27T00:00:00Z',
          },
          'mattpocock/skills/stale-skill': {
            summary: 'Older summary text.',
            docsRead: [],
            docsWritten: [],
            taskGroup: 'Planning',
            platformLimits: [],
            differences: [],
            examples: [],
            contentHash: '0'.repeat(64),
            updatedAt: '2026-12-27T00:00:00Z',
          },
        },
        namespaces: {
          'mattpocock/skills': {
            authorDisplayName: 'Matt Pocock',
            aliases: ['mattpocock'],
            suggestedWorkflow: ['1. /grill-me', '2. /to-spec'],
            updatedAt: '2026-12-27T00:00:00Z',
          },
        },
      }),
    });
    const service = new SkillBaseService({ fs, homeDir: '/home/dev', cwd: '/repo' });
    const instance = render(<App service={service} />);
    await flushUi();
    const initialFrame = instance.lastFrame() ?? '';

    // Act — open details on row 0 (mattpocock/skills namespace group) with 'i'
    instance.stdin.write('i');
    await flushUi();
    const nsDetailFrame = instance.lastFrame() ?? '';

    // Move to grill-me (row 1)
    instance.stdin.write('j');
    await flushUi();
    const freshDetailFrame = instance.lastFrame() ?? '';

    // Move to missing-skill (row 2)
    instance.stdin.write('j');
    await flushUi();
    const missingDetailFrame = instance.lastFrame() ?? '';

    // Move to stale-skill (row 3)
    instance.stdin.write('j');
    await flushUi();
    const staleDetailFrame = instance.lastFrame() ?? '';

    // Switch to Scope view ('3') while details are open -> non-namespace group detail pane
    instance.stdin.write('3');
    await flushUi();
    const scopeDetailFrame = instance.lastFrame() ?? '';

    // Close details with Enter
    instance.stdin.write('\r');
    await flushUi();
    const closedFrame = instance.lastFrame() ?? '';

    instance.unmount();

    // Assert
    expect(initialFrame).toContain('workspace | auto + slash | stale');
    expect(nsDetailFrame).toContain('Matt Pocock');
    expect(nsDetailFrame).toContain('1. /grill-me');
    expect(freshDetailFrame).toContain('Runs a structured design interview.');
    expect(freshDetailFrame).toContain('When to use: Before writing a spec');
    expect(freshDetailFrame).toContain('Reads: GLOSSARY.md — Loads canonical terms.');
    expect(freshDetailFrame).toContain('Writes: docs/specs/*.md — Writes agreed specs.');
    expect(freshDetailFrame).toContain('/grill-me design a CLI');
    expect(missingDetailFrame).toContain('/skillbase-setup missing-skill');
    expect(missingDetailFrame).toContain('Missing skill frontmatter');
    expect(staleDetailFrame).toContain('Stale explanation');
    expect(scopeDetailFrame).toContain('Select an individual skill');
    expect(closedFrame).not.toContain('Select an individual skill');
  });

  it('Given cross-namespace conflicted skills and same-namespace duplicates in the TUI, when pressing Space on a disabled rival, enabling a conflicted namespace group, and pressing x on namespace or skill rows, then swap, interactive batch conflict selection, and bulk resolve update disk cleanly', async () => {
    // Arrange
    const fs = new InMemoryFileSystem({
      '/repo/skills-lock.json': JSON.stringify({
        skills: {
          tdd: { source: 'mattpocock/skills' },
          dup: { source: 'mattpocock/skills' },
        },
      }),
      '/repo/.agents/skills/tdd/SKILL.md': '---\nname: tdd\n---\nMatt TDD\n',
      '/repo/.agents/skills-disabled/backnotprop/pstack/tdd/SKILL.md':
        '---\nname: tdd\n---\nPstack TDD\n',
    });
    fs.setFileSync('/repo/.agents/skills/dup/SKILL.md', '---\nname: dup\n---\nOlder dup\n', 1_000);
    fs.setFileSync(
      '/repo/.agents/skills-disabled/mattpocock/skills/dup/SKILL.md',
      '---\nname: dup\n---\nNewer dup\n',
      5_000,
    );
    const service = new SkillBaseService({ fs, homeDir: '/home/dev', cwd: '/repo' });
    const instance = render(<App service={service} />);
    await flushUi();

    // Act — 1. Pressing x on cross-namespace-only group (row 0 = backnotprop/pstack) refuses cleanly
    instance.stdin.write('x');
    await flushUi();
    const noSameNsFrame = instance.lastFrame() ?? '';

    // Act — 2. Pressing Space on disabled rival (row 1 = backnotprop/pstack/tdd) auto-swaps
    instance.stdin.write('j');
    await flushUi();
    instance.stdin.write(' ');
    await flushUi();
    const afterSwapFrame = instance.lastFrame() ?? '';
    const activeAfterSwap = await fs.readFile('/repo/.agents/skills/tdd/SKILL.md');

    // Act — 3. Pressing x then n on mattpocock/skills group (row 2) bulk-resolves dup keeping newer
    instance.stdin.write('j');
    await flushUi();
    instance.stdin.write('x');
    await flushUi();
    const resolvePromptFrame = instance.lastFrame() ?? '';
    instance.stdin.write('n');
    await flushUi();
    const afterResolveFrame = instance.lastFrame() ?? '';
    const dupActiveAfterResolve = await fs.exists('/repo/.agents/skills/dup');
    const dupDisabledAfterResolve = await fs.exists(
      '/repo/.agents/skills-disabled/mattpocock/skills/dup/SKILL.md',
    );

    // Act — 4. Pressing Space on mattpocock/skills (0/2 active now) opens interactive batch conflict prompt for tdd -> choose [2] mattpocock/skills/tdd
    instance.stdin.write(' ');
    await flushUi();
    const batchConflictPromptFrame = instance.lastFrame() ?? '';
    instance.stdin.write('2');
    await flushUi();
    const activeAfterBatchChoose = await fs.readFile('/repo/.agents/skills/tdd/SKILL.md');

    // Act — 5. Cancel resolve via Esc then keep older on single conflicted skill
    instance.stdin.write('k'); // back to backnotprop/pstack/tdd
    await flushUi();
    instance.stdin.write('x');
    await flushUi();
    instance.stdin.write('\x1b');
    await flushUi();
    const cancelledResolveFrame = instance.lastFrame() ?? '';

    instance.stdin.write('x');
    await flushUi();
    instance.stdin.write('o');
    await flushUi();
    const singleResolvedFrame = instance.lastFrame() ?? '';

    instance.unmount();

    // Assert
    expect(noSameNsFrame).toContain(
      'No same-namespace duplicate conflicts in "backnotprop/pstack"',
    );
    expect(afterSwapFrame).toContain(
      'Enabled backnotprop/pstack/tdd (disabled mattpocock/skills/tdd).',
    );
    expect(activeAfterSwap).toContain('Pstack TDD');
    expect(resolvePromptFrame).toContain('[n] Keep newer');
    expect(afterResolveFrame).toContain('Resolved 1 conflict(s) in "mattpocock/skills"');
    expect(dupActiveAfterResolve).toBe(false);
    expect(dupDisabledAfterResolve).toBe(true);
    expect(batchConflictPromptFrame).toContain('Conflict (1/1) on "tdd"');
    expect(activeAfterBatchChoose).toContain('Matt TDD');
    expect(cancelledResolveFrame).toContain('Resolve cancelled.');
    expect(singleResolvedFrame).toContain('Resolved "tdd"');
  });

  it('Given a workspace skill in the TUI, when pressing m and selecting global scope, then the skill moves to global and the TUI refreshes', async () => {
    // Arrange
    const fs = new InMemoryFileSystem({
      '/repo/.agents/skills/grill-me/SKILL.md':
        '---\nname: grill-me\ndisable-model-invocation: true\n---\n# Grill\n',
      '/repo/skills-lock.json': JSON.stringify({
        version: 2,
        skills: { 'grill-me': { source: 'mattpocock/skills' } },
      }),
    });
    const service = new SkillBaseService({ fs, homeDir: '/home/dev', cwd: '/repo' });

    // Act
    const instance = render(<App service={service} />);
    await flushUi();
    // Move selection down from namespace group header to grill-me skill row
    instance.stdin.write('j');
    await flushUi();
    instance.stdin.write('m');
    await flushUi();
    const pickerFrame = instance.lastFrame() ?? '';
    // Cancel once with Esc, then reopen and confirm
    instance.stdin.write('\x1b');
    await flushUi();
    const cancelledFrame = instance.lastFrame() ?? '';
    instance.stdin.write('m');
    await flushUi();
    instance.stdin.write('1');
    await flushUi();
    const movedFrame = instance.lastFrame() ?? '';
    instance.unmount();

    // Assert
    expect(pickerFrame).toContain('Move "grill-me" to:');
    expect(pickerFrame).toContain('[1] global');
    expect(cancelledFrame).toContain('Move cancelled.');
    expect(movedFrame).toContain('Moved 1 skill(s) to global.');
    expect(await fs.exists('/home/dev/.agents/skills/grill-me/SKILL.md')).toBe(true);
    expect(await fs.exists('/repo/.agents/skills/grill-me/SKILL.md')).toBe(false);
  });

  it('Given a namespace group and a skill set in the TUI, when pressing m on the namespace group and set group, then batch move relocates members to the chosen scope', async () => {
    // Arrange
    const fs = new InMemoryFileSystem({
      '/repo/.agents/skills/grill-me/SKILL.md': '---\nname: grill-me\n---\n',
      '/repo/skills-lock.json': JSON.stringify({
        version: 2,
        skills: { 'grill-me': { source: 'mattpocock/skills' } },
      }),
      '/repo/.agents/skillbase.json': JSON.stringify({
        schemaVersion: 2,
        namespaces: {},
        activeProvenance: {},
        sets: { core: ['mattpocock/skills/grill-me'] },
      }),
    });
    const service = new SkillBaseService({ fs, homeDir: '/home/dev', cwd: '/repo' });

    // Act — move namespace group (index 0) to global ([2] global)
    const instance = render(<App service={service} />);
    await flushUi();
    instance.stdin.write('m');
    await flushUi();
    instance.stdin.write('2');
    await flushUi();
    const afterNsMove = instance.lastFrame() ?? '';

    // Switch to set view (2) and move set `core` back to workspace ([1] workspace)
    await service.createSet('core', { scopeFilter: 'global' });
    await service.addToSet('core', ['mattpocock/skills/grill-me'], { scopeFilter: 'global' });
    instance.stdin.write('r');
    await flushUi();
    instance.stdin.write('2');
    await flushUi();
    instance.stdin.write('m');
    await flushUi();
    instance.stdin.write('1');
    await flushUi();
    const afterSetMove = instance.lastFrame() ?? '';
    instance.unmount();

    // Assert
    expect(afterNsMove).toContain('Moved 1 skill(s) to global.');
    expect(afterSetMove).toContain('Moved 1 skill(s) to workspace.');
    expect(await fs.exists('/repo/.agents/skills/grill-me/SKILL.md')).toBe(true);
  });

  it('Given skills, conflicts, and a skill set in the TUI, when cancelling delete and move prompts, resolving clean rows, and deleting a set definition only, then guard messages appear and skill files stay intact', async () => {
    // Arrange
    const fs = new InMemoryFileSystem({
      '/repo/skills-lock.json': JSON.stringify({
        skills: {
          clean: { source: 'acme/kit' },
          dup: { source: 'other/kit' },
        },
      }),
      '/repo/.agents/skillbase.json': JSON.stringify({
        schemaVersion: 2,
        namespaces: {},
        activeProvenance: {},
        sets: { starter: ['acme/kit/clean'] },
      }),
      '/repo/.agents/skills/clean/SKILL.md': '---\nname: clean\n---\n',
      '/repo/.agents/skills/dup/SKILL.md': '---\nname: dup\n---\nActive\n',
      '/repo/.agents/skills-disabled/other/kit/dup/SKILL.md': '---\nname: dup\n---\nDisabled\n',
    });
    const service = new SkillBaseService({ fs, homeDir: '/home/dev', cwd: '/repo' });
    const instance = render(<App service={service} />);
    await flushUi();

    // Act 1: Press x on clean namespace row 0 -> reports no duplicate conflicts
    instance.stdin.write('x');
    await flushUi();
    const resolveCleanNsFrame = instance.lastFrame() ?? '';

    // Act 2: Move to clean skill row 1 -> press x (not conflicted), d then Esc (cancel delete), m then Esc (cancel move)
    instance.stdin.write('j');
    await flushUi();
    instance.stdin.write('x');
    await flushUi();
    const resolveCleanSkillFrame = instance.lastFrame() ?? '';

    instance.stdin.write('d');
    await flushUi();
    instance.stdin.write('\u001b');
    await flushUi();
    const cancelDeleteFrame = instance.lastFrame() ?? '';

    instance.stdin.write('m');
    await flushUi();
    instance.stdin.write('\u001b');
    await flushUi();
    const cancelMoveFrame = instance.lastFrame() ?? '';

    // Act 3: Move down to conflicted skill row (other/kit group -> dup active) -> press m -> refuses move on conflict
    instance.stdin.write('j');
    await flushUi();
    instance.stdin.write('j');
    await flushUi();
    instance.stdin.write('m');
    await flushUi();
    const moveConflictedFrame = instance.lastFrame() ?? '';

    // Act 4: Switch to Sets view (2) -> move to `starter` set -> press d then 's' (delete set definition only)
    instance.stdin.write('2');
    await flushUi();
    // Row 0 is `(no set)` or `starter` (sorted alphabetically: `(no set)` < `starter`? Check `(no set)` first)
    const setsFrame = instance.lastFrame() ?? '';
    if (setsFrame.includes('› ▸ (no set)') || setsFrame.includes('› ▾ (no set)')) {
      instance.stdin.write('j');
      await flushUi();
    }
    instance.stdin.write('d');
    await flushUi();
    instance.stdin.write('s');
    await flushUi();
    const afterSetOnlyDelete = instance.lastFrame() ?? '';

    instance.unmount();

    // Assert
    expect(resolveCleanNsFrame).toContain('No same-namespace duplicate conflicts');
    expect(resolveCleanSkillFrame).toContain('Select a conflicted skill');
    expect(cancelDeleteFrame).toContain('Delete cancelled.');
    expect(cancelMoveFrame).toContain('Move cancelled.');
    expect(moveConflictedFrame).toContain('Resolve conflict on "dup" before moving.');
    expect(afterSetOnlyDelete).toContain('Deleted skill set "starter" (files kept).');
    expect(await fs.exists('/repo/.agents/skills/clean/SKILL.md')).toBe(true);
  });
});
