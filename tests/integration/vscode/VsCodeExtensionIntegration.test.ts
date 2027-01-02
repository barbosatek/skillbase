import { watch as fsWatch, type FSWatcher } from 'node:fs';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import {
  computeNamespaceGraphHash,
  computeSkillContentHash,
  NodeFileSystem,
  SkillBaseService,
} from '@skillbase/core';
import {
  activateSkillBaseExtension,
  type FileSystemWatcherHandle,
  type StatusBarHandle,
  type VsCodeHost,
} from '@skillbase/vscode';

const tempDirs: string[] = [];

async function createTempDir(prefix: string): Promise<string> {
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

function createRealWatchedVsCodeHost(
  workspaceRoot: string,
  options: { readonly config?: Record<string, unknown> } = {},
) {
  const config = new Map<string, unknown>(
    Object.entries(options.config ?? { autoInstallCompanionSkill: false }),
  );
  const commands = new Map<string, (...args: unknown[]) => unknown>();
  const statusBar = { text: '', tooltip: '', warning: false };
  const activeFsWatchers: FSWatcher[] = [];
  const workspaceState = new Map<string, unknown>();
  const quickPickQueue: Array<string | undefined> = [];
  const quickPickCalls: Array<{ readonly items: readonly string[]; readonly placeHolder: string }> =
    [];
  const modalQueue: Array<string | undefined> = [];
  const openedFiles: string[] = [];
  const infoMessages: string[] = [];
  const panelHtmlById = new Map<string, string>();
  const panelHtmlAssignCountById = new Map<string, number>();
  const panelPostedMessagesById = new Map<string, unknown[]>();
  const panelOnMessageById = new Map<string, (msg: unknown) => Promise<void> | void>();
  const checkboxListenersByView = new Map<
    string,
    Set<(changes: readonly { readonly node: unknown; readonly checked: boolean }[]) => void>
  >();
  const dndByView = new Map<
    string,
    {
      handleDrag?: (sources: readonly unknown[]) => string | undefined;
      handleDrop?: (target: unknown, payload: string) => Promise<void> | void;
    }
  >();
  let viewDescription: string | undefined;

  const host: VsCodeHost = {
    getWorkspaceRoots: () => [workspaceRoot],
    registerTreeDataProvider: (_viewId, _provider, options) => {
      const listeners = new Set<
        (changes: readonly { readonly node: unknown; readonly checked: boolean }[]) => void
      >();
      checkboxListenersByView.set(_viewId, listeners);
      if (options?.dragAndDrop !== undefined) {
        dndByView.set(
          _viewId,
          options.dragAndDrop as unknown as {
            handleDrag?: (sources: readonly unknown[]) => string | undefined;
            handleDrop?: (target: unknown, payload: string) => Promise<void> | void;
          },
        );
      }
      return {
        setDescription: (desc) => {
          if (_viewId === 'skillbase.skillsView') {
            viewDescription = desc;
          }
        },
        setBadge: () => {},
        onDidChangeCheckboxState: (listener) => {
          const wrapped = listener as (
            changes: readonly { readonly node: unknown; readonly checked: boolean }[],
          ) => void;
          listeners.add(wrapped);
          return { dispose: () => listeners.delete(wrapped) };
        },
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
      return { dispose: () => commands.delete(id) };
    },
    createStatusBarItem: (): StatusBarHandle => ({
      setText: (text) => {
        statusBar.text = text;
      },
      setTooltip: (tooltip) => {
        statusBar.tooltip = tooltip;
      },
      setWarning: (warning) => {
        statusBar.warning = warning;
      },
      show: () => {},
      dispose: () => {},
    }),
    createFileSystemWatcher: (globPattern): FileSystemWatcherHandle => {
      const listeners = new Set<() => void>();
      let nativeWatcher: FSWatcher | null = null;
      if (globPattern.includes('.agents/skills/**')) {
        nativeWatcher = fsWatch(path.join(workspaceRoot, '.agents'), { recursive: true }, () => {
          for (const fn of listeners) fn();
        });
        activeFsWatchers.push(nativeWatcher);
      }
      return {
        onDidCreate: (fn) => {
          listeners.add(fn);
          return { dispose: () => listeners.delete(fn) };
        },
        onDidChange: (fn) => {
          listeners.add(fn);
          return { dispose: () => listeners.delete(fn) };
        },
        onDidDelete: (fn) => {
          listeners.add(fn);
          return { dispose: () => listeners.delete(fn) };
        },
        dispose: () => {
          nativeWatcher?.close();
          listeners.clear();
        },
      };
    },
    onDidChangeWorkspaceFolders: () => ({ dispose: () => {} }),
    openFile: async (filePath) => {
      openedFiles.push(filePath);
    },
    openMarkdownPreview: async () => {},
    openVirtualMarkdownPreview: async () => {},
    openWebviewPanel: (panelId, _title, html, onMessage) => {
      panelHtmlById.set(panelId, html);
      panelHtmlAssignCountById.set(panelId, 1);
      panelPostedMessagesById.set(panelId, []);
      panelOnMessageById.set(panelId, onMessage);
      return {
        update: (_nextTitle, nextHtml) => {
          panelHtmlById.set(panelId, nextHtml);
          panelHtmlAssignCountById.set(panelId, (panelHtmlAssignCountById.get(panelId) ?? 0) + 1);
        },
        reveal: () => {},
        postMessage: async (msg) => {
          const list = panelPostedMessagesById.get(panelId);
          if (list !== undefined) {
            list.push(msg);
          }
        },
        onDidDispose: () => ({ dispose: () => {} }),
        dispose: () => {
          panelHtmlById.delete(panelId);
          panelOnMessageById.delete(panelId);
        },
      };
    },
    readTextFile: async (filePath) => {
      try {
        return await fs.readFile(filePath, 'utf8');
      } catch {
        return undefined;
      }
    },
    writeClipboard: async () => {},
    showInputBox: async () => undefined,
    showQuickPick: async (items, opts) => {
      quickPickCalls.push({ items: [...items], placeHolder: opts.placeHolder });
      return quickPickQueue.shift();
    },
    showMultiQuickPick: async () => undefined,
    showWarningModal: async () => modalQueue.shift(),
    trashEntry: async (targetPath, info) => {
      await fs.rm(targetPath, { recursive: !info.isSymbolicLink, force: true });
    },
    showInformationMessage: (msg) => {
      infoMessages.push(msg);
    },
    showWarningMessage: () => {},
    showErrorMessage: () => {},
  };

  return {
    host,
    commands,
    statusBar,
    workspaceState,
    quickPickQueue,
    quickPickCalls,
    modalQueue,
    openedFiles,
    infoMessages,
    panelHtmlById,
    panelHtmlAssignCountById,
    panelPostedMessagesById,
    panelOnMessageById,
    checkboxListenersByView,
    dndByView,
    getViewDescription: () => viewDescription,
  };
}

describe('VS Code extension integration (real filesystem + live watcher)', () => {
  it('Given a real workspace on disk, when external tools add or move skills, then the live watcher refreshes the Tree View and Status Bar automatically', async () => {
    // Arrange
    const root = await createTempDir('skillbase-vscode-int-');
    const homeDir = path.join(root, 'home');
    const repoDir = path.join(root, 'repo');

    await fs.mkdir(path.join(repoDir, '.agents', 'skills', 'tdd'), { recursive: true });
    await fs.writeFile(
      path.join(repoDir, '.agents', 'skills', 'tdd', 'SKILL.md'),
      '---\nname: tdd\n---\n',
    );
    await fs.writeFile(
      path.join(repoDir, 'skills-lock.json'),
      JSON.stringify({ skills: { tdd: { source: 'mattpocock/skills' } } }),
    );

    const service = new SkillBaseService({ fs: new NodeFileSystem(), homeDir, cwd: repoDir });
    const watched = createRealWatchedVsCodeHost(repoDir);
    const ext = activateSkillBaseExtension(watched.host, service, { debounceMs: 50 });
    await ext.refresh();

    expect(watched.statusBar.text).toBe('$(extensions) Skills: 1 active');

    // Act: external tool (like npx skills or CLI) adds a second skill on disk
    await fs.mkdir(path.join(repoDir, '.agents', 'skills', 'grilling'), { recursive: true });
    await fs.writeFile(
      path.join(repoDir, '.agents', 'skills', 'grilling', 'SKILL.md'),
      '---\nname: grilling\n---\n',
    );

    // Wait for debounced fs.watch refresh
    await new Promise((resolve) => setTimeout(resolve, 250));

    // Assert
    expect(watched.statusBar.text).toBe('$(extensions) Skills: 2 active');
    expect(ext.treeProvider.getSnapshot().skills.map((s) => s.name)).toEqual(['grilling', 'tdd']);

    ext.dispose();
  });

  it('Given real SKILL.md files with mixed invocation modes on disk, when filtering and toggling a group in VS Code, then persistence, badges, Status Bar invariance, and disk moves hold', async () => {
    // Arrange
    const root = await createTempDir('skillbase-vscode-inv-int-');
    const homeDir = path.join(root, 'home');
    const repoDir = path.join(root, 'repo');

    await fs.mkdir(path.join(repoDir, '.agents', 'skills', 'grill-me'), { recursive: true });
    await fs.writeFile(
      path.join(repoDir, '.agents', 'skills', 'grill-me', 'SKILL.md'),
      '---\nname: grill-me\ndisable-model-invocation: true\n---\n',
    );
    await fs.mkdir(path.join(repoDir, '.agents', 'skills', 'tdd'), { recursive: true });
    await fs.writeFile(
      path.join(repoDir, '.agents', 'skills', 'tdd', 'SKILL.md'),
      '---\nname: tdd\n---\n',
    );
    await fs.writeFile(
      path.join(repoDir, 'skills-lock.json'),
      JSON.stringify({
        skills: {
          'grill-me': { source: 'mattpocock/skills' },
          tdd: { source: 'mattpocock/skills' },
        },
      }),
    );

    const service = new SkillBaseService({ fs: new NodeFileSystem(), homeDir, cwd: repoDir });
    const watched = createRealWatchedVsCodeHost(repoDir);
    const ext = activateSkillBaseExtension(watched.host, service, { debounceMs: 50 });
    await ext.refresh();

    // Act
    watched.quickPickQueue.push('User-only (manual slash commands)');
    await watched.commands.get('skillbase.filterInvocation')?.();
    const groups = await ext.treeProvider.getChildren();
    const mpGroup = groups[0]!;
    const children = await ext.treeProvider.getChildren(mpGroup);
    const grillItem = ext.treeProvider.getTreeItem(children[0]!);
    await watched.commands.get('skillbase.disableGroup')?.(mpGroup);

    const grillDisabledOnDisk = await fs
      .access(
        path.join(
          repoDir,
          '.agents',
          'skills-disabled',
          'mattpocock',
          'skills',
          'grill-me',
          'SKILL.md',
        ),
      )
      .then(() => true)
      .catch(() => false);
    const tddActiveOnDisk = await fs
      .access(path.join(repoDir, '.agents', 'skills', 'tdd', 'SKILL.md'))
      .then(() => true)
      .catch(() => false);

    ext.dispose();

    // Assert
    expect(watched.getViewDescription()).toBe('Filter: User-only');
    expect(watched.workspaceState.get('skillbase.invocationFilter')).toBe('user-only');
    expect(children).toHaveLength(1);
    expect(grillItem.description).toBe('workspace');
    expect(grillItem.tooltip).toContain('Install scope: workspace');
    expect(grillItem.tooltip).toContain('Invocation: Manual (/slash only)');
    expect(grillDisabledOnDisk).toBe(true);
    expect(tddActiveOnDisk).toBe(true);
    expect(watched.statusBar.text).toBe('$(extensions) Skills: 1 active');
  });

  it('Given real skills on disk, when deleting a filtered namespace group via VS Code command, then disk files and lockfile are updated and Status Bar refreshes', async () => {
    // Arrange
    const root = await createTempDir('skillbase-vscode-del-int-');
    const homeDir = path.join(root, 'home');
    const repoDir = path.join(root, 'repo');

    await fs.mkdir(path.join(repoDir, '.agents', 'skills', 'grill-me'), { recursive: true });
    await fs.writeFile(
      path.join(repoDir, '.agents', 'skills', 'grill-me', 'SKILL.md'),
      '---\nname: grill-me\ndisable-model-invocation: true\n---\n',
    );
    await fs.mkdir(path.join(repoDir, '.agents', 'skills', 'tdd'), { recursive: true });
    await fs.writeFile(
      path.join(repoDir, '.agents', 'skills', 'tdd', 'SKILL.md'),
      '---\nname: tdd\n---\n',
    );
    await fs.writeFile(
      path.join(repoDir, 'skills-lock.json'),
      JSON.stringify({
        skills: {
          'grill-me': { source: 'mattpocock/skills' },
          tdd: { source: 'mattpocock/skills' },
        },
      }),
    );

    const watched = createRealWatchedVsCodeHost(repoDir);
    const service = new SkillBaseService({
      fs: new NodeFileSystem(),
      homeDir,
      cwd: repoDir,
      deleteEntry: (targetPath, info) => watched.host.trashEntry(targetPath, info),
    });
    const ext = activateSkillBaseExtension(watched.host, service, { debounceMs: 50 });
    await ext.refresh();

    // Act
    watched.quickPickQueue.push('User-only (manual slash commands)');
    await watched.commands.get('skillbase.filterInvocation')?.();
    const mpGroup = (await ext.treeProvider.getChildren())[0]!;
    watched.modalQueue.push('Delete 1 filtered');
    await watched.commands.get('skillbase.deleteGroup')?.(mpGroup);

    const grillExists = await fs
      .access(path.join(repoDir, '.agents', 'skills', 'grill-me'))
      .then(() => true)
      .catch(() => false);
    const tddExists = await fs
      .access(path.join(repoDir, '.agents', 'skills', 'tdd', 'SKILL.md'))
      .then(() => true)
      .catch(() => false);
    const lockContent = JSON.parse(
      await fs.readFile(path.join(repoDir, 'skills-lock.json'), 'utf8'),
    ) as { skills: Record<string, unknown> };

    ext.dispose();

    // Assert
    expect(grillExists).toBe(false);
    expect(tddExists).toBe(true);
    expect(Object.keys(lockContent.skills)).toEqual(['tdd']);
    expect(watched.statusBar.text).toBe('$(extensions) Skills: 1 active');
  });

  it('Given a real workspace on disk, when skillbase-explanations.json is written externally, then the live watcher refreshes skill explanations automatically', async () => {
    // Arrange
    const root = await createTempDir('skillbase-vscode-exp-int-');
    const homeDir = path.join(root, 'home');
    const repoDir = path.join(root, 'repo');

    const skillMd = '---\nname: grill-me\n---\n';
    await fs.mkdir(path.join(repoDir, '.agents', 'skills', 'grill-me'), { recursive: true });
    await fs.writeFile(path.join(repoDir, '.agents', 'skills', 'grill-me', 'SKILL.md'), skillMd);

    const service = new SkillBaseService({ fs: new NodeFileSystem(), homeDir, cwd: repoDir });
    const watched = createRealWatchedVsCodeHost(repoDir);
    const ext = activateSkillBaseExtension(watched.host, service, { debounceMs: 50 });
    await ext.refresh();
    expect(ext.treeProvider.getSnapshot().skills[0]?.explanationStatus).toBe('missing');

    // Act: companion skill writes skillbase-explanations.json on disk
    await fs.writeFile(
      path.join(repoDir, '.agents', 'skillbase-explanations.json'),
      JSON.stringify({
        schemaVersion: 2,
        skills: {
          'unassigned/grill-me': {
            summary: 'Runs a structured interview.',
            docsRead: [{ path: 'GLOSSARY.md', purpose: 'Loads canonical terms.' }],
            docsWritten: [],
            taskGroup: 'Planning',
            platformLimits: [],
            differences: [],
            examples: ['/grill-me'],
            contentHash: computeSkillContentHash(skillMd, null),
            updatedAt: '2026-12-27T00:00:00Z',
          },
        },
        namespaces: {},
      }),
    );

    await new Promise((resolve) => setTimeout(resolve, 250));
    const refreshedSkill = ext.treeProvider.getSnapshot().skills[0];
    ext.dispose();

    // Assert
    expect(refreshedSkill?.explanationStatus).toBe('fresh');
    expect(refreshedSkill?.explanation?.summary).toBe('Runs a structured interview.');
  });

  it('Given a clean home directory and default autoInstallCompanionSkill enabled, when VS Code extension activates, then skillbase-setup installs automatically on disk', async () => {
    // Arrange
    const root = await createTempDir('skillbase-vscode-auto-install-');
    const homeDir = path.join(root, 'home');
    const repoDir = path.join(root, 'repo');
    await fs.mkdir(path.join(repoDir, '.agents', 'skills'), { recursive: true });

    const service = new SkillBaseService({ fs: new NodeFileSystem(), homeDir, cwd: repoDir });
    const watched = createRealWatchedVsCodeHost(repoDir, { config: {} });

    // Act
    const ext = activateSkillBaseExtension(watched.host, service, { debounceMs: 50 });
    await new Promise((resolve) => setTimeout(resolve, 150));

    const setupPath = path.join(homeDir, '.agents', 'skills', 'skillbase-setup', 'SKILL.md');
    const setupExists = await fs
      .access(setupPath)
      .then(() => true)
      .catch(() => false);
    const discoveredNames = ext.treeProvider.getSnapshot().skills.map((s) => s.name);
    ext.dispose();

    // Assert
    expect(setupExists).toBe(true);
    expect(discoveredNames).toContain('skillbase-setup');
  });

  it('Given real skills and an empty skill set on disk, when toggling a native checkbox, dragging a skill onto the set, and refreshing an open Inspector WebviewPanel, then disk state and live panel HTML stay in sync', async () => {
    // Arrange
    const root = await createTempDir('skillbase-vscode-proposala-int-');
    const homeDir = path.join(root, 'home');
    const repoDir = path.join(root, 'repo');

    await fs.mkdir(path.join(repoDir, '.agents', 'skills', 'grill-me'), { recursive: true });
    await fs.writeFile(
      path.join(repoDir, '.agents', 'skills', 'grill-me', 'SKILL.md'),
      '---\nname: grill-me\ndisable-model-invocation: true\n---\n# Grill Me Real Disk\n',
    );
    await fs.writeFile(
      path.join(repoDir, '.agents', 'skillbase.json'),
      JSON.stringify({
        schemaVersion: 2,
        namespaces: {},
        activeProvenance: {},
        sets: { planning: [] },
      }),
    );

    const service = new SkillBaseService({ fs: new NodeFileSystem(), homeDir, cwd: repoDir });
    const watched = createRealWatchedVsCodeHost(repoDir);
    const ext = activateSkillBaseExtension(watched.host, service, { debounceMs: 50 });
    await ext.refresh();

    const groups = await ext.treeProvider.getChildren();
    const grillNode = (await ext.treeProvider.getChildren(groups[0]!))[0]!;
    const setRoots = await ext.setsTreeProvider.getChildren();
    const planningSetNode = setRoots[0]!;

    // Act — 1. Open Inspector WebviewPanel (reads real SKILL.md from disk)
    await watched.commands.get('skillbase.openSkillFile')?.(grillNode);
    const grillScopeId = grillNode.kind === 'skill' ? grillNode.skill.scopeId : '';
    const initialHtml = watched.panelHtmlById.get(`skill:${grillScopeId}:grill-me`) ?? '';

    // Act — 2. Drag grill-me onto planning set -> writes skillbase.json on real disk
    const payload = watched.dndByView.get('skillbase.skillsView')?.handleDrag?.([grillNode]);
    await watched.dndByView.get('skillbase.setsView')?.handleDrop?.(planningSetNode, payload!);

    // Act — 3. Uncheck native checkbox on grill-me -> moves folder to skills-disabled on disk and live-updates Inspector HTML!
    for (const listener of watched.checkboxListenersByView.get('skillbase.skillsView') ?? []) {
      await listener([{ node: grillNode, checked: false }]);
    }

    const updatedHtml = watched.panelHtmlById.get(`skill:${grillScopeId}:grill-me`) ?? '';
    const manifestOnDisk = JSON.parse(
      await fs.readFile(path.join(repoDir, '.agents', 'skillbase.json'), 'utf8'),
    ) as { sets: Record<string, string[]> };
    const disabledOnDisk = await fs
      .access(
        path.join(repoDir, '.agents', 'skills-disabled', 'unassigned', 'grill-me', 'SKILL.md'),
      )
      .then(() => true)
      .catch(() => false);

    ext.dispose();

    // Assert
    expect(initialHtml).toContain('# Grill Me Real Disk');
    expect(manifestOnDisk.sets.planning).toEqual(['unassigned/grill-me']);
    expect(disabledOnDisk).toBe(true);
    expect(updatedHtml).toContain('disabled');
    expect(updatedHtml).toContain('Sets:');
    expect(updatedHtml).toContain('planning');
  });

  it('Given real skillbase-graphs.json on disk, when opening Namespace Guides across three namespaces, then unified Learn Hub renders workflows with journeys, Skills Directory for graph-only, and /skillbase-setup banner when no graph exists', async () => {
    // Arrange
    const root = await createTempDir('skillbase-vscode-learn-int-');
    const homeDir = path.join(root, 'home');
    const repoDir = path.join(root, 'repo');

    const grillMd = '---\nname: grill-me\ndisable-model-invocation: true\n---\n# Grill Me\n';
    const tddMd = '---\nname: tdd\n---\n# TDD\n';
    const graphOnlyMd = '---\nname: map-skill\n---\n# Map Skill\n';
    const plainMd = '---\nname: plain-skill\n---\n# Plain Skill\n';

    await fs.mkdir(path.join(repoDir, '.agents', 'skills', 'grill-me'), { recursive: true });
    await fs.mkdir(path.join(repoDir, '.agents', 'skills', 'tdd'), { recursive: true });
    await fs.mkdir(path.join(repoDir, '.agents', 'skills', 'map-skill'), { recursive: true });
    await fs.mkdir(path.join(repoDir, '.agents', 'skills', 'plain-skill'), { recursive: true });

    await fs.writeFile(path.join(repoDir, '.agents', 'skills', 'grill-me', 'SKILL.md'), grillMd);
    await fs.writeFile(path.join(repoDir, '.agents', 'skills', 'tdd', 'SKILL.md'), tddMd);
    await fs.writeFile(
      path.join(repoDir, '.agents', 'skills', 'map-skill', 'SKILL.md'),
      graphOnlyMd,
    );
    await fs.writeFile(path.join(repoDir, '.agents', 'skills', 'plain-skill', 'SKILL.md'), plainMd);

    await fs.writeFile(
      path.join(repoDir, 'skills-lock.json'),
      JSON.stringify({
        skills: {
          'grill-me': { source: 'mattpocock/skills' },
          tdd: { source: 'mattpocock/skills' },
          'map-skill': { source: 'acme/graph-only' },
          'plain-skill': { source: 'acme/no-graph' },
        },
      }),
    );

    const mpHash = computeNamespaceGraphHash([
      { name: 'grill-me', contentHash: computeSkillContentHash(grillMd, null) },
      { name: 'tdd', contentHash: computeSkillContentHash(tddMd, null) },
    ]);
    const graphOnlyHash = computeNamespaceGraphHash([
      { name: 'map-skill', contentHash: computeSkillContentHash(graphOnlyMd, null) },
    ]);

    await fs.writeFile(
      path.join(repoDir, '.agents', 'skillbase-graphs.json'),
      JSON.stringify({
        schemaVersion: 1,
        namespaces: {
          'mattpocock/skills': {
            namespace: 'mattpocock/skills',
            authorDisplayName: 'Matt Pocock',
            mentalModel: {
              headline: 'Spine + helpers',
              summary: 'Structured delivery.',
              routerSkill: 'grill-me',
              setupSkill: null,
              principles: ['Plan before coding.'],
            },
            layers: [
              { id: 'spine', label: 'Spine', band: 'spine', color: '#4ec9b0' },
              { id: 'helpers', label: 'Helpers', band: 'bottom', color: '#e5c07b' },
            ],
            nodes: [
              { id: 'grill-me', layer: 'spine', order: 0, role: 'Discovery interview' },
              { id: 'tdd', layer: 'helpers', order: 0, role: 'Red-green loop' },
            ],
            edges: [
              {
                from: 'grill-me',
                to: 'tdd',
                kind: 'invokes',
                label: 'tests behavior',
                evidence: 'Verified on disk.',
              },
            ],
            journeys: [
              {
                id: 'ship-feature',
                title: 'Idea -> Ship',
                category: 'Delivery',
                userPrompt: 'Ship a well-tested feature from an idea.',
                tagline: 'Clarify first, then build with TDD.',
                steps: [
                  {
                    node: 'grill-me',
                    invokes: ['tdd'],
                    note: 'Interview and align on test seams.',
                    prompt: '/grill-me billing checkout',
                  },
                ],
              },
            ],
            sourceHash: mpHash,
            updatedAt: '2026-12-30T00:00:00.000Z',
          },
          'acme/graph-only': {
            namespace: 'acme/graph-only',
            authorDisplayName: 'Acme Graph Only',
            mentalModel: {
              headline: 'Graph without journeys',
              summary: 'Nodes only.',
              routerSkill: null,
              setupSkill: null,
              principles: [],
            },
            layers: [{ id: 'spine', label: 'Spine', band: 'spine', color: '#4ec9b0' }],
            nodes: [{ id: 'map-skill', layer: 'spine', order: 0, role: 'Mapper' }],
            edges: [],
            journeys: [],
            sourceHash: graphOnlyHash,
            updatedAt: '2026-12-30T00:00:00.000Z',
          },
        },
      }),
    );

    const service = new SkillBaseService({ fs: new NodeFileSystem(), homeDir, cwd: repoDir });
    const watched = createRealWatchedVsCodeHost(repoDir);
    const ext = activateSkillBaseExtension(watched.host, service, { debounceMs: 50 });
    await ext.refresh();

    const groups = await ext.treeProvider.getChildren();
    const mpGroup = groups.find((g) => g.kind === 'group' && g.label === 'mattpocock/skills')!;
    const graphOnlyGroup = groups.find((g) => g.kind === 'group' && g.label === 'acme/graph-only')!;
    const noGraphGroup = groups.find((g) => g.kind === 'group' && g.label === 'acme/no-graph')!;

    // Act
    await watched.commands.get('skillbase.viewNamespaceGuide')?.(mpGroup);
    await watched.commands.get('skillbase.viewNamespaceGuide')?.(graphOnlyGroup);
    await watched.commands.get('skillbase.viewNamespaceGuide')?.(noGraphGroup);

    const learnHtml = watched.panelHtmlById.get('namespace:mattpocock/skills') ?? '';
    const graphHtml = watched.panelHtmlById.get('namespace:acme/graph-only') ?? '';
    const skillsHtml = watched.panelHtmlById.get('namespace:acme/no-graph') ?? '';

    ext.dispose();

    // Assert: unified Learn hub renders workflows when present, Skills Directory for graph-only, and setup banner for missing graph without segmented tabs
    expect(learnHtml).not.toContain('data-ns-seg=');
    expect(learnHtml).toContain('Idea → Ship');
    expect(learnHtml).toContain('Ship a well-tested feature from an idea.');
    expect(learnHtml).toContain('Skills Directory');

    expect(graphHtml).not.toContain('data-ns-seg=');
    expect(graphHtml).toContain('Skills Directory');
    expect(graphHtml).toContain('data-open-skill-graph="map-skill"');

    expect(skillsHtml).not.toContain('data-ns-seg=');
    expect(skillsHtml).toContain('Skills Directory');
    expect(skillsHtml).toContain('/skillbase-setup acme/no-graph');
  });

  it('Given real workspace skills including a conflicted skill on disk, when toggling a normal skill from an open Namespace Guide Hub row and clicking a Conflict status dot, then the normal skill moves to skills-disabled on disk while the Conflict dot opens Skill Inspector without modifying either directory', async () => {
    // Arrange
    const root = await createTempDir('skillbase-vscode-skills-dir-int-');
    const homeDir = path.join(root, 'home');
    const repoDir = path.join(root, 'repo');

    const grillMd = '---\nname: grill-me\ndisable-model-invocation: true\n---\n# Grill Me\n';
    const dupActiveMd = '---\nname: dup\n---\n# Dup Active Copy\n';
    const dupDisabledMd = '---\nname: dup\n---\n# Dup Disabled Copy\n';

    await fs.mkdir(path.join(repoDir, '.agents', 'skills', 'grill-me'), { recursive: true });
    await fs.mkdir(path.join(repoDir, '.agents', 'skills', 'dup'), { recursive: true });
    await fs.mkdir(
      path.join(repoDir, '.agents', 'skills-disabled', 'mattpocock', 'skills', 'dup'),
      { recursive: true },
    );
    await fs.writeFile(path.join(repoDir, '.agents', 'skills', 'grill-me', 'SKILL.md'), grillMd);
    await fs.writeFile(path.join(repoDir, '.agents', 'skills', 'dup', 'SKILL.md'), dupActiveMd);
    await fs.writeFile(
      path.join(repoDir, '.agents', 'skills-disabled', 'mattpocock', 'skills', 'dup', 'SKILL.md'),
      dupDisabledMd,
    );
    await fs.writeFile(
      path.join(repoDir, 'skills-lock.json'),
      JSON.stringify({
        skills: {
          'grill-me': { source: 'mattpocock/skills' },
          dup: { source: 'mattpocock/skills' },
        },
      }),
    );

    const mpHash = computeNamespaceGraphHash([
      { name: 'grill-me', contentHash: computeSkillContentHash(grillMd, null) },
      { name: 'dup', contentHash: computeSkillContentHash(dupActiveMd, null) },
    ]);
    await fs.writeFile(
      path.join(repoDir, '.agents', 'skillbase-graphs.json'),
      JSON.stringify({
        schemaVersion: 1,
        namespaces: {
          'mattpocock/skills': {
            namespace: 'mattpocock/skills',
            authorDisplayName: 'Matt Pocock',
            mentalModel: {
              headline: 'Spine',
              summary: 'Structured delivery.',
              routerSkill: null,
              setupSkill: null,
              principles: [],
            },
            layers: [{ id: 'spine', label: 'Spine', band: 'spine', color: '#52a9ff' }],
            nodes: [
              { id: 'grill-me', layer: 'spine', order: 0, role: 'Discovery -> Decisions' },
              { id: 'dup', layer: 'spine', order: 1, role: 'Conflicted helper' },
            ],
            edges: [],
            journeys: [],
            sourceHash: mpHash,
            updatedAt: '2026-12-30T00:00:00.000Z',
          },
        },
      }),
    );

    const service = new SkillBaseService({ fs: new NodeFileSystem(), homeDir, cwd: repoDir });
    const watched = createRealWatchedVsCodeHost(repoDir);
    const ext = activateSkillBaseExtension(watched.host, service, { debounceMs: 50 });
    await ext.refresh();

    const groups = await ext.treeProvider.getChildren();
    const mpGroup = groups.find((g) => g.kind === 'group' && g.label === 'mattpocock/skills')!;
    await watched.commands.get('skillbase.viewNamespaceGuide')?.(mpGroup);

    const nsHtml = watched.panelHtmlById.get('namespace:mattpocock/skills') ?? '';
    const nsOnMessage = watched.panelOnMessageById.get('namespace:mattpocock/skills');
    const grillSkill = ext.treeProvider.getSnapshot().skills.find((s) => s.name === 'grill-me')!;
    const dupSkill = ext.treeProvider.getSnapshot().skills.find((s) => s.name === 'dup')!;

    // Act 1: Toggle grill-me via Namespace Guide Skills card status pill
    await nsOnMessage?.({
      type: 'toggleSkill',
      scopeId: grillSkill.scopeId,
      skillName: 'grill-me',
    });

    // Act 2: Click Conflict pill on dup -> opens Skill Inspector instead of toggling
    await nsOnMessage?.({
      type: 'openSkillInspector',
      scopeId: dupSkill.scopeId,
      skillName: 'dup',
    });

    const grillDisabledOnDisk = await fs
      .access(
        path.join(
          repoDir,
          '.agents',
          'skills-disabled',
          'mattpocock',
          'skills',
          'grill-me',
          'SKILL.md',
        ),
      )
      .then(() => true)
      .catch(() => false);
    const grillActiveOnDisk = await fs
      .access(path.join(repoDir, '.agents', 'skills', 'grill-me', 'SKILL.md'))
      .then(() => true)
      .catch(() => false);
    const dupActiveContent = await fs.readFile(
      path.join(repoDir, '.agents', 'skills', 'dup', 'SKILL.md'),
      'utf8',
    );
    const dupDisabledContent = await fs.readFile(
      path.join(repoDir, '.agents', 'skills-disabled', 'mattpocock', 'skills', 'dup', 'SKILL.md'),
      'utf8',
    );
    const dupInspectorHtml = watched.panelHtmlById.get(`skill:${dupSkill.scopeId}:dup`) ?? '';

    ext.dispose();

    // Assert
    expect(nsHtml).toContain(
      `data-action="toggleSkill" data-scope-id="${grillSkill.scopeId}" data-skill-name="grill-me"`,
    );
    expect(nsHtml).toContain(
      `class="ed-dot-btn is-conflict" data-action="openSkillInspector" data-scope-id="${dupSkill.scopeId}" data-skill-name="dup"`,
    );
    expect(grillDisabledOnDisk).toBe(true);
    expect(grillActiveOnDisk).toBe(false);
    expect(dupActiveContent).toBe(dupActiveMd);
    expect(dupDisabledContent).toBe(dupDisabledMd);
    expect(dupInspectorHtml).toContain('Same-Namespace Duplicate Conflict');
    expect(dupInspectorHtml).toContain('Conflicted helper');
  });

  it('Given an open Namespace Guide on real disk with WorkspaceWatcher active, when toggling a skill and then editing skillbase-graphs.json and skillbase-explanations.json on disk, then toggle sends incremental postMessage without replacing HTML while store edits trigger full live HTML refreshes', async () => {
    // Arrange
    const root = await createTempDir('skillbase-vscode-live-sync-int-');
    const homeDir = path.join(root, 'home');
    const repoDir = path.join(root, 'repo');

    const grillMd = '---\nname: grill-me\ndisable-model-invocation: true\n---\n# Grill Me\n';
    const tddMd = '---\nname: tdd\n---\n# TDD\n';
    await fs.mkdir(path.join(repoDir, '.agents', 'skills', 'grill-me'), { recursive: true });
    await fs.mkdir(path.join(repoDir, '.agents', 'skills', 'tdd'), { recursive: true });
    await fs.writeFile(path.join(repoDir, '.agents', 'skills', 'grill-me', 'SKILL.md'), grillMd);
    await fs.writeFile(path.join(repoDir, '.agents', 'skills', 'tdd', 'SKILL.md'), tddMd);
    await fs.writeFile(
      path.join(repoDir, 'skills-lock.json'),
      JSON.stringify({
        skills: {
          'grill-me': { source: 'mattpocock/skills' },
          tdd: { source: 'mattpocock/skills' },
        },
      }),
    );

    const mpHash = computeNamespaceGraphHash([
      { name: 'grill-me', contentHash: computeSkillContentHash(grillMd, null) },
      { name: 'tdd', contentHash: computeSkillContentHash(tddMd, null) },
    ]);
    const graphsFile = path.join(repoDir, '.agents', 'skillbase-graphs.json');
    await fs.writeFile(
      graphsFile,
      JSON.stringify({
        schemaVersion: 1,
        namespaces: {
          'mattpocock/skills': {
            namespace: 'mattpocock/skills',
            authorDisplayName: 'Matt Pocock',
            mentalModel: {
              headline: 'Initial Spine Headline',
              summary: 'Structured delivery.',
              routerSkill: 'grill-me',
              setupSkill: null,
              principles: ['Clarify first.'],
            },
            layers: [{ id: 'spine', label: 'Spine', band: 'spine', color: '#52a9ff' }],
            nodes: [
              { id: 'grill-me', layer: 'spine', order: 0, role: 'Discovery' },
              { id: 'tdd', layer: 'spine', order: 1, role: 'Red-green loop' },
            ],
            edges: [
              {
                from: 'grill-me',
                to: 'tdd',
                kind: 'invokes',
                label: 'runs TDD',
                evidence: 'Verified.',
              },
            ],
            journeys: [
              {
                id: 'ship',
                title: 'Idea -> Ship',
                category: 'Core Delivery',
                userPrompt: 'Build a feature from idea to ship.',
                tagline: 'Clarify first, then build with TDD.',
                steps: [
                  {
                    node: 'grill-me',
                    invokes: ['tdd'],
                    note: 'Clarify first.',
                    prompt: '/grill-me clarify the feature',
                  },
                ],
              },
            ],
            sourceHash: mpHash,
            updatedAt: '2026-12-30T00:00:00.000Z',
          },
        },
      }),
    );

    const service = new SkillBaseService({ fs: new NodeFileSystem(), homeDir, cwd: repoDir });
    const watched = createRealWatchedVsCodeHost(repoDir);
    const ext = activateSkillBaseExtension(watched.host, service, { debounceMs: 50 });
    await ext.refresh();

    const groups = await ext.treeProvider.getChildren();
    const mpGroup = groups.find((g) => g.kind === 'group' && g.label === 'mattpocock/skills')!;
    const nsPanelId = 'namespace:mattpocock/skills';
    await watched.commands.get('skillbase.viewNamespaceGuide')?.(mpGroup);
    expect(watched.panelHtmlAssignCountById.get(nsPanelId)).toBe(1);

    // Act 1: Toggle grill-me via sidebar checkbox -> real disk move + debounced watcher still must NOT replace HTML
    const children = await ext.treeProvider.getChildren(mpGroup);
    const grillNode = children.find((c) => c.kind === 'skill' && c.skill.name === 'grill-me')!;
    for (const listener of watched.checkboxListenersByView.get('skillbase.skillsView') ?? []) {
      await listener([{ node: grillNode, checked: false }]);
    }
    await new Promise((resolve) => setTimeout(resolve, 200));

    const grillDisabledOnDisk = await fs
      .access(
        path.join(
          repoDir,
          '.agents',
          'skills-disabled',
          'mattpocock',
          'skills',
          'grill-me',
          'SKILL.md',
        ),
      )
      .then(() => true)
      .catch(() => false);
    const assignCountAfterToggle = watched.panelHtmlAssignCountById.get(nsPanelId);
    const postedAfterToggle = [...(watched.panelPostedMessagesById.get(nsPanelId) ?? [])];

    // Act 2: Modify skillbase-graphs.json on real disk -> WorkspaceWatcher triggers full HTML re-render
    await fs.writeFile(
      graphsFile,
      JSON.stringify({
        schemaVersion: 1,
        namespaces: {
          'mattpocock/skills': {
            namespace: 'mattpocock/skills',
            authorDisplayName: 'Matt Pocock',
            mentalModel: {
              headline: 'Watched Updated Graph Headline',
              summary: 'Updated by /skillbase-setup on disk.',
              routerSkill: 'grill-me',
              setupSkill: null,
              principles: ['Clarify first.'],
            },
            layers: [{ id: 'spine', label: 'Spine', band: 'spine', color: '#52a9ff' }],
            nodes: [
              { id: 'grill-me', layer: 'spine', order: 0, role: 'Discovery' },
              { id: 'tdd', layer: 'spine', order: 1, role: 'Red-green loop' },
            ],
            edges: [
              {
                from: 'grill-me',
                to: 'tdd',
                kind: 'invokes',
                label: 'runs TDD',
                evidence: 'Verified.',
              },
            ],
            journeys: [
              {
                id: 'ship',
                title: 'Idea -> Ship Fast',
                category: 'Core Delivery',
                userPrompt: 'Build a feature fast with tests.',
                tagline: 'Clarify first, then ship fast.',
                steps: [
                  {
                    node: 'grill-me',
                    invokes: ['tdd'],
                    note: 'Clarify first.',
                    prompt: '/grill-me clarify fast',
                  },
                ],
              },
            ],
            sourceHash: mpHash,
            updatedAt: '2026-12-31T01:00:00.000Z',
          },
        },
      }),
    );
    await new Promise((resolve) => setTimeout(resolve, 250));
    const assignCountAfterGraphEdit = watched.panelHtmlAssignCountById.get(nsPanelId);
    const htmlAfterGraphEdit = watched.panelHtmlById.get(nsPanelId) ?? '';

    // Act 3: Write skillbase-explanations.json on real disk -> WorkspaceWatcher triggers full HTML re-render
    await fs.writeFile(
      path.join(repoDir, '.agents', 'skillbase-explanations.json'),
      JSON.stringify({
        schemaVersion: 2,
        skills: {
          'mattpocock/skills/grill-me': {
            summary: 'Live explanation written on disk.',
            docsRead: [],
            docsWritten: [],
            taskGroup: 'Planning',
            examples: ['/grill-me'],
            contentHash: computeSkillContentHash(grillMd, null),
            updatedAt: '2026-12-31T02:00:00.000Z',
          },
        },
        namespaces: {
          'mattpocock/skills': {
            authorDisplayName: 'Matt Pocock',
            aliases: ['mattpocock'],
            suggestedWorkflow: ['1. /grill-me'],
            updatedAt: '2026-12-31T02:00:00.000Z',
          },
        },
      }),
    );
    await new Promise((resolve) => setTimeout(resolve, 250));
    const assignCountAfterExplanationsEdit = watched.panelHtmlAssignCountById.get(nsPanelId);
    const htmlAfterExplanationsEdit = watched.panelHtmlById.get(nsPanelId) ?? '';

    ext.dispose();

    // Assert
    expect(grillDisabledOnDisk).toBe(true);
    expect(assignCountAfterToggle).toBe(1);
    expect(postedAfterToggle.length).toBeGreaterThanOrEqual(1);
    expect(postedAfterToggle[0]).toEqual({
      type: 'skillsStatusUpdated',
      namespace: 'mattpocock/skills',
      enabledCount: 1,
      totalCount: 2,
      skills: expect.arrayContaining([
        expect.objectContaining({ name: 'grill-me', status: 'disabled' }),
        expect.objectContaining({ name: 'tdd', status: 'enabled' }),
      ]),
    });

    expect(assignCountAfterGraphEdit).toBe(2);
    expect(htmlAfterGraphEdit).toContain('Watched Updated Graph Headline');
    expect(htmlAfterGraphEdit).toContain('Idea → Ship Fast');

    expect(assignCountAfterExplanationsEdit).toBe(3);
    expect(htmlAfterExplanationsEdit).toContain('Live explanation written on disk.');
  });

  it('Given real workspace .md files on disk, when opening Skill Inspector and Namespace Guide and sending openWorkspaceDoc for missing, exact, and glob patterns, then live presence renders accurately and host opens exact or QuickPick-selected real files', async () => {
    // Arrange
    const root = await createTempDir('skillbase-vscode-md-docs-int-');
    const homeDir = path.join(root, 'home');
    const repoDir = path.join(root, 'repo');

    const grillMd = '---\nname: grill-me\ndisable-model-invocation: true\n---\n# Grill Me\n';
    await fs.mkdir(path.join(repoDir, '.agents', 'skills', 'grill-me'), { recursive: true });
    await fs.mkdir(path.join(repoDir, 'docs', 'adr'), { recursive: true });
    await fs.writeFile(path.join(repoDir, '.agents', 'skills', 'grill-me', 'SKILL.md'), grillMd);
    await fs.writeFile(path.join(repoDir, 'GLOSSARY.md'), '# Glossary\n');
    await fs.writeFile(path.join(repoDir, 'docs', 'adr', '0001-core.md'), '# ADR 0001\n');
    await fs.writeFile(path.join(repoDir, 'docs', 'adr', '0002-ux.md'), '# ADR 0002\n');
    await fs.writeFile(
      path.join(repoDir, 'skills-lock.json'),
      JSON.stringify({
        skills: { 'grill-me': { source: 'mattpocock/skills' } },
      }),
    );
    await fs.writeFile(
      path.join(repoDir, '.agents', 'skillbase-explanations.json'),
      JSON.stringify({
        schemaVersion: 2,
        skills: {
          'mattpocock/skills/grill-me': {
            summary: 'Clarifies requirements against `GLOSSARY.md`.',
            docsRead: [
              { path: 'GLOSSARY.md', purpose: 'Loads canonical terms.' },
              { path: 'CONSTRAINTS.md', purpose: 'Checks hard project rules.' },
            ],
            docsWritten: [{ path: 'docs/adr/*.md', purpose: 'Records accepted ADRs.' }],
            taskGroup: 'Planning',
            contentHash: computeSkillContentHash(grillMd, null),
            updatedAt: '2026-12-31T00:00:00.000Z',
          },
        },
        namespaces: {},
      }),
    );
    const mpHash = computeNamespaceGraphHash([
      { name: 'grill-me', contentHash: computeSkillContentHash(grillMd, null) },
    ]);
    await fs.writeFile(
      path.join(repoDir, '.agents', 'skillbase-graphs.json'),
      JSON.stringify({
        schemaVersion: 1,
        namespaces: {
          'mattpocock/skills': {
            namespace: 'mattpocock/skills',
            authorDisplayName: 'Matt Pocock',
            mentalModel: {
              headline: 'Editorial flow',
              summary: 'Clarify first.',
              routerSkill: 'grill-me',
              setupSkill: null,
              principles: [],
            },
            layers: [{ id: 'spine', label: 'Spine', band: 'spine', color: '#52a9ff' }],
            nodes: [{ id: 'grill-me', layer: 'spine', order: 0, role: 'Discovery' }],
            edges: [],
            journeys: [
              {
                id: 'plan',
                title: 'Plan -> Decide',
                category: 'Planning',
                userPrompt: 'Clarify requirements before building.',
                tagline: 'Walk the decision tree.',
                steps: [
                  {
                    node: 'grill-me',
                    invokes: [],
                    note: 'Clarify first.',
                    prompt: '/grill-me plan feature',
                  },
                ],
              },
            ],
            sourceHash: mpHash,
            updatedAt: '2026-12-31T00:00:00.000Z',
          },
        },
      }),
    );

    const service = new SkillBaseService({ fs: new NodeFileSystem(), homeDir, cwd: repoDir });
    const watched = createRealWatchedVsCodeHost(repoDir);
    const ext = activateSkillBaseExtension(watched.host, service, { debounceMs: 50 });
    await ext.refresh();

    const groups = await ext.treeProvider.getChildren();
    const mpGroup = groups.find((g) => g.kind === 'group' && g.label === 'mattpocock/skills')!;
    const grillNode = (await ext.treeProvider.getChildren(mpGroup))[0]!;
    const grillSkill = ext.treeProvider.getSnapshot().skills[0]!;
    const inspectorId = `skill:${grillSkill.scopeId}:grill-me`;
    const nsId = 'namespace:mattpocock/skills';

    // Act
    await watched.commands.get('skillbase.openSkillFile')?.(grillNode);
    await watched.commands.get('skillbase.viewNamespaceGuide')?.(mpGroup);

    const inspectorHtml = watched.panelHtmlById.get(inspectorId) ?? '';
    const nsHtml = watched.panelHtmlById.get(nsId) ?? '';

    const inspectorOnMessage = watched.panelOnMessageById.get(inspectorId);
    const nsOnMessage = watched.panelOnMessageById.get(nsId);

    // Exact match from Skill Inspector
    await inspectorOnMessage?.({ type: 'openWorkspaceDoc', pattern: 'GLOSSARY.md' });
    // Missing file from Skill Inspector
    await inspectorOnMessage?.({ type: 'openWorkspaceDoc', pattern: 'CONSTRAINTS.md' });
    // Glob multi-match from Namespace Guide -> QuickPick picks second ADR
    watched.quickPickQueue.push('docs/adr/0002-ux.md');
    await nsOnMessage?.({ type: 'openWorkspaceDoc', pattern: 'docs/adr/*.md' });

    ext.dispose();

    // Assert
    expect(inspectorHtml).toContain('<code class="md-inline-code">GLOSSARY.md</code>');
    expect(inspectorHtml).toContain('data-open-md-doc="GLOSSARY.md" data-doc-present="true"');
    expect(inspectorHtml).toContain('data-open-md-doc="CONSTRAINTS.md" data-doc-present="false"');
    expect(inspectorHtml).toContain('<span class="md-doc-count">2</span>');
    expect(nsHtml).toContain(
      '"docs/adr/*.md":{"exists":true,"matches":["docs/adr/0001-core.md","docs/adr/0002-ux.md"]}',
    );
    expect(watched.infoMessages).toContain('"CONSTRAINTS.md" is not in this workspace yet.');
    expect(watched.quickPickCalls[0]?.items).toEqual([
      'docs/adr/0001-core.md',
      'docs/adr/0002-ux.md',
    ]);
    expect(watched.openedFiles).toEqual([
      path.join(repoDir, 'GLOSSARY.md'),
      path.join(repoDir, 'docs', 'adr', '0002-ux.md'),
    ]);
  });
});
