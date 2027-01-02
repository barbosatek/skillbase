import fs from 'node:fs/promises';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

const EXTENSION_BUNDLE = path.resolve('packages/vscode/dist/extension.js');

describe('Compiled VS Code extension bundle E2E', () => {
  it('Given the compiled extension bundle, when inspecting its requires, then @skillbase/core is inlined and only vscode and Node built-ins remain external', async () => {
    // Arrange
    const bundle = await fs.readFile(EXTENSION_BUNDLE, 'utf8');

    // Act
    const hasUnresolvedCore = /require\(["']@skillbase\/core["']\)/.test(bundle);
    const hasVsCodeRequire = /require\(["']vscode["']\)/.test(bundle);
    const exportsActivate = /activate/.test(bundle) && /deactivate/.test(bundle);

    // Assert
    expect(hasUnresolvedCore).toBe(false);
    expect(hasVsCodeRequire).toBe(true);
    expect(exportsActivate).toBe(true);
    expect(bundle).toContain('skillbase-setup');
    expect(bundle).not.toContain('skillbase-explain');
    expect(bundle).not.toContain('removedLegacySkills');
    expect(bundle).not.toMatch(/["'/]skillbase-graph["']/);
    expect(bundle).not.toContain('Focus Reflow');
    expect(bundle).not.toContain('data-ns-seg');
    expect(bundle).toContain('renderSingleSkillConstellation');
    expect(bundle).toContain('animateMotion');

    const pkg = JSON.parse(
      await fs.readFile(path.resolve('packages/vscode/package.json'), 'utf8'),
    ) as {
      contributes?: {
        configuration?: {
          properties?: Record<string, { default?: unknown }>;
        };
        viewsContainers?: {
          activitybar?: Array<{ id: string; icon: string }>;
        };
        views?: {
          skillbase?: Array<{ id: string }>;
        };
        viewsWelcome?: Array<{ view: string }>;
      };
    };
    const activityBarIcon = pkg.contributes?.viewsContainers?.activitybar?.[0]?.icon;
    expect(activityBarIcon).toBe('media/activitybar-icon.svg');
    const iconSvg = await fs.readFile(path.resolve('packages/vscode', activityBarIcon!), 'utf8');
    expect(iconSvg).toContain('viewBox="0 0 24 24"');
    expect(iconSvg).toContain('<circle');
    expect(iconSvg).toContain('<path');
    expect(
      pkg.contributes?.configuration?.properties?.['skillbase.autoInstallCompanionSkill']?.default,
    ).toBe(true);
    expect(pkg.contributes?.views?.skillbase?.map((v) => v.id)).toEqual([
      'skillbase.skillsView',
      'skillbase.setsView',
    ]);
    expect(pkg.contributes?.viewsWelcome?.map((w) => w.view)).toEqual([
      'skillbase.skillsView',
      'skillbase.setsView',
    ]);
  });
});
