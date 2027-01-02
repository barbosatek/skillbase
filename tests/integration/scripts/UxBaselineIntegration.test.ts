import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import vm from 'node:vm';
import { afterEach, describe, expect, it } from 'vitest';
import {
  buildRawMarkdownKey,
  buildWorkspaceData,
  type RawMarkdownKeyInput,
} from '../../../scripts/generate-ux-baseline.mjs';

const tempDirs: string[] = [];

async function makeTempDir(prefix: string): Promise<string> {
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

describe('UX baseline generator integration (GAP-06)', () => {
  it('Given a workspace with cross-namespace and same-namespace conflicts, when buildWorkspaceData generates workspace-data.js, then every conflicted copy preserves its own distinct raw SKILL.md', async () => {
    // Arrange
    const sandbox = await makeTempDir('skillbase-ux-baseline-');
    const homeDir = path.join(sandbox, 'home');
    const workspaceDir = path.join(sandbox, 'workspace');
    const outDir = path.join(sandbox, 'out');
    await fs.mkdir(path.join(homeDir, '.agents', 'skills'), { recursive: true });
    await fs.mkdir(path.join(workspaceDir, '.agents', 'skills', 'tdd'), { recursive: true });
    await fs.mkdir(path.join(workspaceDir, '.agents', 'skills-disabled', 'beta', 'tdd'), {
      recursive: true,
    });
    await fs.mkdir(path.join(workspaceDir, '.agents', 'skills', 'lint-fix'), { recursive: true });
    await fs.mkdir(path.join(workspaceDir, '.agents', 'skills-disabled', 'alpha', 'lint-fix'), {
      recursive: true,
    });
    await fs.mkdir(outDir, { recursive: true });

    await fs.writeFile(
      path.join(workspaceDir, '.agents', 'skills', 'tdd', 'SKILL.md'),
      '---\nname: tdd\nauthor: alpha\n---\n# Alpha TDD\n',
    );
    await fs.writeFile(
      path.join(workspaceDir, '.agents', 'skills-disabled', 'beta', 'tdd', 'SKILL.md'),
      '---\nname: tdd\nauthor: beta\n---\n# Beta TDD\n',
    );
    await fs.writeFile(
      path.join(workspaceDir, '.agents', 'skills', 'lint-fix', 'SKILL.md'),
      '---\nname: lint-fix\nauthor: alpha\n---\n# Active Lint Fix\n',
    );
    await fs.writeFile(
      path.join(workspaceDir, '.agents', 'skills-disabled', 'alpha', 'lint-fix', 'SKILL.md'),
      '---\nname: lint-fix\nauthor: alpha\n---\n# Disabled Lint Fix\n',
    );

    // Act
    const result = await buildWorkspaceData({
      workspaceDir,
      homeDir,
      outDir,
    });
    const scriptText = await fs.readFile(result.outFile, 'utf8');
    const ctx: {
      SKILLBASE_WORKSPACE_DATA?: {
        skills: Array<RawMarkdownKeyInput>;
        rawMarkdownByKey: Record<string, string>;
      };
    } = {};
    vm.runInNewContext(scriptText, ctx);
    const payload = ctx.SKILLBASE_WORKSPACE_DATA!;

    // Assert
    const alphaTdd = payload.skills.find((s) => s.qualifiedId === 'alpha/tdd');
    const betaTdd = payload.skills.find((s) => s.qualifiedId === 'beta/tdd');
    const activeLint = payload.skills.find(
      (s) => s.qualifiedId === 'alpha/lint-fix' && s.physicalState === 'active',
    );
    const disabledLint = payload.skills.find(
      (s) => s.qualifiedId === 'alpha/lint-fix' && s.physicalState === 'disabled',
    );

    expect(alphaTdd).toBeDefined();
    expect(betaTdd).toBeDefined();
    expect(activeLint).toBeDefined();
    expect(disabledLint).toBeDefined();

    expect(payload.rawMarkdownByKey[buildRawMarkdownKey(alphaTdd!)]).toContain('# Alpha TDD');
    expect(payload.rawMarkdownByKey[buildRawMarkdownKey(betaTdd!)]).toContain('# Beta TDD');
    expect(payload.rawMarkdownByKey[buildRawMarkdownKey(activeLint!)]).toContain(
      '# Active Lint Fix',
    );
    expect(payload.rawMarkdownByKey[buildRawMarkdownKey(disabledLint!)]).toContain(
      '# Disabled Lint Fix',
    );
  });
});
