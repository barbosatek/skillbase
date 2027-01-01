import fs from 'node:fs/promises';
import * as vscode from 'vscode';
import type {
  Disposable,
  FileDecorationProviderLike,
  FileSystemWatcherHandle,
  MultiQuickPickItem,
  StatusBarHandle,
  TreeCheckboxChange,
  TreeDataProviderLike,
  TreeItemDescriptor,
  TreeViewHandle,
  TreeViewOptions,
  VsCodeHost,
  WebviewPanelHandle,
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
  if (descriptor.tooltipMarkdown !== undefined) {
    const md = new vscode.MarkdownString(descriptor.tooltipMarkdown);
    md.isTrusted = true;
    item.tooltip = md;
  } else {
    item.tooltip = descriptor.tooltip;
  }
  item.contextValue = descriptor.contextValue;
  item.iconPath = new vscode.ThemeIcon(descriptor.iconId);
  if (descriptor.checkboxState !== undefined) {
    item.checkboxState = {
      state:
        descriptor.checkboxState === 'checked'
          ? vscode.TreeItemCheckboxState.Checked
          : vscode.TreeItemCheckboxState.Unchecked,
      tooltip: descriptor.checkboxTooltip,
    };
  }
  if (descriptor.resourceUri !== undefined) {
    item.resourceUri = vscode.Uri.parse(descriptor.resourceUri);
  }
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
      options?: TreeViewOptions<TNode>,
    ): TreeViewHandle<TNode> {
      const emitter = new vscode.EventEmitter<TNode | undefined | void>();
      const sub = provider.onDidChangeTreeData(() => {
        emitter.fire();
      });

      const adapted: vscode.TreeDataProvider<TNode> = {
        onDidChangeTreeData: emitter.event,
        getTreeItem: (element) => toVsCodeTreeItem(provider.getTreeItem(element)),
        getChildren: async (element) => [...(await provider.getChildren(element))],
      };

      const dnd = options?.dragAndDrop;
      const dragAndDropController: vscode.TreeDragAndDropController<TNode> | undefined =
        dnd !== undefined
          ? {
              dragMimeTypes: [...dnd.dragMimeTypes],
              dropMimeTypes: [...dnd.dropMimeTypes],
              handleDrag: (source, dataTransfer) => {
                const payload = dnd.handleDrag?.(source);
                const mime = dnd.dragMimeTypes[0];
                if (payload !== undefined && mime !== undefined) {
                  dataTransfer.set(mime, new vscode.DataTransferItem(payload));
                }
              },
              handleDrop: async (target, dataTransfer) => {
                const mime = dnd.dropMimeTypes[0];
                if (mime === undefined) {
                  return;
                }
                const item = dataTransfer.get(mime);
                if (item === undefined) {
                  return;
                }
                const payload = await item.asString();
                await dnd.handleDrop?.(target, payload);
              },
            }
          : undefined;

      const treeView = vscode.window.createTreeView(viewId, {
        treeDataProvider: adapted,
        manageCheckboxStateManually: options?.manageCheckboxStateManually,
        dragAndDropController,
      });

      return {
        setDescription: (description) => {
          treeView.description = description;
        },
        setBadge: (badge) => {
          treeView.badge = badge;
        },
        onDidChangeCheckboxState: (listener) =>
          treeView.onDidChangeCheckboxState((event) => {
            const changes: TreeCheckboxChange<TNode>[] = event.items.map(([node, state]) => ({
              node,
              checked: state === vscode.TreeItemCheckboxState.Checked,
            }));
            listener(changes);
          }),
        reveal: async (node) => {
          try {
            await treeView.reveal(node, { select: true, focus: false, expand: true });
          } catch {
            // TreeView may not be visible or node may not have a parent resolver
          }
        },
        dispose: () => {
          sub.dispose();
          treeView.dispose();
          emitter.dispose();
        },
      };
    },

    registerFileDecorationProvider(provider: FileDecorationProviderLike): Disposable {
      const emitter = new vscode.EventEmitter<vscode.Uri | vscode.Uri[] | undefined>();
      const sub = provider.onDidChangeFileDecorations(() => {
        emitter.fire(undefined);
      });
      const registration = vscode.window.registerFileDecorationProvider({
        onDidChangeFileDecorations: emitter.event,
        provideFileDecoration(uri: vscode.Uri): vscode.FileDecoration | undefined {
          const dec = provider.provideFileDecoration(uri.toString());
          if (dec === undefined) {
            return undefined;
          }
          const color =
            dec.colorId === 'error'
              ? new vscode.ThemeColor('list.errorForeground')
              : dec.colorId === 'warning'
                ? new vscode.ThemeColor('list.warningForeground')
                : dec.colorId === 'muted'
                  ? new vscode.ThemeColor('disabledForeground')
                  : undefined;
          return new vscode.FileDecoration(dec.badge, dec.tooltip, color);
        },
      });
      return {
        dispose: () => {
          sub.dispose();
          registration.dispose();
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

    getConfiguration<T>(key: string, defaultValue: T): T {
      return vscode.workspace.getConfiguration('skillbase').get<T>(key, defaultValue);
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

    async openFile(filePath: string): Promise<void> {
      const uri = vscode.Uri.file(filePath);
      const doc = await vscode.workspace.openTextDocument(uri);
      await vscode.window.showTextDocument(doc, { preview: false });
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

    openWebviewPanel(
      panelId: string,
      title: string,
      html: string,
      onMessage: (message: unknown) => Promise<void> | void,
    ): WebviewPanelHandle {
      const panel = vscode.window.createWebviewPanel(
        `skillbase.${panelId}`,
        title,
        vscode.ViewColumn.Active,
        { enableScripts: true },
      );
      panel.webview.html = html;
      const msgSub = panel.webview.onDidReceiveMessage((msg) => {
        void onMessage(msg);
      });
      return {
        update: (nextTitle, nextHtml) => {
          panel.title = nextTitle;
          panel.webview.html = nextHtml;
        },
        reveal: () => {
          panel.reveal(vscode.ViewColumn.Active, false);
        },
        postMessage: async (message) => panel.webview.postMessage(message),
        onDidDispose: (listener) => panel.onDidDispose(listener),
        dispose: () => {
          msgSub.dispose();
          panel.dispose();
        },
      };
    },

    async readTextFile(filePath: string): Promise<string | undefined> {
      try {
        return await fs.readFile(filePath, 'utf8');
      } catch {
        return undefined;
      }
    },

    async writeClipboard(text: string): Promise<void> {
      await vscode.env.clipboard.writeText(text);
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

    async showMultiQuickPick(
      items: readonly MultiQuickPickItem[],
      options: { readonly placeHolder: string },
    ): Promise<readonly string[] | undefined> {
      const picked = await vscode.window.showQuickPick(
        items.map((item) => ({
          label: item.label,
          description: item.description,
          picked: item.picked,
        })),
        {
          canPickMany: true,
          placeHolder: options.placeHolder,
        },
      );
      return picked?.map((item) => item.label);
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
