import type { Scope, ScopeKind } from '../domain/types.js';

export interface LockfileEntry {
  readonly source: string;
  readonly sourceType?: string;
}

export interface HarnessAdapter {
  readonly id: string;
  readonly displayName: string;
  readonly relativeContainerDir: string;
  readonly activeDirName: string;
  readonly disabledDirName: string;
  readonly manifestFileName: string;
  readonly explanationsFileName: string;
  readonly graphsFileName: string;
  readonly skillFileName: string;

  createScope(params: {
    id: string;
    kind: ScopeKind;
    label: string;
    rootDir: string;
  }): Scope;

  parseLockfile(content: string): Readonly<Record<string, LockfileEntry>>;
}

export class HarnessAdapterRegistry {
  private readonly adapters = new Map<string, HarnessAdapter>();

  constructor(initialAdapters: readonly HarnessAdapter[] = []) {
    for (const adapter of initialAdapters) {
      this.register(adapter);
    }
  }

  register(adapter: HarnessAdapter): void {
    this.adapters.set(adapter.id, adapter);
  }

  get(id: string): HarnessAdapter | undefined {
    return this.adapters.get(id);
  }

  list(): readonly HarnessAdapter[] {
    return [...this.adapters.values()];
  }
}
