import { watch as fsWatch, type FSWatcher } from 'node:fs';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { NodeFileSystem, SkillBaseService } from '@skillbase/core';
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

function createRealWatchedVsCodeHost(workspaceRoot: string) {
  const commands = new Map<string, (...args: unknown[]) => unknown>();
  const statusBar = { text: '', tooltip: '', warning: false };
  const activeFsWatchers: FSWatcher[] = [];

  const host: VsCodeHost = {
    getWorkspaceRoots: () => [workspaceRoot],
    registerTreeDataProvider: () => ({ setDescription: () => {}, dispose: () => {} }),
    getWorkspaceState: () => undefined,
    updateWorkspaceState: async () => {},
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
    showInputBox: async () => undefined,
    showQuickPick: async () => undefined,
    showInformationMessage: () => {},
    showWarningMessage: () => {},
    showErrorMessage: () => {},
  };

  return { host, commands, statusBar };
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
});
