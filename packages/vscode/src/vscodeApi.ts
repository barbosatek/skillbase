export interface Disposable {
  dispose(): void;
}

export interface TreeItemDescriptor {
  readonly id: string;
  readonly label: string;
  readonly description?: string;
  readonly tooltip?: string;
  readonly contextValue: string;
  readonly collapsibleState: 'none' | 'collapsed' | 'expanded';
  readonly iconId: string;
  readonly command?: {
    readonly command: string;
    readonly title: string;
    readonly arguments?: readonly unknown[];
  };
}

export interface TreeDataProviderLike<TNode> {
  onDidChangeTreeData(listener: () => void): Disposable;
  getChildren(element?: TNode): Promise<readonly TNode[]>;
  getTreeItem(element: TNode): TreeItemDescriptor;
}

export interface TreeViewHandle extends Disposable {
  setDescription(description: string | undefined): void;
}

export interface StatusBarHandle extends Disposable {
  setText(text: string): void;
  setTooltip(tooltip: string): void;
  setWarning(isWarning: boolean): void;
  show(): void;
}

export interface FileSystemWatcherHandle extends Disposable {
  onDidCreate(listener: () => void): Disposable;
  onDidChange(listener: () => void): Disposable;
  onDidDelete(listener: () => void): Disposable;
}

export interface VsCodeHost {
  getWorkspaceRoots(): readonly string[];
  registerTreeDataProvider<TNode>(
    viewId: string,
    provider: TreeDataProviderLike<TNode>,
  ): TreeViewHandle;
  getWorkspaceState<T>(key: string): T | undefined;
  updateWorkspaceState<T>(key: string, value: T): Promise<void>;
  registerCommand(commandId: string, handler: (...args: unknown[]) => unknown): Disposable;
  createStatusBarItem(commandId: string): StatusBarHandle;
  createFileSystemWatcher(globPattern: string): FileSystemWatcherHandle;
  onDidChangeWorkspaceFolders(listener: () => void): Disposable;
  openMarkdownPreview(filePath: string): Promise<void>;
  openVirtualMarkdownPreview(id: string, content: string): Promise<void>;
  showInformationPrompt(message: string, items: readonly string[]): Promise<string | undefined>;
  showInputBox(options: {
    readonly prompt: string;
    readonly value?: string;
    readonly placeHolder?: string;
  }): Promise<string | undefined>;
  showQuickPick(
    items: readonly string[],
    options: { readonly placeHolder: string },
  ): Promise<string | undefined>;
  showWarningModal(
    message: string,
    detail: string | undefined,
    items: readonly string[],
  ): Promise<string | undefined>;
  trashEntry(targetPath: string, info: { readonly isSymbolicLink: boolean }): Promise<void>;
  showInformationMessage(message: string): void;
  showWarningMessage(message: string): void;
  showErrorMessage(message: string): void;
}
