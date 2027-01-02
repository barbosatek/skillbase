import React from 'react';
import { render } from 'ink-testing-library';
import { describe, expect, it } from 'vitest';
import { SkillBaseService } from '@skillbase/core';
import { App } from '../../../packages/cli/src/tui/App.js';
import { InMemoryFileSystem } from '../../helpers/InMemoryFileSystem.js';

async function flush(ms = 40): Promise<void> {
  await new Promise((resolve) => setTimeout(resolve, ms));
}

describe('TUI compact footer and help overlay (UX-08)', () => {
  it('Given the TUI is running, when pressing ? and then Esc, then the compact 1-line footer shows ? help and the help overlay toggles cleanly', async () => {
    // Arrange
    const fs = new InMemoryFileSystem();
    await fs.writeFile(
      '/repo/.agents/skills/plan-work/SKILL.md',
      '---\nname: plan-work\nauthor: alpha\n---\n',
    );
    const service = new SkillBaseService({ fs, homeDir: '/home/user', cwd: '/repo' });
    const inst = render(<App service={service} />);
    await flush(60);

    // Act
    const initialFrame = inst.lastFrame() ?? '';
    inst.stdin.write('?');
    await flush(40);
    const helpFrame = inst.lastFrame() ?? '';
    inst.stdin.write('\u001b');
    await flush(40);
    const closedFrame = inst.lastFrame() ?? '';

    // Assert
    expect(initialFrame).toContain('? help • q quit');
    expect(initialFrame).not.toContain('m move • x resolve • d delete');
    expect(helpFrame).toContain('Keyboard Shortcuts (? or Esc to close)');
    expect(helpFrame).toContain('m move scope • x resolve conflict • d delete');
    expect(closedFrame).not.toContain('Keyboard Shortcuts (? or Esc to close)');
    inst.unmount();
  });
});
