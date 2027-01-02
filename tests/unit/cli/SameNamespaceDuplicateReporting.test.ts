import { describe, expect, it } from 'vitest';
import { SkillBaseService } from '@skillbase/core';
import { runCli } from '@skillbase/cli';
import { InMemoryFileSystem } from '../../helpers/InMemoryFileSystem.js';

describe('Same-namespace duplicate reporting in explain and graph (GAP-07)', () => {
  it('runCli_ExplainStatusWithSameNamespaceDuplicate_DisambiguatesActiveAndDisabledCopies', async () => {
    // Arrange
    const fs = new InMemoryFileSystem();
    await fs.writeFile(
      '/repo/.agents/skills/lint-fix/SKILL.md',
      '---\nname: lint-fix\nauthor: alpha\n---\nActive copy\n',
    );
    await fs.writeFile(
      '/repo/.agents/skills-disabled/alpha/lint-fix/SKILL.md',
      '---\nname: lint-fix\nauthor: alpha\n---\nDisabled copy\n',
    );
    const service = new SkillBaseService({ fs, homeDir: '/home/user', cwd: '/repo' });
    let stdout = '';
    let stderr = '';

    // Act
    const code = await runCli(['explain', '--status'], {
      service,
      io: {
        stdout: (t) => {
          stdout += t;
        },
        stderr: (t) => {
          stderr += t;
        },
      },
    });

    // Assert
    expect(code).toBe(0);
    expect(stderr).toBe('');
    const lines = stdout.trim().split('\n');
    expect(lines).toHaveLength(2);
    expect(lines[0]).not.toBe(lines[1]);
    expect(stdout).toContain('(workspace | active)');
    expect(stdout).toContain('(workspace | disabled)');
  });

  it('runCli_GraphAndExplainNamespaceWithSameNamespaceDuplicate_DeduplicatesSkillCountToMatchGraphStatus', async () => {
    // Arrange
    const fs = new InMemoryFileSystem();
    await fs.writeFile(
      '/repo/.agents/skills/plan-work/SKILL.md',
      '---\nname: plan-work\nauthor: alpha\n---\n',
    );
    await fs.writeFile(
      '/repo/.agents/skills/lint-fix/SKILL.md',
      '---\nname: lint-fix\nauthor: alpha\n---\nActive copy\n',
    );
    await fs.writeFile(
      '/repo/.agents/skills-disabled/alpha/lint-fix/SKILL.md',
      '---\nname: lint-fix\nauthor: alpha\n---\nDisabled copy\n',
    );
    const service = new SkillBaseService({ fs, homeDir: '/home/user', cwd: '/repo' });
    const run = async (argv: readonly string[]) => {
      let stdout = '';
      const code = await runCli(argv, {
        service,
        io: {
          stdout: (t) => {
            stdout += t;
          },
          stderr: () => {},
        },
      });
      return { code, stdout };
    };

    // Act
    const graphStatus = await run(['graph', '--status']);
    const graphMd = await run(['graph', 'alpha']);
    const explainMd = await run(['explain', 'alpha']);

    // Assert
    expect(graphStatus.code).toBe(0);
    expect(graphStatus.stdout).toContain('alpha (workspace) — 2 skills');
    expect(graphMd.code).toBe(0);
    expect(graphMd.stdout).toContain('**Skills:** 2');
    expect(explainMd.code).toBe(0);
    expect(explainMd.stdout).toContain('**Skills:** 2');
  });

  it('runCli_SetAddSingleSkill_UsesSingularSkillLabel', async () => {
    // Arrange
    const fs = new InMemoryFileSystem();
    await fs.writeFile(
      '/repo/.agents/skills/plan-work/SKILL.md',
      '---\nname: plan-work\nauthor: alpha\n---\n',
    );
    const service = new SkillBaseService({ fs, homeDir: '/home/user', cwd: '/repo' });
    const run = async (argv: readonly string[]) => {
      let stdout = '';
      const code = await runCli(argv, {
        service,
        io: {
          stdout: (t) => {
            stdout += t;
          },
          stderr: () => {},
        },
      });
      return { code, stdout };
    };

    // Act
    await run(['set', 'create', 'my-set']);
    const addRes = await run(['set', 'add', 'my-set', 'plan-work']);

    // Assert
    expect(addRes.code).toBe(0);
    expect(addRes.stdout).toContain('(1 skill)');
  });
});
