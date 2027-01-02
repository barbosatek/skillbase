import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { SkillBaseService } from '@skillbase/core';
import {
  activateSkillBaseExtension,
  SkillDecorationProvider,
  type FileSystemWatcherHandle,
  type SkillBaseTreeNode,
  type StatusBarHandle,
  type TreeDataProviderLike,
  type VsCodeHost,
} from '@skillbase/vscode';
import { InMemoryFileSystem } from '../../helpers/InMemoryFileSystem.js';

function createTestHost(workspaceRoots: readonly string[]) {
  const commands = new Map<string, (...args: unknown[]) => unknown>();
  const infoMessages: string[] = [];
  const warningMessages: string[] = [];
  const errorMessages: string[] = [];
  const quickPickQueue: Array<string | undefined> = [];
  const modalQueue: Array<string | undefined> = [];
  const modalPrompts: Array<{ message: string; detail?: string }> = [];
  const workspaceState = new Map<string, unknown>();
  let treeProvider: TreeDataProviderLike<SkillBaseTreeNode> | null = null;

  const host: VsCodeHost = {
    getWorkspaceRoots: () => workspaceRoots,
    registerTreeDataProvider: (_viewId, provider) => {
      if (_viewId === 'skillbase.skillsView') {
        treeProvider = provider as unknown as TreeDataProviderLike<SkillBaseTreeNode>;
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
    getWorkspaceState: <T>(key: string) => workspaceState.get(key) as T | undefined,
    updateWorkspaceState: async <T>(key: string, value: T) => {
      workspaceState.set(key, value);
    },
    getConfiguration: <T>(_key: string, defaultValue: T) =>
      _key === 'autoInstallCompanionSkill' ? (false as T) : defaultValue,
    registerCommand: (id, handler) => {
      commands.set(id, handler);
      return { dispose: () => commands.delete(id) };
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
    showInformationMessage: (msg) => infoMessages.push(msg),
    showWarningMessage: (msg) => warningMessages.push(msg),
    showErrorMessage: (msg) => errorMessages.push(msg),
    showInputBox: async () => undefined,
    showQuickPick: async () => quickPickQueue.shift(),
    showMultiQuickPick: async () => undefined,
    showWarningModal: async (message, detail) => {
      modalPrompts.push({ message, detail });
      return modalQueue.shift();
    },
    openMarkdownPreview: async () => {},
    openVirtualMarkdownPreview: async () => {},
    openWebviewPanel: () => ({
      update: () => {},
      postMessage: async () => true,
      reveal: () => {},
      onDidDispose: () => ({ dispose: () => {} }),
      dispose: () => {},
    }),
    openFile: async () => {},
    readTextFile: async () => '',
    writeClipboard: async () => {},
    trashEntry: async () => {},
  };

  return {
    host,
    commands,
    infoMessages,
    warningMessages,
    errorMessages,
    quickPickQueue,
    modalQueue,
    modalPrompts,
    getTreeProvider: () => treeProvider!,
  };
}

describe('VS Code SkillBaseExtension command edge cases and decorations', () => {
  it('SkillBaseExtension_MoveSkillAndMoveGroupWithCollisionReplace_MovesAndPromptsCleanly', async () => {
    // Arrange
    const fs = new InMemoryFileSystem();
    const homeDir = '/home/dev';
    const wsRoot = '/repo';
    await fs.writeFile(
      path.join(wsRoot, '.agents', 'skills', 'tdd', 'SKILL.md'),
      '---\nname: tdd\nauthor: mp\n---\n# Workspace TDD',
    );
    await fs.writeFile(
      path.join(homeDir, '.agents', 'skills', 'tdd', 'SKILL.md'),
      '---\nname: tdd\nauthor: mp\n---\n# Global TDD',
    );
    const service = new SkillBaseService({ fs, homeDir, cwd: wsRoot });
    const env = createTestHost([wsRoot]);
    const handle = activateSkillBaseExtension(env.host, service);
    await handle.refresh();

    // Act 1 — moveSkill with collision -> cancel modal, then confirm Replace & Move
    const groups = await env.getTreeProvider().getChildren();
    const mpGroup = groups[0]!;
    const children = await env.getTreeProvider().getChildren(mpGroup);
    const wsSkillNode = children.find(
      (c) => c.kind === 'skill' && c.skill.scopeKind === 'workspace',
    )!;

    env.quickPickQueue.push('global');
    env.modalQueue.push(undefined); // cancel replace
    await env.commands.get('skillbase.moveSkill')!(wsSkillNode);
    expect(await fs.exists(path.join(wsRoot, '.agents', 'skills', 'tdd', 'SKILL.md'))).toBe(true);

    env.quickPickQueue.push('global');
    env.modalQueue.push('Replace & Move');
    await env.commands.get('skillbase.moveSkill')!(wsSkillNode);

    // Act 2 — moveGroup from global back to workspace
    const groupsAfter = await env.getTreeProvider().getChildren();
    env.quickPickQueue.push('workspace');
    await env.commands.get('skillbase.moveGroup')!(groupsAfter[0]);

    // Assert
    expect(env.infoMessages.some((m) => m.includes('Moved "tdd" to global'))).toBe(true);
    expect(env.infoMessages.some((m) => m.includes('Moved 1 skill(s) to workspace'))).toBe(true);
    expect(await fs.exists(path.join(wsRoot, '.agents', 'skills', 'tdd', 'SKILL.md'))).toBe(true);
    handle.dispose();
  });

  it('SkillBaseExtension_DeleteSetDeleteGroupAndResolveConflictsGuards_HandlesAllModalBranches', async () => {
    // Arrange
    const fs = new InMemoryFileSystem();
    const homeDir = '/home/dev';
    const wsRoot = '/repo';
    await fs.writeFile(
      path.join(wsRoot, '.agents', 'skills', 'a', 'SKILL.md'),
      '---\nname: a\nauthor: mp\ndisable-model-invocation: true\n---\n# A',
    );
    await fs.writeFile(
      path.join(wsRoot, '.agents', 'skills', 'b', 'SKILL.md'),
      '---\nname: b\nauthor: mp\n---\n# B',
    );
    const service = new SkillBaseService({ fs, homeDir, cwd: wsRoot });
    await service.createSet('daily');
    await service.addToSet('daily', ['mp/a', 'mp/b']);
    const env = createTestHost([wsRoot]);
    const handle = activateSkillBaseExtension(env.host, service);
    await handle.refresh();

    // Act 1 — resolveNamespaceConflicts with zero conflicts -> info message
    await env.commands.get('skillbase.resolveNamespaceConflicts')!();
    expect(env.infoMessages).toContain('SkillBase: No conflicted namespaces found.');

    // Act 2 — showAttentionItems with zero conflicts/stale -> info message
    await env.commands.get('skillbase.showAttentionItems')!();
    expect(env.infoMessages.some((m) => m.includes('No conflicts or stale explanations'))).toBe(
      true,
    );

    // Act 3 — setupCompanionSkill twice (installed -> up-to-date)
    await env.commands.get('skillbase.setupCompanionSkill')!();
    await env.commands.get('skillbase.setupCompanionSkill')!();
    expect(env.infoMessages.some((m) => m.includes('Installed'))).toBe(true);
    expect(env.infoMessages.some((m) => m.includes('already up-to-date'))).toBe(true);

    // Act 4 — deleteSet cancel then confirm
    const setGroupArg = {
      kind: 'group',
      groupType: 'set',
      groupKey: 'daily',
      label: 'daily',
      skills: [],
    };
    env.modalQueue.push(undefined);
    await env.commands.get('skillbase.deleteSet')!(setGroupArg);
    env.modalQueue.push('Delete Skill Set');
    await env.commands.get('skillbase.deleteSet')!(setGroupArg);

    // Act 5 — deleteGroup with '(no set)' no-op, then scope group delete cancel
    await env.commands.get('skillbase.deleteGroup')!({
      kind: 'group',
      groupType: 'set',
      groupKey: '(no set)',
      label: '(no set)',
      skills: [],
    });
    const groups = await env.getTreeProvider().getChildren();
    env.modalQueue.push(undefined);
    await env.commands.get('skillbase.deleteGroup')!(groups[0]);

    // Assert
    expect(env.infoMessages.some((m) => m.includes('Deleted skill set "daily"'))).toBe(true);
    handle.dispose();
  });

  it('SkillDecorationProvider_UnknownSchemeAndNonExistentSkill_ReturnsUndefined', () => {
    // Arrange
    const provider = new SkillDecorationProvider();
    provider.update([]);

    // Act & Assert
    expect(provider.provideFileDecoration('file:///repo/README.md')).toBeUndefined();
    expect(provider.provideFileDecoration('skillbase-skill:/missing/path')).toBeUndefined();
  });
});
