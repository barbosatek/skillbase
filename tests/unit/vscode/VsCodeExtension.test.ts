import path from 'node:path';
import { describe, expect, it, vi } from 'vitest';
import { computeSkillContentHash, SkillBaseService } from '@skillbase/core';
import {
  activateSkillBaseExtension,
  WorkspaceWatcher,
  type FileSystemWatcherHandle,
  type SkillBaseTreeNode,
  type StatusBarHandle,
  type TreeDataProviderLike,
  type VsCodeHost,
} from '@skillbase/vscode';
import { InMemoryFileSystem } from '../../helpers/InMemoryFileSystem.js';

interface FakeWatcher extends FileSystemWatcherHandle {
  readonly pattern: string;
  readonly disposed: boolean;
  emitCreate(): void;
  emitChange(): void;
  emitDelete(): void;
}

function createFakeVsCodeHost(
  initialRoots: readonly string[],
  options: { readonly config?: Record<string, unknown> } = {},
) {
  let workspaceRoots = [...initialRoots];
  const config = new Map<string, unknown>(
    Object.entries(options.config ?? { autoInstallCompanionSkill: false }),
  );
  const commands = new Map<string, (...args: unknown[]) => unknown>();
  const watchers: FakeWatcher[] = [];
  const folderListeners = new Set<() => void>();
  const infoMessages: string[] = [];
  const warningMessages: string[] = [];
  const errorMessages: string[] = [];
  const openedPreviews: string[] = [];
  const openedVirtualPreviews: Array<{ id: string; content: string }> = [];
  const openedWebviews: Array<{ panelId: string; title: string; html: string }> = [];
  const inputQueue: Array<string | undefined> = [];
  const quickPickQueue: Array<string | undefined> = [];
  const multiQuickPickQueue: Array<readonly string[] | undefined> = [];
  const modalQueue: Array<string | undefined> = [];
  const modalPrompts: Array<{ message: string; detail?: string; items: readonly string[] }> = [];
  const trashedPaths: Array<{ path: string; isSymbolicLink: boolean }> = [];
  const workspaceState = new Map<string, unknown>();
  let treeViewDescription: string | undefined;

  let treeProvider: TreeDataProviderLike<SkillBaseTreeNode> | null = null;
  let skillsTreeDragAndDrop:
    | {
        readonly handleDrag?: (sources: readonly SkillBaseTreeNode[]) => string | undefined;
        readonly handleDrop?: (
          target: SkillBaseTreeNode | undefined,
          payload: string,
        ) => Promise<void> | void;
      }
    | undefined;
  const statusBarState = {
    text: '',
    tooltip: '',
    warning: false,
    shown: false,
    disposed: false,
  };

  const host: VsCodeHost = {
    getWorkspaceRoots: () => workspaceRoots,
    registerTreeDataProvider: (_viewId, provider, opts) => {
      if (_viewId === 'skillbase.skillsView') {
        treeProvider = provider as unknown as TreeDataProviderLike<SkillBaseTreeNode>;
        skillsTreeDragAndDrop = opts?.dragAndDrop as typeof skillsTreeDragAndDrop;
      }
      return {
        setDescription: (desc: string | undefined) => {
          if (_viewId === 'skillbase.skillsView') {
            treeViewDescription = desc;
          }
        },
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
    getConfiguration: <T>(key: string, defaultValue: T) =>
      config.has(key) ? (config.get(key) as T) : defaultValue,
    registerCommand: (id, handler) => {
      commands.set(id, handler);
      return {
        dispose: () => {
          commands.delete(id);
        },
      };
    },
    createStatusBarItem: (): StatusBarHandle => ({
      setText: (text) => {
        statusBarState.text = text;
      },
      setTooltip: (tooltip) => {
        statusBarState.tooltip = tooltip;
      },
      setWarning: (isWarning) => {
        statusBarState.warning = isWarning;
      },
      show: () => {
        statusBarState.shown = true;
      },
      dispose: () => {
        statusBarState.disposed = true;
      },
    }),
    createFileSystemWatcher: (pattern): FileSystemWatcherHandle => {
      const createListeners = new Set<() => void>();
      const changeListeners = new Set<() => void>();
      const deleteListeners = new Set<() => void>();
      let disposed = false;

      const watcher: FakeWatcher = {
        pattern,
        get disposed() {
          return disposed;
        },
        onDidCreate: (listener) => {
          createListeners.add(listener);
          return {
            dispose: () => {
              createListeners.delete(listener);
            },
          };
        },
        onDidChange: (listener) => {
          changeListeners.add(listener);
          return {
            dispose: () => {
              changeListeners.delete(listener);
            },
          };
        },
        onDidDelete: (listener) => {
          deleteListeners.add(listener);
          return {
            dispose: () => {
              deleteListeners.delete(listener);
            },
          };
        },
        emitCreate: () => {
          for (const fn of createListeners) fn();
        },
        emitChange: () => {
          for (const fn of changeListeners) fn();
        },
        emitDelete: () => {
          for (const fn of deleteListeners) fn();
        },
        dispose: () => {
          disposed = true;
          createListeners.clear();
          changeListeners.clear();
          deleteListeners.clear();
        },
      };
      watchers.push(watcher);
      return watcher;
    },
    onDidChangeWorkspaceFolders: (listener) => {
      folderListeners.add(listener);
      return {
        dispose: () => {
          folderListeners.delete(listener);
        },
      };
    },
    openFile: async () => {},
    openMarkdownPreview: async (filePath) => {
      openedPreviews.push(filePath);
    },
    openVirtualMarkdownPreview: async (id, content) => {
      openedVirtualPreviews.push({ id, content });
    },
    openWebviewPanel: (panelId, title, html) => {
      const entry = { panelId, title, html };
      openedWebviews.push(entry);
      return {
        update: (nextTitle, nextHtml) => {
          entry.title = nextTitle;
          entry.html = nextHtml;
        },
        reveal: () => {},
        postMessage: async () => {},
        onDidDispose: () => ({ dispose: () => {} }),
        dispose: () => {},
      };
    },
    readTextFile: async () => undefined,
    writeClipboard: async () => {},
    showInputBox: async () => inputQueue.shift(),
    showQuickPick: async () => quickPickQueue.shift(),
    showMultiQuickPick: async () => multiQuickPickQueue.shift(),
    showWarningModal: async (message, detail, items) => {
      modalPrompts.push({ message, detail, items });
      return modalQueue.shift();
    },
    trashEntry: async (targetPath, info) => {
      trashedPaths.push({ path: targetPath, isSymbolicLink: info.isSymbolicLink });
    },
    showInformationMessage: (msg) => {
      infoMessages.push(msg);
    },
    showWarningMessage: (msg) => {
      warningMessages.push(msg);
    },
    showErrorMessage: (msg) => {
      errorMessages.push(msg);
    },
  };

  return {
    host,
    commands,
    watchers,
    statusBarState,
    infoMessages,
    warningMessages,
    errorMessages,
    openedPreviews,
    openedVirtualPreviews,
    openedWebviews,
    config,
    inputQueue,
    quickPickQueue,
    multiQuickPickQueue,
    modalQueue,
    modalPrompts,
    trashedPaths,
    workspaceState,
    getTreeViewDescription: () => treeViewDescription,
    getTreeProvider: () => treeProvider,
    getTreeDragAndDrop: () => skillsTreeDragAndDrop,
    setWorkspaceRoots: (next: readonly string[]) => {
      workspaceRoots = [...next];
      for (const fn of folderListeners) fn();
    },
    runCommand: async (id: string, ...args: unknown[]) => {
      const fn = commands.get(id);
      if (fn === undefined) {
        throw new Error(`Command not registered: ${id}`);
      }
      return fn(...args);
    },
  };
}

describe('VS Code extension (Tree View, Status Bar, Commands, Watcher)', () => {
  it('Given skills with namespaces, sets, shadowing, and conflicts, when activating and switching groupings, then Tree View and Status Bar render accurate metadata', async () => {
    // Arrange
    const fs = new InMemoryFileSystem({
      '/home/dev/.agents/skills/tdd/SKILL.md': '---\nname: tdd\ndescription: Global TDD\n---\n',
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
      '/repo/.agents/skills/tdd/SKILL.md': '---\nname: tdd\ndescription: Workspace TDD\n---\n',
      '/repo/.agents/skills/dup/SKILL.md': '---\nname: dup\n---\n',
      '/repo/.agents/skills-disabled/mattpocock/skills/dup/SKILL.md': '---\nname: dup\n---\n',
    });
    const service = new SkillBaseService({ fs, homeDir: '/home/dev', cwd: '/repo' });
    const fake = createFakeVsCodeHost(['/repo']);

    // Act
    const ext = activateSkillBaseExtension(fake.host, service, { debounceMs: 20 });
    await ext.refresh();

    const nsGroups = await ext.treeProvider.getChildren();
    const mpGroup = nsGroups.find((g) => g.kind === 'group' && g.label === 'mattpocock/skills');
    const mpChildren = mpGroup !== undefined ? await ext.treeProvider.getChildren(mpGroup) : [];
    const tddNode = mpChildren.find((c) => c.kind === 'skill' && c.skill.name === 'tdd');
    const tddItem = tddNode !== undefined ? ext.treeProvider.getTreeItem(tddNode) : undefined;

    // Switch to Skill Set and Scope views
    fake.quickPickQueue.push('Skill Set');
    await fake.runCommand('skillbase.pickGroupMode');
    const setGroups = await ext.treeProvider.getChildren();
    fake.quickPickQueue.push('Scope');
    await fake.runCommand('skillbase.pickGroupMode');
    const scopeGroups = await ext.treeProvider.getChildren();

    // Assert
    expect(fake.statusBarState.shown).toBe(true);
    expect(fake.statusBarState.warning).toBe(true);
    expect(fake.statusBarState.text).toContain('3 active (1 conflict)');

    expect(nsGroups.map((g) => (g.kind === 'group' ? g.label : ''))).toEqual([
      'mattpocock/skills',
      'unassigned',
    ]);
    expect(tddItem?.contextValue).toBe('skill:enabled');
    expect(tddItem?.command?.command).toBe('skillbase.openSkillFile');
    expect(setGroups.map((g) => (g.kind === 'group' ? g.label : ''))).toEqual(['core', '(no set)']);
    expect(scopeGroups.map((g) => (g.kind === 'group' ? g.label : ''))).toEqual([
      'global',
      'workspace',
    ]);

    ext.dispose();
    expect(fake.statusBarState.disposed).toBe(true);
    expect(fake.watchers.every((w) => w.disposed)).toBe(true);
  });

  it('Given inline and Command Palette actions, when toggling skills, groups, namespaces, sets, previews, and conflicts, then filesystem and Status Bar update cleanly', async () => {
    // Arrange
    const fs = new InMemoryFileSystem({
      '/repo/skills-lock.json': JSON.stringify({
        skills: {
          tdd: { source: 'mattpocock/skills' },
          dup: { source: 'mattpocock/skills' },
        },
      }),
      '/repo/.agents/skills/tdd/SKILL.md': '---\nname: tdd\n---\n',
      '/repo/.agents/skills/dup/SKILL.md': '---\nname: dup\n---\n',
      '/repo/.agents/skills-disabled/mattpocock/skills/dup/SKILL.md': '---\nname: dup\n---\n',
    });
    const service = new SkillBaseService({ fs, homeDir: '/home/dev', cwd: '/repo' });
    const fake = createFakeVsCodeHost(['/repo']);
    const ext = activateSkillBaseExtension(fake.host, service, { debounceMs: 20 });
    await ext.refresh();

    const groups = await ext.treeProvider.getChildren();
    const mpGroup = groups[0]!;
    const children = await ext.treeProvider.getChildren(mpGroup);
    const dupNode = children.find((c) => c.kind === 'skill' && c.skill.name === 'dup')!;
    const tddNode = children.find((c) => c.kind === 'skill' && c.skill.name === 'tdd')!;

    // Act: preview SKILL.md
    await fake.runCommand('skillbase.openSkillFile', tddNode);

    // Toggle conflicted skill -> warning, no overwrite
    await fake.runCommand('skillbase.toggleSkill', dupNode);
    expect(fake.warningMessages.some((m) => m.includes('conflict'))).toBe(true);

    // Resolve conflict -> keep active -> status bar clears warning
    fake.quickPickQueue.push('active');
    await fake.runCommand('skillbase.resolveConflict', dupNode);
    expect(fake.statusBarState.warning).toBe(false);
    expect(fake.statusBarState.text).toBe('$(extensions) Skills: 2 active');

    // Disable & enable individual skill
    await fake.runCommand('skillbase.toggleSkill', tddNode);
    expect(await fs.exists('/repo/.agents/skills-disabled/mattpocock/skills/tdd/SKILL.md')).toBe(
      true,
    );

    // Enable whole namespace group
    await fake.runCommand('skillbase.enableGroup', mpGroup);
    expect(await fs.exists('/repo/.agents/skills/tdd/SKILL.md')).toBe(true);

    // Disable whole namespace group
    await fake.runCommand('skillbase.disableGroup', mpGroup);
    expect(await fs.exists('/repo/.agents/skills-disabled/mattpocock/skills/tdd/SKILL.md')).toBe(
      true,
    );
    expect(await fs.exists('/repo/.agents/skills-disabled/mattpocock/skills/dup/SKILL.md')).toBe(
      true,
    );

    // Refresh node reference after disable moved tdd to disabled folder
    const mpAfterDisable = (await ext.treeProvider.getChildren())[0]!;
    const tddDisabledNode = (await ext.treeProvider.getChildren(mpAfterDisable)).find(
      (c) => c.kind === 'skill' && c.skill.name === 'tdd',
    )!;

    // Assign & clear namespace via InputBox (disabled copy moves between namespace folders)
    fake.inputQueue.push('poteto', '');
    await fake.runCommand('skillbase.assignNamespace', tddDisabledNode);
    expect(fake.infoMessages.some((m) => m.includes('now poteto'))).toBe(true);
    const potetoGroup = (await ext.treeProvider.getChildren()).find(
      (g) => g.kind === 'group' && g.label === 'poteto',
    )!;
    const tddInPotetoNode = (await ext.treeProvider.getChildren(potetoGroup))[0]!;
    await fake.runCommand('skillbase.assignNamespace', tddInPotetoNode);
    expect(fake.infoMessages.some((m) => m.includes('now unassigned'))).toBe(true);

    const unassignedGroup = (await ext.treeProvider.getChildren()).find(
      (g) => g.kind === 'group' && g.label === 'unassigned',
    )!;
    const tddUnassignedNode = (await ext.treeProvider.getChildren(unassignedGroup))[0]!;

    // Add to & remove from set via multi-select QuickPick + InputBox
    fake.multiQuickPickQueue.push(['+ Create New Set...'], []);
    fake.inputQueue.push('work');
    await fake.runCommand('skillbase.manageSets', tddUnassignedNode);
    fake.quickPickQueue.push('Skill Set');
    await fake.runCommand('skillbase.pickGroupMode');
    const setGroups = await ext.treeProvider.getChildren();
    const workGroup = setGroups.find((g) => g.kind === 'group' && g.label === 'work')!;
    await fake.runCommand('skillbase.enableGroup', workGroup);
    expect(await fs.exists('/repo/.agents/skills/tdd/SKILL.md')).toBe(true);

    const workChildrenAfterEnable = await ext.treeProvider.getChildren(
      (await ext.treeProvider.getChildren()).find((g) => g.kind === 'group' && g.label === 'work')!,
    );
    await fake.runCommand('skillbase.manageSets', workChildrenAfterEnable[0]!);

    // Assert
    expect(fake.openedWebviews).toHaveLength(1);
    expect(fake.openedWebviews[0]?.panelId).toContain('tdd');
    expect(fake.errorMessages).toHaveLength(0);

    ext.dispose();
  });

  it('Given rapid filesystem watcher bursts, when events fire, then WorkspaceWatcher debounces into a single refresh and cancels pending timers on dispose', async () => {
    // Arrange
    vi.useFakeTimers();
    const fake = createFakeVsCodeHost(['/repo']);
    const onRefresh = vi.fn();
    const watcher = new WorkspaceWatcher(fake.host, onRefresh, { debounceMs: 100 });

    // Act: burst of 4 events across watchers
    fake.watchers[0]!.emitCreate();
    fake.watchers[1]!.emitChange();
    fake.watchers[2]!.emitDelete();
    fake.setWorkspaceRoots(['/repo', '/repo-2']);
    vi.advanceTimersByTime(99);
    expect(onRefresh).not.toHaveBeenCalled();

    vi.advanceTimersByTime(1);
    expect(onRefresh).toHaveBeenCalledTimes(1);

    // Pending timer cancelled on dispose
    fake.watchers[0]!.emitChange();
    watcher.dispose();
    vi.advanceTimersByTime(200);

    // Assert
    expect(onRefresh).toHaveBeenCalledTimes(1);
    vi.useRealTimers();
  });

  it('Given TreeDataProvider items across group types, skill states, and error states, when inspected, then descriptors, tooltips, and Command Palette QuickPick fallbacks behave accurately', async () => {
    // Arrange
    const fs = new InMemoryFileSystem({
      '/home/dev/.agents/skills/tdd/SKILL.md': '---\nname: tdd\ndescription: Global TDD\n---\n',
      '/repo/skills-lock.json': JSON.stringify({
        skills: { tdd: { source: 'mattpocock/skills' } },
      }),
      '/repo/.agents/skillbase.json': JSON.stringify({
        schemaVersion: 2,
        namespaces: {},
        activeProvenance: {},
        sets: { core: ['mattpocock/skills/tdd'], emptySet: [] },
      }),
      '/repo/.agents/skills/tdd/SKILL.md': '---\nname: tdd\ndescription: Workspace TDD\n---\n',
      '/repo/.agents/skills-disabled/unassigned/off/SKILL.md': '---\nname: off\n---\n',
      '/repo/.agents/skills/dup/SKILL.md': '---\nname: dup\n---\n',
      '/repo/.agents/skills-disabled/unassigned/dup/SKILL.md': '---\nname: dup\n---\n',
    });
    const service = new SkillBaseService({ fs, homeDir: '/home/dev', cwd: '/repo' });
    const fake = createFakeVsCodeHost(['/repo']);
    const ext = activateSkillBaseExtension(fake.host, service, { debounceMs: 20 });
    const changeSpy = vi.fn();
    const sub = ext.treeProvider.onDidChangeTreeData(changeSpy);
    await ext.refresh();

    // Act: inspect group and skill tree items across all modes
    const nsGroups = await ext.treeProvider.getChildren();
    const nsItems = nsGroups.map((g) => ext.treeProvider.getTreeItem(g));
    const unassignedGroup = nsGroups.find((g) => g.kind === 'group' && g.label === 'unassigned')!;
    const unassignedChildren = await ext.treeProvider.getChildren(unassignedGroup);
    const skillItems = unassignedChildren.map((c) => ext.treeProvider.getTreeItem(c));
    const leafChildren = await ext.treeProvider.getChildren(unassignedChildren[0]!);

    expect(ext.treeProvider.getGroupMode()).toBe('namespace');
    ext.treeProvider.setGroupMode('namespace'); // same mode no-op
    ext.treeProvider.setGroupMode('set');
    const setGroups = await ext.treeProvider.getChildren();
    const setItems = setGroups.map((g) => ext.treeProvider.getTreeItem(g));
    const coreGroup = setGroups.find((g) => g.kind === 'group' && g.label === 'core')!;
    await fake.runCommand('skillbase.disableGroup', coreGroup);

    ext.treeProvider.setGroupMode('scope');
    const scopeGroups = await ext.treeProvider.getChildren();
    const scopeItems = scopeGroups.map((g) => ext.treeProvider.getTreeItem(g));
    // Scope group enable/disable is a safe no-op
    await fake.runCommand('skillbase.enableGroup', scopeGroups[0]!);
    await fake.runCommand('skillbase.disableGroup', scopeGroups[0]!);
    await fake.runCommand('skillbase.enableGroup', 'not-a-group');
    await fake.runCommand('skillbase.disableGroup', 'not-a-group');

    // Command Palette invocation (no inline node arg) -> QuickPick flow + cancel paths
    fake.quickPickQueue.push('mattpocock/skills/tdd (workspace)');
    await fake.runCommand('skillbase.toggleSkill'); // re-enables tdd via QuickPick

    fake.quickPickQueue.push(undefined); // cancel toggleSkill QuickPick
    await fake.runCommand('skillbase.toggleSkill');

    fake.quickPickQueue.push('unassigned/dup (workspace) [active]', 'disabled');
    await fake.runCommand('skillbase.resolveConflict'); // resolves dup keeping disabled

    // No conflicts left -> resolveConflict informs user
    await fake.runCommand('skillbase.resolveConflict');

    // Adding to nonexistent set name directly via multiQuickPick surfaces error message
    fake.multiQuickPickQueue.push(['nonexistent-set']);
    await fake.runCommand('skillbase.manageSets', unassignedChildren[0]!);

    // Invalid manifest surfaces error message on refresh
    await fs.writeFile('/repo/.agents/skillbase.json', '{broken');
    await fake.runCommand('skillbase.refresh');

    // Assert
    expect(changeSpy).toHaveBeenCalled();
    expect(nsItems[0]?.iconId).toBe('organization');
    expect(setItems.find((i) => i.label === 'core')?.iconId).toBe('layers');
    expect(setItems.find((i) => i.label === '(no set)')?.contextValue).toBe('group:none');
    expect(scopeItems[0]?.iconId).toBe('folder-library');
    expect(
      skillItems.some((i) => i.iconId === 'warning' && i.description?.includes('CONFLICT')),
    ).toBe(true);
    expect(skillItems.some((i) => i.iconId === 'circle-outline')).toBe(true);
    expect(skillItems.some((i) => i.description?.includes('shadowed by workspace'))).toBe(true);
    expect(leafChildren).toEqual([]);
    expect(await fs.exists('/repo/.agents/skills/tdd/SKILL.md')).toBe(true);
    expect(await fs.exists('/repo/.agents/skills-disabled/unassigned/dup/SKILL.md')).toBe(true);
    expect(fake.infoMessages.some((m) => m.includes('No matching skills'))).toBe(true);
    expect(fake.errorMessages.some((m) => m.includes('nonexistent-set'))).toBe(true);
    expect(fake.errorMessages.some((m) => m.includes('InvalidManifest'))).toBe(true);

    sub.dispose();
    ext.dispose();
  });

  it('Given skills with mixed invocation modes, when filtering via skillbase.filterInvocation and toggling filtered groups, then view description, tooltips, Status Bar invariance, and scoped group actions work', async () => {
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
          bg: ['poteto/internal'],
        },
      }),
      '/repo/.agents/skills/grill-me/SKILL.md':
        '---\nname: grill-me\ndisable-model-invocation: true\n---\n',
      '/repo/.agents/skills/tdd/SKILL.md': '---\nname: tdd\n---\n',
      '/repo/.agents/skills/internal/SKILL.md': '---\nname: internal\nuser-invocable: false\n---\n',
    });
    const service = new SkillBaseService({ fs, homeDir: '/home/dev', cwd: '/repo' });
    const fake = createFakeVsCodeHost(['/repo']);
    const ext = activateSkillBaseExtension(fake.host, service, { debounceMs: 20 });
    await ext.refresh();
    const initialDescription = fake.getTreeViewDescription();
    const allGroups = await ext.treeProvider.getChildren();
    const potetoGroup = allGroups.find((g) => g.kind === 'group' && g.label === 'poteto')!;
    const internalItem = ext.treeProvider.getTreeItem(
      (await ext.treeProvider.getChildren(potetoGroup))[0]!,
    );

    // Act
    fake.quickPickQueue.push('User-only (manual slash commands)');
    await fake.runCommand('skillbase.filterInvocation');
    const filteredNsGroups = await ext.treeProvider.getChildren();
    const mpGroup = filteredNsGroups.find(
      (g) => g.kind === 'group' && g.label === 'mattpocock/skills',
    )!;
    const mpChildren = await ext.treeProvider.getChildren(mpGroup);
    const grillItem = ext.treeProvider.getTreeItem(mpChildren[0]!);

    await fake.runCommand('skillbase.disableGroup', mpGroup);
    const statusAfterDisable = fake.statusBarState.text;
    const grillDisabled = await fs.exists(
      '/repo/.agents/skills-disabled/mattpocock/skills/grill-me/SKILL.md',
    );
    const tddStillActive = await fs.exists('/repo/.agents/skills/tdd/SKILL.md');

    fake.quickPickQueue.push('Skill Set');
    await fake.runCommand('skillbase.pickGroupMode');
    const filteredSetGroups = await ext.treeProvider.getChildren();
    const workflowGroup = filteredSetGroups.find(
      (g) => g.kind === 'group' && g.label === 'workflow',
    )!;
    await fake.runCommand('skillbase.enableGroup', workflowGroup);
    const grillReEnabled = await fs.exists('/repo/.agents/skills/grill-me/SKILL.md');

    ext.dispose();

    // Assert
    expect(initialDescription).toBeUndefined();
    expect(internalItem.description).toBe('workspace');
    expect(internalItem.tooltip).toContain('Install scope: workspace');
    expect(internalItem.tooltip).toContain('Invocation: Agent-only (auto)');
    expect(fake.getTreeViewDescription()).toBe('Filter: User-only');
    expect(fake.workspaceState.get('skillbase.invocationFilter')).toBe('user-only');
    expect(filteredNsGroups.map((g) => (g.kind === 'group' ? g.label : ''))).toEqual([
      'mattpocock/skills',
    ]);
    expect(mpChildren).toHaveLength(1);
    expect(grillItem.label).toBe('grill-me');
    expect(grillItem.description).toBe('workspace');
    expect(grillItem.tooltip).toContain('Install scope: workspace');
    expect(grillItem.tooltip).toContain('Invocation: Manual (/slash only)');
    expect(grillDisabled).toBe(true);
    expect(tddStillActive).toBe(true);
    expect(statusAfterDisable).toBe('$(extensions) Skills: 2 active');
    expect(filteredSetGroups.map((g) => (g.kind === 'group' ? g.label : ''))).toEqual(['workflow']);
    expect(grillReEnabled).toBe(true);
  });

  it('Given a persisted invocation filter in workspaceState, when extension activates and user resets to All, then saved filter is restored and cleared cleanly', async () => {
    // Arrange
    const fs = new InMemoryFileSystem({
      '/repo/.agents/skills/tdd/SKILL.md': '---\nname: tdd\n---\n',
    });
    const service = new SkillBaseService({ fs, homeDir: '/home/dev', cwd: '/repo' });
    const fake = createFakeVsCodeHost(['/repo']);
    fake.workspaceState.set('skillbase.invocationFilter', 'user-only');

    // Act
    const ext = activateSkillBaseExtension(fake.host, service, { debounceMs: 20 });
    await ext.refresh();
    const restoredFilter = ext.treeProvider.getInvocationFilter();
    const restoredDescription = fake.getTreeViewDescription();

    fake.quickPickQueue.push('All skills');
    await fake.runCommand('skillbase.filterInvocation');
    const resetFilter = ext.treeProvider.getInvocationFilter();
    const resetDescription = fake.getTreeViewDescription();
    ext.dispose();

    // Assert
    expect(restoredFilter).toBe('user-only');
    expect(restoredDescription).toBe('Filter: User-only');
    expect(resetFilter).toBe('all');
    expect(resetDescription).toBeUndefined();
  });

  it('Given skills, filtered namespaces, sets, and scopes in VS Code, when deleting via deleteSkill, deleteSet, and deleteGroup, then modal disambiguation, OS Trash hook, and manifest/lockfile cleanup execute safely', async () => {
    // Arrange
    const fs = new InMemoryFileSystem({
      '/home/dev/.agents/skills/global-one/SKILL.md': '---\nname: global-one\n---\n',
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
        sets: { core: ['mattpocock/skills/tdd'], fe: ['poteto/react'] },
      }),
      '/repo/.agents/skills/grill-me/SKILL.md':
        '---\nname: grill-me\ndisable-model-invocation: true\n---\n',
      '/repo/.agents/skills/tdd/SKILL.md': '---\nname: tdd\n---\n',
      '/repo/.agents/skills/react/SKILL.md': '---\nname: react\n---\n',
    });
    const fake = createFakeVsCodeHost(['/repo']);
    const service = new SkillBaseService({
      fs,
      homeDir: '/home/dev',
      cwd: '/repo',
      deleteEntry: async (targetPath, info) => {
        await fake.host.trashEntry(targetPath, info);
        await fs.rm(targetPath, { recursive: !info.isSymbolicLink, force: true });
      },
    });
    const ext = activateSkillBaseExtension(fake.host, service, { debounceMs: 20 });
    await ext.refresh();

    // Act
    // 1. Filter to User-only -> deleteGroup on mattpocock/skills asks explicitly filtered vs all -> pick filtered
    fake.quickPickQueue.push('User-only (manual slash commands)');
    await fake.runCommand('skillbase.filterInvocation');
    const filteredGroups = await ext.treeProvider.getChildren();
    const mpGroup = filteredGroups.find(
      (g) => g.kind === 'group' && g.label === 'mattpocock/skills',
    )!;
    fake.modalQueue.push('Delete 1 filtered');
    await fake.runCommand('skillbase.deleteGroup', mpGroup);

    // Reset filter to All
    fake.quickPickQueue.push('All skills');
    await fake.runCommand('skillbase.filterInvocation');

    // 2. Delete Skill Set definition only (keep 'tdd' on disk)
    fake.quickPickQueue.push('Skill Set');
    await fake.runCommand('skillbase.pickGroupMode');
    const setGroups = await ext.treeProvider.getChildren();
    const coreGroup = setGroups.find((g) => g.kind === 'group' && g.label === 'core')!;
    fake.modalQueue.push('Delete Skill Set');
    await fake.runCommand('skillbase.deleteSet', coreGroup);

    // 3. Delete single skill 'react' via deleteSkill modal
    const feGroup = setGroups.find((g) => g.kind === 'group' && g.label === 'fe')!;
    const reactNode = (await ext.treeProvider.getChildren(feGroup))[0]!;
    fake.modalQueue.push('Move to Trash');
    await fake.runCommand('skillbase.deleteSkill', reactNode);

    // 4. Delete entire Global scope group -> extra warning naming 'global'
    fake.quickPickQueue.push('Scope');
    await fake.runCommand('skillbase.pickGroupMode');
    const scopeGroups = await ext.treeProvider.getChildren();
    const globalGroup = scopeGroups.find((g) => g.kind === 'group' && g.label === 'global')!;
    fake.modalQueue.push('Move to Trash');
    await fake.runCommand('skillbase.deleteGroup', globalGroup);

    ext.dispose();

    // Assert
    expect(fake.modalPrompts[0]?.items).toEqual(['Delete 1 filtered', 'Delete all 2']);
    expect(await fs.exists('/repo/.agents/skills/grill-me')).toBe(false);
    expect(await fs.exists('/repo/.agents/skills/tdd/SKILL.md')).toBe(true);
    expect(await fs.exists('/repo/.agents/skills/react')).toBe(false);
    expect(await fs.exists('/home/dev/.agents/skills/global-one')).toBe(false);
    expect(fake.modalPrompts[3]?.message).toContain('global');
    expect(fake.trashedPaths).toHaveLength(3);
  });

  it('Given skills with fresh, stale, and missing explanations plus a namespace guide, when clicking skills, opening raw files, viewing namespace guides, and installing the companion skill, then previews, tooltips, and one-time prompt work cleanly', async () => {
    // Arrange
    const grillMd = '---\nname: grill-me\ndisable-model-invocation: true\n---\n';
    const grillHash = computeSkillContentHash(grillMd, null);
    const fs = new InMemoryFileSystem({
      '/repo/skills-lock.json': JSON.stringify({
        skills: {
          'grill-me': { source: 'mattpocock/skills' },
          'stale-one': { source: 'mattpocock/skills' },
          'plain-one': { source: 'mattpocock/skills' },
        },
      }),
      '/repo/.agents/skills/grill-me/SKILL.md': grillMd,
      '/repo/.agents/skills/stale-one/SKILL.md': '---\nname: stale-one\n---\nChanged\n',
      '/repo/.agents/skills/plain-one/SKILL.md':
        '---\nname: plain-one\ndescription: Plain frontmatter\n---\n',
      '/repo/.agents/skillbase-explanations.json': JSON.stringify({
        schemaVersion: 2,
        skills: {
          'mattpocock/skills/grill-me': {
            summary: 'Runs a structured design interview.',
            docsRead: [],
            docsWritten: [],
            taskGroup: 'Planning',
            platformLimits: [],
            differences: [],
            examples: ['/grill-me design a CLI'],
            contentHash: grillHash,
            updatedAt: '2026-12-27T00:00:00Z',
          },
          'mattpocock/skills/stale-one': {
            summary: 'Stale summary text.',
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
            suggestedWorkflow: ['1. /grill-me'],
            updatedAt: '2026-12-27T00:00:00Z',
          },
        },
      }),
    });
    const service = new SkillBaseService({ fs, homeDir: '/home/dev', cwd: '/repo' });
    const fake = createFakeVsCodeHost(['/repo'], { config: { autoInstallCompanionSkill: false } });

    // Act
    const ext = activateSkillBaseExtension(fake.host, service, { debounceMs: 20 });
    await ext.refresh();
    await new Promise((resolve) => setTimeout(resolve, 10));

    const notAutoInstalled = !(await fs.exists(
      '/home/dev/.agents/skills/skillbase-setup/SKILL.md',
    ));

    const groups = await ext.treeProvider.getChildren();
    const mpGroup = groups.find((g) => g.kind === 'group' && g.label === 'mattpocock/skills')!;
    const children = await ext.treeProvider.getChildren(mpGroup);
    const grillNode = children.find((c) => c.kind === 'skill' && c.skill.name === 'grill-me')!;
    const staleNode = children.find((c) => c.kind === 'skill' && c.skill.name === 'stale-one')!;
    const plainNode = children.find((c) => c.kind === 'skill' && c.skill.name === 'plain-one')!;

    const grillItem = ext.treeProvider.getTreeItem(grillNode);
    const staleItem = ext.treeProvider.getTreeItem(staleNode);
    const plainItem = ext.treeProvider.getTreeItem(plainNode);

    // Smart click on fresh explanation -> virtual preview
    await fake.runCommand('skillbase.openSkillFile', grillNode);
    // Smart click on missing explanation -> fallback to raw SKILL.md
    await fake.runCommand('skillbase.openSkillFile', plainNode);
    // Explicit open raw SKILL.md on explained skill
    await fake.runCommand('skillbase.openRawSkillFile', grillNode);
    // View Namespace Guide on namespace group
    await fake.runCommand('skillbase.viewNamespaceGuide', mpGroup);
    // Install companion skill explicitly even when auto-install is off
    await fake.runCommand('skillbase.setupCompanionSkill');

    ext.dispose();

    // Assert
    expect(notAutoInstalled).toBe(true);
    expect(fake.watchers.some((w) => w.pattern.includes('skillbase-explanations.json'))).toBe(true);
    expect(grillItem.tooltip).toContain('Runs a structured design interview.');
    expect(staleItem.description).toContain('stale');
    expect(staleItem.tooltip).toContain('Stale explanation');
    expect(plainItem.tooltip).toContain('/skillbase-setup plain-one');

    expect(fake.openedWebviews).toHaveLength(3);
    expect(fake.openedWebviews[0]?.html).toContain('Runs a structured design interview.');
    expect(fake.openedWebviews[1]?.html).toContain('data-tab="raw"');
    expect(fake.openedWebviews[1]?.html).toContain('/skillbase-setup plain-one');
    expect(fake.openedWebviews[2]?.html).toContain('Matt Pocock');
    expect(fake.openedWebviews[2]?.html).toContain('/skillbase-setup mattpocock/skills');

    expect(fake.openedPreviews).toHaveLength(1);
    expect(fake.openedPreviews[0]).toBe(path.resolve('/repo/.agents/skills/grill-me/SKILL.md'));

    expect(await fs.exists('/home/dev/.agents/skills/skillbase-setup/SKILL.md')).toBe(true);
  });

  it('Given default autoInstallCompanionSkill enabled, when extension activates, then skillbase-setup installs automatically, stays silent when up-to-date, and auto-updates outdated copies', async () => {
    // Arrange
    const fs = new InMemoryFileSystem({
      '/repo/skills-lock.json': JSON.stringify({
        skills: { tdd: { source: 'mattpocock/skills' } },
      }),
      '/repo/.agents/skills/tdd/SKILL.md': '---\nname: tdd\n---\n',
    });
    const service = new SkillBaseService({ fs, homeDir: '/home/dev', cwd: '/repo' });
    // Empty config map -> uses defaultValue (true) for autoInstallCompanionSkill
    const fake = createFakeVsCodeHost(['/repo'], { config: {} });

    // Act — 1. First activation installs skillbase-setup
    const ext = activateSkillBaseExtension(fake.host, service, { debounceMs: 20 });
    await new Promise((resolve) => setTimeout(resolve, 20));
    const firstInstallMsg = fake.infoMessages.find((m) => m.includes('Installed companion skill'));

    // Command Palette viewNamespaceGuide via QuickPick
    fake.quickPickQueue.push('mattpocock/skills');
    await fake.runCommand('skillbase.viewNamespaceGuide');

    // Already up-to-date manual setupCompanionSkill
    await fake.runCommand('skillbase.setupCompanionSkill');

    // Open raw skill file by string arg via openSkillFile
    await fake.runCommand('skillbase.openSkillFile', '/repo/.agents/skills/tdd/SKILL.md');
    ext.dispose();

    // Act — 2. Second activation when already up-to-date emits zero new notifications
    const msgCountBeforeSecond = fake.infoMessages.length;
    const ext2 = activateSkillBaseExtension(fake.host, service, { debounceMs: 20 });
    await new Promise((resolve) => setTimeout(resolve, 20));
    const msgCountAfterSecond = fake.infoMessages.length;
    ext2.dispose();

    // Act — 3. Outdated skillbase-setup auto-updates on activation
    await fs.writeFile(
      '/home/dev/.agents/skills/skillbase-setup/SKILL.md',
      '---\nname: skillbase-setup\nskillbase-companion-version: 1.0.0\n---\n',
    );
    const ext3 = activateSkillBaseExtension(fake.host, service, { debounceMs: 20 });
    await new Promise((resolve) => setTimeout(resolve, 20));
    ext3.dispose();

    // Assert
    expect(await fs.exists('/home/dev/.agents/skills/skillbase-setup/SKILL.md')).toBe(true);
    expect(firstInstallMsg).toContain('skillbase-setup');
    expect(msgCountAfterSecond).toBe(msgCountBeforeSecond);
    expect(fake.infoMessages.some((m) => m.includes('Updated companion skill'))).toBe(true);
    expect(fake.openedWebviews).toHaveLength(1);
    expect(fake.openedWebviews[0]?.html).toContain('mattpocock/skills');
    expect(fake.infoMessages.some((m) => m.includes('already up-to-date'))).toBe(true);
    expect(fake.openedPreviews).toContain('/repo/.agents/skills/tdd/SKILL.md');
  });

  it('Given cross-namespace conflicts and same-namespace duplicates in VS Code, when rendering tree items, toggling a disabled rival, enabling a conflicted namespace group, and running bulk namespace resolve, then dual warnings, auto-swap, conflict QuickPick, and Keep Newer work end to end', async () => {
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
    const fake = createFakeVsCodeHost(['/repo']);
    const ext = activateSkillBaseExtension(fake.host, service, { debounceMs: 20 });
    await ext.refresh();

    // Act 1: inspect dual tree items across namespaces and open Inspector on cross-namespace conflict
    const groups = await ext.treeProvider.getChildren();
    const pstackGroup = groups.find((g) => g.kind === 'group' && g.label === 'backnotprop/pstack')!;
    const mpGroup = groups.find((g) => g.kind === 'group' && g.label === 'mattpocock/skills')!;
    const pstackTddNode = (await ext.treeProvider.getChildren(pstackGroup))[0]!;
    const mpTddNode = (await ext.treeProvider.getChildren(mpGroup)).find(
      (c) => c.kind === 'skill' && c.skill.name === 'tdd',
    )!;

    await fake.runCommand('skillbase.openSkillFile', pstackTddNode);
    const pstackInspectorHtml = fake.openedWebviews[0]?.html ?? '';

    const pstackTddItem = ext.treeProvider.getTreeItem(pstackTddNode);
    const mpTddItem = ext.treeProvider.getTreeItem(mpTddNode);

    // Act 2: single-click toggle on disabled rival auto-swaps and notifies user
    await fake.runCommand('skillbase.toggleSkill', pstackTddNode);
    const activeAfterSwap = await fs.readFile('/repo/.agents/skills/tdd/SKILL.md');

    // Act 3: enable mattpocock/skills group -> first cancel QuickPick (no-op), then pick mattpocock/skills/tdd
    const refreshedMpGroup = (await ext.treeProvider.getChildren()).find(
      (g) => g.kind === 'group' && g.label === 'mattpocock/skills',
    )!;
    fake.quickPickQueue.push(undefined);
    await fake.runCommand('skillbase.enableGroup', refreshedMpGroup);
    fake.quickPickQueue.push('mattpocock/skills/tdd');
    await fake.runCommand('skillbase.enableGroup', refreshedMpGroup);
    const activeAfterGroupEnable = await fs.readFile('/repo/.agents/skills/tdd/SKILL.md');

    // Act 4: bulk resolve duplicate conflicts via Command Palette QuickPick (no arg) keeping newer
    fake.quickPickQueue.push('mattpocock/skills', 'Keep Newer');
    fake.modalQueue.push('Resolve Conflicts');
    await fake.runCommand('skillbase.resolveNamespaceConflicts');

    // Also test resolveNamespaceConflicts when no conflicts remain in a namespace
    fake.quickPickQueue.push('Keep Newer');
    await fake.runCommand('skillbase.resolveNamespaceConflicts', refreshedMpGroup);

    ext.dispose();

    // Assert
    expect(pstackInspectorHtml).toContain('Cross-Namespace Skill Conflict');
    expect(pstackInspectorHtml).toContain('Enable (Swap Rival)');
    expect(pstackTddItem.checkboxState).toBe('unchecked');
    expect(pstackTddItem.iconId).toBe('warning');
    expect(mpTddItem.checkboxState).toBe('checked');
    expect(mpTddItem.iconId).toBe('warning');
    expect(pstackTddItem.id).not.toBe(mpTddItem.id);

    expect(activeAfterSwap).toContain('Pstack TDD');
    expect(
      fake.infoMessages.some((m) =>
        m.includes('Enabled backnotprop/pstack/tdd (disabled mattpocock/skills/tdd)'),
      ),
    ).toBe(true);

    expect(activeAfterGroupEnable).toContain('Matt TDD');

    expect(await fs.exists('/repo/.agents/skills/dup')).toBe(false);
    expect(await fs.exists('/repo/.agents/skills-disabled/mattpocock/skills/dup/SKILL.md')).toBe(
      true,
    );
    expect(fake.infoMessages.some((m) => m.includes('Resolved 1 conflict(s)'))).toBe(true);
    expect(fake.infoMessages.some((m) => m.includes('No duplicate conflicts to resolve'))).toBe(
      true,
    );
  });

  it('Given a Namespace Guide with cross-namespace conflicts and a disabled same-namespace duplicate Inspector panel, when opening or acting from webview messages, then each webview targets its exact namespace and physical copy', async () => {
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
      '/repo/.agents/skills/dup/SKILL.md': '---\nname: dup\n---\nActive Dup\n',
      '/repo/.agents/skills-disabled/mattpocock/skills/dup/SKILL.md':
        '---\nname: dup\n---\nDisabled Dup\n',
    });
    const service = new SkillBaseService({ fs, homeDir: '/home/dev', cwd: '/repo' });
    const fake = createFakeVsCodeHost(['/repo']);
    const messageHandlers = new Map<string, (msg: unknown) => Promise<void> | void>();
    const wrappedHost: VsCodeHost = {
      ...fake.host,
      openWebviewPanel: (panelId, title, html, onMessage) => {
        messageHandlers.set(panelId, onMessage);
        return fake.host.openWebviewPanel(panelId, title, html, onMessage);
      },
    };
    const ext = activateSkillBaseExtension(wrappedHost, service, { debounceMs: 20 });
    await ext.refresh();

    const groups = await ext.treeProvider.getChildren();
    const mpGroup = groups.find((g) => g.kind === 'group' && g.label === 'mattpocock/skills')!;
    const mpChildren = await ext.treeProvider.getChildren(mpGroup);
    const disabledDupNode = mpChildren.find(
      (c) => c.kind === 'skill' && c.skill.name === 'dup' && c.skill.physicalState === 'disabled',
    )!;
    const wsScopeId = `workspace:agent-skills:${path.resolve('/repo')}`;

    // Act — 1. Open Namespace Guide for mattpocock/skills and click tdd -> must open mattpocock/skills/tdd (NOT backnotprop/pstack/tdd!)
    await fake.runCommand('skillbase.viewNamespaceGuide', mpGroup);
    await messageHandlers.get('namespace:mattpocock/skills')?.({
      type: 'openSkillInspector',
      scopeId: wsScopeId,
      skillName: 'tdd',
    });

    // Act — 2. Open Inspector for disabled dup copy -> header Resolve Conflict button has no hardcoded data-keep, and openRawSkillFile opens the disabled copy path
    await fake.runCommand('skillbase.openSkillFile', disabledDupNode);
    const disabledDupPanelId = `skill:${wsScopeId}:dup:disabled`;
    const disabledDupWebview = fake.openedWebviews.find((w) => w.panelId === disabledDupPanelId);
    await messageHandlers.get(disabledDupPanelId)?.({ type: 'openRawSkillFile' });

    ext.dispose();

    // Assert: conflict actions live inside the conflict banner (not duplicated in header) and Open in Editor lives in Raw tab
    expect(
      fake.openedWebviews.some((w) => w.panelId === `skill:${wsScopeId}:mattpocock/skills/tdd`),
    ).toBe(true);
    expect(disabledDupWebview?.html).not.toContain(
      '<button class="primary" data-action="resolveConflict">Resolve Conflict</button>',
    );
    expect(disabledDupWebview?.html).toContain('data-action="resolveConflict" data-keep="newer"');
    expect(disabledDupWebview?.html).toContain(
      '<button class="raw-open-link" data-action="openRawSkillFile">Open in Editor ↗</button>',
    );
    expect(fake.openedPreviews).toContain(
      path.resolve('/repo/.agents/skills-disabled/mattpocock/skills/dup/SKILL.md'),
    );
  });

  it('Given workspace and global skills, when promoting, demoting, and moving skills via VS Code commands, then disk state and collision confirmations behave safely', async () => {
    // Arrange
    const fs = new InMemoryFileSystem({
      '/repo/.agents/skills/grill-me/SKILL.md':
        '---\nname: grill-me\ndisable-model-invocation: true\n---\n# Repo Grill\n',
      '/repo/skills-lock.json': JSON.stringify({
        version: 2,
        skills: { 'grill-me': { source: 'mattpocock/skills' } },
      }),
      '/home/dev/.agents/skills/tdd/SKILL.md': '---\nname: tdd\n---\n# Global TDD\n',
      '/repo/.agents/skills/tdd/SKILL.md': '---\nname: tdd\n---\n# Repo TDD\n',
    });
    const service = new SkillBaseService({ fs, homeDir: '/home/dev', cwd: '/repo' });
    const fake = createFakeVsCodeHost(['/repo']);
    const ext = activateSkillBaseExtension(fake.host, service);
    await ext.refresh();

    const tp = fake.getTreeProvider()!;
    const groups = await tp.getChildren();
    const mpGroup = groups.find((g) => g.kind === 'group' && g.groupKey === 'mattpocock/skills')!;
    const mpChildren = await tp.getChildren(mpGroup);
    const grillNode = mpChildren.find((c) => c.kind === 'skill' && c.skill.name === 'grill-me')!;

    const unassignedGroup = groups.find((g) => g.kind === 'group' && g.groupKey === 'unassigned')!;
    const unassignedChildren = await tp.getChildren(unassignedGroup);
    const repoTddNode = unassignedChildren.find(
      (c) => c.kind === 'skill' && c.skill.name === 'tdd' && c.skill.scopeLabel === 'workspace',
    )!;

    // Act — 1. Move grill-me from workspace -> global via Move to Scope…
    fake.quickPickQueue.push('global');
    await fake.runCommand('skillbase.moveSkill', grillNode);

    // Act — 2. Move repo tdd -> global (triggers collision modal; confirm Replace & Move)
    fake.quickPickQueue.push('global');
    fake.modalQueue.push('Replace & Move');
    await fake.runCommand('skillbase.moveSkill', repoTddNode);

    // Act — 3. Move grill-me back from global -> workspace
    const updatedGroups = await tp.getChildren();
    const updatedMp = updatedGroups.find(
      (g) => g.kind === 'group' && g.groupKey === 'mattpocock/skills',
    )!;
    const updatedGrill = (await tp.getChildren(updatedMp)).find(
      (c) => c.kind === 'skill' && c.skill.name === 'grill-me',
    )!;
    fake.quickPickQueue.push('workspace');
    await fake.runCommand('skillbase.moveSkill', updatedGrill);

    ext.dispose();

    // Assert
    expect(await fs.exists('/repo/.agents/skills/grill-me/SKILL.md')).toBe(true);
    expect(await fs.exists('/home/dev/.agents/skills/grill-me/SKILL.md')).toBe(false);
    expect(await fs.readFile('/home/dev/.agents/skills/tdd/SKILL.md')).toContain('# Repo TDD');
    expect(await fs.exists('/repo/.agents/skills/tdd/SKILL.md')).toBe(false);
    expect(fake.infoMessages.some((m) => m.includes('Moved "grill-me" to global'))).toBe(true);
    expect(fake.infoMessages.some((m) => m.includes('Moved "grill-me" to workspace'))).toBe(true);
  });

  it('Given skills and namespace groups, when running moveSkill and moveGroup via VS Code QuickPick, then selected scopes receive the moved skills', async () => {
    // Arrange
    const fs = new InMemoryFileSystem({
      '/repo/.agents/skills/grill-me/SKILL.md': '---\nname: grill-me\n---\n# Grill\n',
      '/repo/.agents/skills/to-spec/SKILL.md': '---\nname: to-spec\n---\n# Spec\n',
      '/repo/skills-lock.json': JSON.stringify({
        version: 2,
        skills: {
          'grill-me': { source: 'mattpocock/skills' },
          'to-spec': { source: 'mattpocock/skills' },
        },
      }),
    });
    const service = new SkillBaseService({ fs, homeDir: '/home/dev', cwd: '/repo' });
    const fake = createFakeVsCodeHost(['/repo']);
    const ext = activateSkillBaseExtension(fake.host, service);
    await ext.refresh();

    const tp = fake.getTreeProvider()!;
    const groups = await tp.getChildren();
    const mpGroup = groups.find((g) => g.kind === 'group' && g.groupKey === 'mattpocock/skills')!;
    const mpChildren = await tp.getChildren(mpGroup);
    const grillNode = mpChildren.find((c) => c.kind === 'skill' && c.skill.name === 'grill-me')!;

    // Act — moveSkill via QuickPick -> global
    fake.quickPickQueue.push('global');
    await fake.runCommand('skillbase.moveSkill', grillNode);

    // Act — moveGroup via QuickPick -> global (remaining to-spec)
    fake.quickPickQueue.push('global');
    await fake.runCommand('skillbase.moveGroup', mpGroup);

    ext.dispose();

    // Assert
    expect(await fs.exists('/home/dev/.agents/skills/grill-me/SKILL.md')).toBe(true);
    expect(await fs.exists('/home/dev/.agents/skills/to-spec/SKILL.md')).toBe(true);
    expect(await fs.exists('/repo/.agents/skills/to-spec/SKILL.md')).toBe(false);
  });

  it('Given multiple nested scopes and a colliding namespace move, when demoting or moving groups in VS Code, then QuickPick disambiguates nested targets and collision modal confirms replacement', async () => {
    // Arrange
    const fs = new InMemoryFileSystem({
      '/repo/.agents/skills/grill-me/SKILL.md': '---\nname: grill-me\n---\n# Repo Grill\n',
      '/repo/skills-lock.json': JSON.stringify({
        version: 2,
        skills: { 'grill-me': { source: 'mattpocock/skills' } },
      }),
      '/home/dev/.agents/skills/grill-me/SKILL.md': '---\nname: grill-me\n---\n# Global Grill\n',
      '/repo/packages/a/.agents/skills/s1/SKILL.md': '---\nname: s1\n---\n',
      '/repo/packages/b/.agents/skills/s2/SKILL.md': '---\nname: s2\n---\n',
    });
    const service = new SkillBaseService({ fs, homeDir: '/home/dev', cwd: '/repo' });
    const fake = createFakeVsCodeHost(['/repo']);
    const ext = activateSkillBaseExtension(fake.host, service);
    await ext.refresh();

    const tp = fake.getTreeProvider()!;
    const groups = await tp.getChildren();
    const mpGroup = groups.find((g) => g.kind === 'group' && g.groupKey === 'mattpocock/skills')!;
    const mpChildren = await tp.getChildren(mpGroup);
    const grillNode = mpChildren.find((c) => c.kind === 'skill' && c.skill.name === 'grill-me')!;

    // Act — 1. Move grill-me from workspace -> nested:packages/a via QuickPick
    fake.quickPickQueue.push('nested:packages/a');
    await fake.runCommand('skillbase.moveSkill', grillNode);

    // Act — 2. Move mattpocock/skills group to global (collides with global grill-me -> Replace & Move)
    fake.quickPickQueue.push('global');
    fake.modalQueue.push('Replace & Move');
    await fake.runCommand('skillbase.moveGroup', mpGroup);

    // Act — 3. Switch to Scope grouping and drag-and-drop s1 from nested:packages/a -> global
    fake.quickPickQueue.push('Scope');
    await fake.runCommand('skillbase.pickGroupMode');
    const scopeGroups = await tp.getChildren();
    const globalGroup = scopeGroups.find((g) => g.kind === 'group' && g.groupKey === 'global')!;
    const nestedAGroup = scopeGroups.find(
      (g) => g.kind === 'group' && g.groupKey === 'nested:packages/a',
    )!;
    const s1Node = (await tp.getChildren(nestedAGroup)).find(
      (c) => c.kind === 'skill' && c.skill.name === 's1',
    )!;
    const dnd = fake.getTreeDragAndDrop();
    if (dnd?.handleDrag && dnd.handleDrop) {
      const payload = dnd.handleDrag([s1Node]);
      if (payload !== undefined) {
        await dnd.handleDrop(globalGroup, payload);
      }
    }

    ext.dispose();

    // Assert
    expect(await fs.readFile('/home/dev/.agents/skills/grill-me/SKILL.md')).toContain(
      '# Repo Grill',
    );
    expect(await fs.exists('/repo/packages/a/.agents/skills/grill-me/SKILL.md')).toBe(false);
    expect(await fs.exists('/home/dev/.agents/skills/s1/SKILL.md')).toBe(true);
  });
});
