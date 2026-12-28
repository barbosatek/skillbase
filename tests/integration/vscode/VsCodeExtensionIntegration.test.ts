import { watch as fsWatch, type FSWatcher } from 'node:fs';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { computeSkillContentHash, NodeFileSystem, SkillBaseService } from '@skillbase/core';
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
  const modalQueue: Array<string | undefined> = [];
  let viewDescription: string | undefined;

  const host: VsCodeHost = {
    getWorkspaceRoots: () => [workspaceRoot],
    registerTreeDataProvider: () => ({
      setDescription: (desc) => {
        viewDescription = desc;
      },
      dispose: () => {},
    }),
    getWorkspaceState: <T,>(key: string) => workspaceState.get(key) as T | undefined,
    updateWorkspaceState: async <T,>(key: string, value: T) => {
      workspaceState.set(key, value);
    },
    getConfiguration: <T,>(key: string, defaultValue: T) =>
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
        nativeWatcher = fsWatch(
          path.join(workspaceRoot, '.agents'),
          { recursive: true },
          () => {
            for (const fn of listeners) fn();
          },
        );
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
    openMarkdownPreview: async () => {},
    openVirtualMarkdownPreview: async () => {},
    showInputBox: async () => undefined,
    showQuickPick: async () => quickPickQueue.shift(),
    showWarningModal: async () => modalQueue.shift(),
    trashEntry: async (targetPath, info) => {
      await fs.rm(targetPath, { recursive: !info.isSymbolicLink, force: true });
    },
    showInformationMessage: () => {},
    showWarningMessage: () => {},
    showErrorMessage: () => {},
  };

  return {
    host,
    commands,
    statusBar,
    workspaceState,
    quickPickQueue,
    modalQueue,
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
      .access(path.join(repoDir, '.agents', 'skills-disabled', 'grill-me', 'SKILL.md'))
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
    expect(grillItem.description).toContain('user-only');
    expect(grillItem.tooltip).toContain('Invocation: user-only');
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
        schemaVersion: 1,
        skills: {
          'grill-me': {
            summary: 'Runs a structured interview.',
            produces: 'Resolved plan',
            taskGroup: 'Planning',
            externalWrites: ['none'],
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

  it('Given a clean home directory on disk and default autoInstallCompanionSkill enabled, when VS Code extension activates, then companion skill is installed automatically on disk', async () => {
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

    const companionPath = path.join(homeDir, '.agents', 'skills', 'skillbase-explain', 'SKILL.md');
    const companionExists = await fs
      .access(companionPath)
      .then(() => true)
      .catch(() => false);
    const discoveredNames = ext.treeProvider.getSnapshot().skills.map((s) => s.name);
    ext.dispose();

    // Assert
    expect(companionExists).toBe(true);
    expect(discoveredNames).toContain('skillbase-explain');
  });
});
