import React from 'react';
import { render } from 'ink-testing-library';
import { describe, expect, it } from 'vitest';
import { SkillBaseService } from '@skillbase/core';
import { App } from '../../../packages/cli/src/tui/App.js';
import { Header } from '../../../packages/cli/src/tui/Header.js';
import { InMemoryFileSystem } from '../../helpers/InMemoryFileSystem.js';

async function flush(ms = 40): Promise<void> {
  await new Promise((resolve) => setTimeout(resolve, ms));
}

describe('TUI cross-namespace conflict resolution and Header pluralization (BUG-05)', () => {
  it('Header_SingleAndMultipleConflicts_UsesCorrectPluralization', () => {
    // Arrange & Act
    const single = render(
      <Header
        enabledCount={2}
        disabledCount={1}
        conflictCount={1}
        groupMode="namespace"
        invocationFilter="all"
      />,
    );
    const multiple = render(
      <Header
        enabledCount={2}
        disabledCount={1}
        conflictCount={2}
        groupMode="namespace"
        invocationFilter="all"
      />,
    );

    // Assert
    expect(single.lastFrame()).toContain('▲ 1 conflict');
    expect(single.lastFrame()).not.toContain('▲ 1 conflicts');
    expect(multiple.lastFrame()).toContain('▲ 2 conflicts');
    single.unmount();
    multiple.unmount();
  });

  it('Given a cross-namespace conflict in the TUI, when pressing x and choosing a namespace by number, then the chosen namespace copy is kept and the competing copy is removed', async () => {
    // Arrange
    const fs = new InMemoryFileSystem();
    await fs.writeFile(
      '/repo/.agents/skills/tdd/SKILL.md',
      '---\nname: tdd\nauthor: alpha\n---\n# Alpha TDD\n',
    );
    await fs.writeFile(
      '/repo/.agents/skills-disabled/beta/tdd/SKILL.md',
      '---\nname: tdd\nauthor: beta\n---\n# Beta TDD\n',
    );
    const service = new SkillBaseService({ fs, homeDir: '/home/user', cwd: '/repo' });
    const inst = render(<App service={service} />);
    await flush(60);

    // Act — move down from alpha group header to tdd, press x, then press 2 to keep beta/tdd
    inst.stdin.write('j');
    await flush(40);
    inst.stdin.write('x');
    await flush(40);
    const promptFrame = inst.lastFrame() ?? '';

    inst.stdin.write('2');
    await flush(80);
    const resolvedFrame = inst.lastFrame() ?? '';

    // Assert
    expect(promptFrame).toContain('[1] Keep alpha/tdd');
    expect(promptFrame).toContain('[2] Keep beta/tdd');
    expect(resolvedFrame).toContain('Resolved "tdd" (kept beta/tdd).');
    expect(await fs.exists('/repo/.agents/skills/tdd/SKILL.md')).toBe(false);
    expect(await fs.exists('/repo/.agents/skills-disabled/beta/tdd/SKILL.md')).toBe(true);
    inst.unmount();
  });
});
