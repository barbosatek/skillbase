export interface Disposable {
  dispose(): void;
}

export interface TreeItemDescriptor {
  readonly id: string;
  readonly label: string;
  readonly description?: string;
  readonly tooltip?: string;
  readonly tooltipMarkdown?: string;
  readonly contextValue: string;
  readonly collapsibleState: 'none' | 'collapsed' | 'expanded';
  readonly iconId: string;
  readonly checkboxState?: 'checked' | 'unchecked';
  readonly checkboxTooltip?: string;
  readonly resourceUri?: string;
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

export interface TreeCheckboxChange<TNode> {
  readonly node: TNode;
  readonly checked: boolean;
}

export interface TreeDragAndDropAdapter<TNode> {
  readonly dragMimeTypes: readonly string[];
  readonly dropMimeTypes: readonly string[];
  handleDrag?(sources: readonly TNode[]): string | undefined;
  handleDrop?(target: TNode | undefined, payload: string): Promise<void> | void;
}

export interface TreeViewOptions<TNode> {
  readonly manageCheckboxStateManually?: boolean;
  readonly dragAndDrop?: TreeDragAndDropAdapter<TNode>;
}

export interface TreeViewBadge {
  readonly value: number;
  readonly tooltip: string;
}

export interface TreeViewHandle<TNode = unknown> extends Disposable {
  setDescription(description: string | undefined): void;
  setBadge(badge: TreeViewBadge | undefined): void;
  onDidChangeCheckboxState(
    listener: (changes: readonly TreeCheckboxChange<TNode>[]) => void,
  ): Disposable;
  reveal(node: TNode): Promise<void>;
}

export interface FileDecorationDescriptor {
  readonly badge?: string;
  readonly tooltip?: string;
  readonly colorId?: 'error' | 'warning' | 'muted';
}

export interface FileDecorationProviderLike {
  onDidChangeFileDecorations(listener: () => void): Disposable;
  provideFileDecoration(uri: string): FileDecorationDescriptor | undefined;
}

export interface MultiQuickPickItem {
  readonly label: string;
  readonly description?: string;
  readonly picked?: boolean;
}

export interface WebviewPanelHandle extends Disposable {
  update(title: string, html: string): void;
  reveal(): void;
  postMessage(message: unknown): Promise<boolean | void> | boolean | void;
  onDidDispose(listener: () => void): Disposable;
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
    options?: TreeViewOptions<TNode>,
  ): TreeViewHandle<TNode>;
  registerFileDecorationProvider(provider: FileDecorationProviderLike): Disposable;
  getWorkspaceState<T>(key: string): T | undefined;
  updateWorkspaceState<T>(key: string, value: T): Promise<void>;
  getConfiguration<T>(key: string, defaultValue: T): T;
  registerCommand(commandId: string, handler: (...args: unknown[]) => unknown): Disposable;
  createStatusBarItem(commandId: string): StatusBarHandle;
  createFileSystemWatcher(globPattern: string): FileSystemWatcherHandle;
  onDidChangeWorkspaceFolders(listener: () => void): Disposable;
  openFile(filePath: string): Promise<void>;
  openMarkdownPreview(filePath: string): Promise<void>;
  openVirtualMarkdownPreview(id: string, content: string): Promise<void>;
  openWebviewPanel(
    panelId: string,
    title: string,
    html: string,
    onMessage: (message: unknown) => Promise<void> | void,
  ): WebviewPanelHandle;
  readTextFile(filePath: string): Promise<string | undefined>;
  writeClipboard(text: string): Promise<void>;
  showInputBox(options: {
    readonly prompt: string;
    readonly value?: string;
    readonly placeHolder?: string;
  }): Promise<string | undefined>;
  showQuickPick(
    items: readonly string[],
    options: { readonly placeHolder: string },
  ): Promise<string | undefined>;
  showMultiQuickPick(
    items: readonly MultiQuickPickItem[],
    options: { readonly placeHolder: string },
  ): Promise<readonly string[] | undefined>;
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
