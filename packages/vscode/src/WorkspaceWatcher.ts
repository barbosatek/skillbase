import type { Disposable, VsCodeHost } from './vscodeApi.js';

const WATCH_PATTERNS: readonly string[] = [
  '**/.agents/skills/**',
  '**/.agents/skills-disabled/**',
  '**/.agents/skillbase.json',
  '**/.agents/skillbase-explanations.json',
  '**/.agents/skillbase-graphs.json',
  '**/skills-lock.json',
  '**/.agents/.skill-lock.json',
];

export interface WorkspaceWatcherOptions {
  readonly debounceMs?: number;
  readonly extraPatterns?: readonly string[];
}

export class WorkspaceWatcher implements Disposable {
  private readonly disposables: Disposable[] = [];
  private timer: ReturnType<typeof setTimeout> | null = null;
  private disposed = false;

  constructor(
    host: VsCodeHost,
    private readonly onRefresh: () => Promise<void> | void,
    options: WorkspaceWatcherOptions = {},
  ) {
    const debounceMs = options.debounceMs ?? 150;
    const patterns = [...WATCH_PATTERNS, ...(options.extraPatterns ?? [])];

    const scheduleRefresh = (): void => {
      if (this.disposed) {
        return;
      }
      if (this.timer !== null) {
        clearTimeout(this.timer);
      }
      this.timer = setTimeout(() => {
        this.timer = null;
        if (!this.disposed) {
          void this.onRefresh();
        }
      }, debounceMs);
    };

    for (const pattern of patterns) {
      const watcher = host.createFileSystemWatcher(pattern);
      this.disposables.push(
        watcher.onDidCreate(scheduleRefresh),
        watcher.onDidChange(scheduleRefresh),
        watcher.onDidDelete(scheduleRefresh),
        watcher,
      );
    }

    this.disposables.push(host.onDidChangeWorkspaceFolders(scheduleRefresh));
  }

  dispose(): void {
    this.disposed = true;
    if (this.timer !== null) {
      clearTimeout(this.timer);
      this.timer = null;
    }
    while (this.disposables.length > 0) {
      const item = this.disposables.pop()!;
      item.dispose();
    }
  }
}
