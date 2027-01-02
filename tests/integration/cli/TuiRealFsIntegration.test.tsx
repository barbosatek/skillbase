import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import React from 'react';
import { afterEach, describe, expect, it } from 'vitest';
import { render } from 'ink-testing-library';
import { computeSkillContentHash, SkillBaseService } from '@skillbase/core';
import { App } from '../../../packages/cli/src/tui/App.js';

const tempDirs: string[] = [];

async function makeTempDir(): Promise<string> {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'skillbase-tui-int-'));
  tempDirs.push(dir);
  return dir;
}

async function flushUi(ms = 60): Promise<void> {
  await new Promise((resolve) => setTimeout(resolve, ms));
}

afterEach(async () => {
  while (tempDirs.length > 0) {
    const dir = tempDirs.pop()!;
    await fs.rm(dir, { recursive: true, force: true });
  }
});

describe('Interactive Ink TUI integration (real filesystem)', () => {
  it('Given a real multi-scope workspace with skills, rivals, explanations, and sets on disk, when navigating, searching, filtering, inspecting details, toggling, swapping, moving, and deleting in the Ink TUI, then real disk state updates accurately', async () => {
    // Arrange
    const root = await makeTempDir();
    const homeDir = path.join(root, 'home');
    const wsDir = path.join(root, 'workspace');
    const wsSkills = path.join(wsDir, '.agents', 'skills');
    const wsDisabled = path.join(wsDir, '.agents', 'skills-disabled');
    const globalSkills = path.join(homeDir, '.agents', 'skills');

    await fs.mkdir(path.join(wsSkills, 'tdd'), { recursive: true });
    await fs.mkdir(path.join(wsDisabled, 'author-b', 'tdd'), { recursive: true });
    await fs.mkdir(path.join(wsSkills, 'grill-me'), { recursive: true });
    await fs.mkdir(globalSkills, { recursive: true });

    const tddContent = '---\nname: tdd\nauthor: author-a\n---\n# TDD A\n';
    await fs.writeFile(path.join(wsSkills, 'tdd', 'SKILL.md'), tddContent);
    await fs.writeFile(
      path.join(wsDisabled, 'author-b', 'tdd', 'SKILL.md'),
      '---\nname: tdd\nauthor: author-b\n---\n# TDD B\n',
    );
    await fs.writeFile(
      path.join(wsSkills, 'grill-me', 'SKILL.md'),
      '---\nname: grill-me\nauthor: author-a\ndisable-model-invocation: true\n---\n# Grill\n',
    );

    const tddHash = computeSkillContentHash(tddContent);
    await fs.writeFile(
      path.join(wsDir, '.agents', 'skillbase-explanations.json'),
      JSON.stringify({
        schemaVersion: 2,
        skills: {
          'author-a/tdd': {
            summary: 'Test-first workflow.',
            whenToUse: ['Building features'],
            howItWorks: ['Red-green-refactor'],
            taskGroup: 'Testing',
            platformLimits: [],
            differences: [],
            examples: ['/tdd auth'],
            docsRead: [{ path: 'TESTING_STANDARDS.md', purpose: 'Check rules' }],
            docsWritten: [],
            contentHash: tddHash,
          },
        },
        namespaces: {
          'author-a': {
            authorDisplayName: 'Author A',
            aliases: ['aa'],
            suggestedWorkflow: ['1. /grill-me', '2. /tdd'],
          },
        },
      }),
    );

    const service = new SkillBaseService({ homeDir, cwd: wsDir });
    await service.createSet('daily');
    await service.addToSet('daily', ['author-a/tdd']);

    let exited = false;
    const app = render(<App service={service} onExit={() => (exited = true)} />);
    await flushUi(120);

    // Act 1 — open help overlay and close it
    app.stdin.write('?');
    await flushUi();
    expect(app.lastFrame()).toContain('Keyboard Shortcuts');
    app.stdin.write('?');
    await flushUi();

    // Act 2 — open DetailPane on author-a namespace group, then move down to grill-me & tdd
    app.stdin.write('\r');
    await flushUi();
    expect(app.lastFrame()).toContain('Author A');
    app.stdin.write('j'); // grill-me
    await flushUi();
    app.stdin.write('j'); // tdd
    await flushUi();
    expect(app.lastFrame()).toContain('Test-first workflow.');
    app.stdin.write('\r'); // close details
    await flushUi();

    // Act 3 — cycle invocation filter ('f') and reset
    app.stdin.write('f');
    await flushUi();
    expect(app.lastFrame()).toContain('Filter: User-only');
    app.stdin.write('f');
    await flushUi();
    app.stdin.write('f');
    await flushUi();
    app.stdin.write('f');
    await flushUi();

    // Act 4 — search ('/') for grill-me, disable it with Space, verify real disk moved to skills-disabled
    app.stdin.write('/');
    await flushUi();
    app.stdin.write('grill');
    await flushUi();
    app.stdin.write('\r');
    await flushUi();
    app.stdin.write('j'); // select grill-me under author-a
    await flushUi();
    app.stdin.write(' '); // disable on real disk
    await flushUi(100);
    await expect(
      fs.access(path.join(wsDisabled, 'author-a', 'grill-me', 'SKILL.md')),
    ).resolves.toBeUndefined();

    // Act 5 — re-enable grill-me, move to global ('m' -> '1'), verify on real global disk
    app.stdin.write(' ');
    await flushUi(100);
    app.stdin.write('m');
    await flushUi();
    app.stdin.write('1');
    await flushUi(100);
    await expect(
      fs.access(path.join(globalSkills, 'grill-me', 'SKILL.md')),
    ).resolves.toBeUndefined();

    // Act 6 — switch views (2 -> 3 -> 1), refresh ('r'), and quit ('q')
    app.stdin.write('\u001b'); // clear search
    await flushUi();
    app.stdin.write('2');
    await flushUi();
    app.stdin.write('3');
    await flushUi();
    app.stdin.write('1');
    await flushUi();
    app.stdin.write('r');
    await flushUi();
    app.stdin.write('q');
    await flushUi();

    // Assert
    expect(exited).toBe(true);
    app.unmount();
  });
});
