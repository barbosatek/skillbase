import fs from 'node:fs/promises';
import * as vscode from 'vscode';
import type {
  Disposable,
  FileSystemWatcherHandle,
  StatusBarHandle,
  TreeDataProviderLike,
  TreeItemDescriptor,
  TreeViewHandle,
  VsCodeHost,
} from './vscodeApi.js';

function toVsCodeTreeItem(descriptor: TreeItemDescriptor): vscode.TreeItem {
  const collapsible =
    descriptor.collapsibleState === 'none'
      ? vscode.TreeItemCollapsibleState.None
      : descriptor.collapsibleState === 'expanded'
        ? vscode.TreeItemCollapsibleState.Expanded
        : vscode.TreeItemCollapsibleState.Collapsed;

  const item = new vscode.TreeItem(descriptor.label, collapsible);
  item.id = descriptor.id;
  item.description = descriptor.description;
  item.tooltip = descriptor.tooltip;
  item.contextValue = descriptor.contextValue;
  item.iconPath = new vscode.ThemeIcon(descriptor.iconId);
  if (descriptor.command !== undefined) {
    item.command = {
      command: descriptor.command.command,
      title: descriptor.command.title,
      arguments: descriptor.command.arguments ? [...descriptor.command.arguments] : undefined,
    };
  }
  return item;
}

export function createRealVsCodeHost(context?: vscode.ExtensionContext): VsCodeHost {
  const virtualDocuments = new Map<string, string>();
  const virtualDocChangeEmitter = new vscode.EventEmitter<vscode.Uri>();
  const contentProviderDisposable = vscode.workspace.registerTextDocumentContentProvider(
    'skillbase',
    {
      onDidChange: virtualDocChangeEmitter.event,
      provideTextDocumentContent(uri: vscode.Uri): string {
        return virtualDocuments.get(uri.toString()) ?? '';
      },
    },
  );
  context?.subscriptions.push(virtualDocChangeEmitter, contentProviderDisposable);

  return {
    getWorkspaceRoots(): readonly string[] {
      return (vscode.workspace.workspaceFolders ?? []).map((folder) => folder.uri.fsPath);
    },

    registerTreeDataProvider<TNode>(
      viewId: string,
      provider: TreeDataProviderLike<TNode>,
    ): TreeViewHandle {
      const emitter = new vscode.EventEmitter<TNode | undefined | void>();
      const sub = provider.onDidChangeTreeData(() => {
        emitter.fire();
      });

      const adapted: vscode.TreeDataProvider<TNode> = {
        onDidChangeTreeData: emitter.event,
        getTreeItem: (element) => toVsCodeTreeItem(provider.getTreeItem(element)),
        getChildren: async (element) => [...(await provider.getChildren(element))],
      };

      const treeView = vscode.window.createTreeView(viewId, { treeDataProvider: adapted });
      return {
        setDescription: (description) => {
          treeView.description = description;
        },
        dispose: () => {
          sub.dispose();
          treeView.dispose();
          emitter.dispose();
        },
      };
    },

    getWorkspaceState<T>(key: string): T | undefined {
      return context?.workspaceState.get<T>(key);
    },

    async updateWorkspaceState<T>(key: string, value: T): Promise<void> {
      await context?.workspaceState.update(key, value);
    },

    registerCommand(commandId: string, handler: (...args: unknown[]) => unknown): Disposable {
      return vscode.commands.registerCommand(commandId, handler);
    },

    createStatusBarItem(commandId: string): StatusBarHandle {
      const item = vscode.window.createStatusBarItem(vscode.StatusBarAlignment.Left, 50);
      item.command = commandId;
      return {
        setText: (text) => {
          item.text = text;
        },
        setTooltip: (tooltip) => {
          item.tooltip = tooltip;
        },
        setWarning: (isWarning) => {
          item.backgroundColor = isWarning
            ? new vscode.ThemeColor('statusBarItem.warningBackground')
            : undefined;
        },
        show: () => {
          item.show();
        },
        dispose: () => {
          item.dispose();
        },
      };
    },

    createFileSystemWatcher(globPattern: string): FileSystemWatcherHandle {
      const watcher = vscode.workspace.createFileSystemWatcher(globPattern);
      return {
        onDidCreate: (listener) => watcher.onDidCreate(() => listener()),
        onDidChange: (listener) => watcher.onDidChange(() => listener()),
        onDidDelete: (listener) => watcher.onDidDelete(() => listener()),
        dispose: () => {
          watcher.dispose();
        },
      };
    },

    onDidChangeWorkspaceFolders(listener: () => void): Disposable {
      return vscode.workspace.onDidChangeWorkspaceFolders(() => {
        listener();
      });
    },

    async openMarkdownPreview(filePath: string): Promise<void> {
      const uri = vscode.Uri.file(filePath);
      await vscode.commands.executeCommand('markdown.showPreview', uri);
    },

    async openVirtualMarkdownPreview(id: string, content: string): Promise<void> {
      const safeId = encodeURIComponent(id);
      const uri = vscode.Uri.parse(`skillbase:/${safeId}.md`);
      virtualDocuments.set(uri.toString(), content);
      virtualDocChangeEmitter.fire(uri);
      await vscode.commands.executeCommand('markdown.showPreview', uri);
    },

    async showInformationPrompt(
      message: string,
      items: readonly string[],
    ): Promise<string | undefined> {
      return vscode.window.showInformationMessage(message, ...items);
    },

    async showInputBox(options): Promise<string | undefined> {
      return vscode.window.showInputBox({
        prompt: options.prompt,
        value: options.value,
        placeHolder: options.placeHolder,
      });
    },

    async showQuickPick(items, options): Promise<string | undefined> {
      return vscode.window.showQuickPick([...items], {
        placeHolder: options.placeHolder,
      });
    },

    async showWarningModal(
      message: string,
      detail: string | undefined,
      items: readonly string[],
    ): Promise<string | undefined> {
      return vscode.window.showWarningMessage(message, { modal: true, detail }, ...items);
    },

    async trashEntry(
      targetPath: string,
      info: { readonly isSymbolicLink: boolean },
    ): Promise<void> {
      if (info.isSymbolicLink) {
        // Remove only the symlink entry; never dereference or delete its target directory.
        await fs.unlink(targetPath);
        return;
      }
      await vscode.workspace.fs.delete(vscode.Uri.file(targetPath), {
        recursive: true,
        useTrash: true,
      });
    },

    showInformationMessage(message: string): void {
      void vscode.window.showInformationMessage(message);
    },

    showWarningMessage(message: string): void {
      void vscode.window.showWarningMessage(message);
    },

    showErrorMessage(message: string): void {
      void vscode.window.showErrorMessage(message);
    },
  };
}
