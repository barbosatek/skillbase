import { describe, expect, it } from 'vitest';
import { SkillBaseService } from '@skillbase/core';
import { InMemoryFileSystem } from '../../helpers/InMemoryFileSystem.js';
import {
  activateSkillBaseExtension,
  SkillDecorationProvider,
  type FileSystemWatcherHandle,
  type SkillBaseTreeNode,
  type StatusBarHandle,
  type TreeDataProviderLike,
  type VsCodeHost,
} from '@skillbase/vscode';

describe('VS Code extension cancel, invalid input, and decoration edge guards', () => {
  it('SkillBaseExtension_CancelledPromptsAndInvalidArgs_ExitsCleanlyWithoutMutatingState', async () => {
    // Arrange
    const fs = new InMemoryFileSystem({
      '/repo/.agents/skills/plan/SKILL.md': '---\nname: plan\nauthor: acme\n---\n# Plan\n',
      '/repo/.agents/skills-disabled/acme/plan/SKILL.md':
        '---\nname: plan\nauthor: acme\n---\n# Dup\n',
      '/home/.agents/skills/global-one/SKILL.md': '---\nname: global-one\nauthor: gns\n---\n# G\n',
    });
    const service = new SkillBaseService({ fs, homeDir: '/home', cwd: '/repo' });
    const commands = new Map<string, (...args: unknown[]) => unknown>();
    let skillsProvider: TreeDataProviderLike<SkillBaseTreeNode> | undefined;
    const errors: string[] = [];

    const host: VsCodeHost = {
      getWorkspaceRoots: () => ['/repo'],
      registerTreeDataProvider: (viewId, provider) => {
        if (viewId === 'skillbase.skillsView') {
          skillsProvider = provider as unknown as TreeDataProviderLike<SkillBaseTreeNode>;
        }
        return {
          setDescription: () => {},
          setBadge: () => {},
          onDidChangeCheckboxState: () => ({ dispose: () => {} }),
          reveal: async () => {},
          dispose: () => {},
        };
      },
      registerFileDecorationProvider: () => ({ dispose: () => {} }),
      getWorkspaceState: () => undefined,
      updateWorkspaceState: async () => {},
      getConfiguration: <T>(_k: string, d: T) => d,
      registerCommand: (id, handler) => {
        commands.set(id, handler);
        return { dispose: () => {} };
      },
      createStatusBarItem: (): StatusBarHandle => ({
        setText: () => {},
        setTooltip: () => {},
        setWarning: () => {},
        show: () => {},
        dispose: () => {},
      }),
      createFileSystemWatcher: (): FileSystemWatcherHandle => ({
        onDidCreate: () => ({ dispose: () => {} }),
        onDidChange: () => ({ dispose: () => {} }),
        onDidDelete: () => ({ dispose: () => {} }),
        dispose: () => {},
      }),
      onDidChangeWorkspaceFolders: () => ({ dispose: () => {} }),
      openFile: async () => {},
      openMarkdownPreview: async () => {},
      openVirtualMarkdownPreview: async () => {},
      openWebviewPanel: () => ({
        update: () => {},
        reveal: () => {},
        postMessage: async () => true,
        onDidDispose: () => ({ dispose: () => {} }),
        dispose: () => {},
      }),
      readTextFile: async (p) => fs.readFile(p),
      writeClipboard: async () => {},
      // All user prompts cancelled (return undefined)
      showQuickPick: async () => undefined,
      showMultiQuickPick: async () => undefined,
      showInputBox: async () => undefined,
      showWarningModal: async () => undefined,
      showInformationMessage: () => {},
      showWarningMessage: () => {},
      showErrorMessage: (m) => {
        errors.push(m);
      },
      trashEntry: async () => {},
    };

    const handle = activateSkillBaseExtension(host, service);
    await handle.refresh();
    const groups = await skillsProvider!.getChildren();
    const acmeGroup = groups.find((g) => g.kind === 'group' && g.groupKey === 'acme')!;
    const acmeChildren = await skillsProvider!.getChildren(acmeGroup);
    const planNode = acmeChildren.find((c) => c.kind === 'skill' && c.skill.name === 'plan')!;

    // Act — invoke every interactive command with cancelled prompts or undefined args
    await commands.get('skillbase.filterInvocation')!();
    await commands.get('skillbase.pickGroupMode')!();
    await commands.get('skillbase.createSet')!();
    await commands.get('skillbase.showAttentionItems')!();
    await commands.get('skillbase.openSkillFile')!(undefined);
    await commands.get('skillbase.openRawSkillFile')!(undefined);
    await commands.get('skillbase.viewNamespaceGuide')!(undefined);
    await commands.get('skillbase.toggleSkill')!(undefined);
    await commands.get('skillbase.enableGroup')!(undefined);
    await commands.get('skillbase.disableGroup')!(undefined);
    await commands.get('skillbase.assignNamespace')!(planNode);
    await commands.get('skillbase.manageSets')!(planNode);
    await commands.get('skillbase.resolveConflict')!(planNode);
    await commands.get('skillbase.resolveNamespaceConflicts')!(acmeGroup);
    await commands.get('skillbase.deleteSkill')!(planNode);
    await commands.get('skillbase.moveSkill')!(planNode);
    await commands.get('skillbase.moveGroup')!(acmeGroup);
    await commands.get('skillbase.deleteSet')!(undefined);
    await commands.get('skillbase.deleteGroup')!(acmeGroup);
    handle.dispose();

    // Assert — neither file was deleted or moved when prompts were cancelled
    expect(await fs.exists('/repo/.agents/skills/plan/SKILL.md')).toBe(true);
    expect(await fs.exists('/repo/.agents/skills-disabled/acme/plan/SKILL.md')).toBe(true);
    expect(errors).toEqual([]);
  });

  it('SkillDecorationProvider_UnknownOrCleanUri_ReturnsUndefinedAndNotifiesListeners', () => {
    // Arrange
    const provider = new SkillDecorationProvider();
    let changeCount = 0;
    const sub = provider.onDidChangeFileDecorations(() => {
      changeCount += 1;
    });

    // Act
    provider.update([]);
    const unknownDeco = provider.provideFileDecoration('skillbase-skill:/missing/uri');
    sub.dispose();
    provider.update([]);

    // Assert
    expect(unknownDeco).toBeUndefined();
    expect(changeCount).toBe(1);
  });
});
