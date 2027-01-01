import path from 'node:path';
import type { DirEntry, FileStat, FileSystem } from '../../packages/core/src/fs/FileSystem.js';

type NodeEntry =
  | { kind: 'dir'; mtimeMs: number }
  | { kind: 'file'; content: string; mtimeMs: number }
  | { kind: 'symlink'; target: string; mtimeMs: number };

function normalizePath(targetPath: string): string {
  return path.resolve(targetPath);
}

export class InMemoryFileSystem implements FileSystem {
  private readonly nodes = new Map<string, NodeEntry>();
  private clockMs = 1_700_000_000_000;

  constructor(initialFiles: Record<string, string> = {}) {
    this.nodes.set(path.parse(path.resolve('/')).root, { kind: 'dir', mtimeMs: this.clockMs });
    for (const [filePath, content] of Object.entries(initialFiles)) {
      this.setFileSync(filePath, content);
    }
  }

  private nextTime(): number {
    this.clockMs += 1000;
    return this.clockMs;
  }

  setDirSync(dirPath: string): void {
    const normalized = normalizePath(dirPath);
    const root = path.parse(normalized).root;
    const parts = normalized.slice(root.length).split(path.sep);
    let current = root;
    if (!this.nodes.has(current)) {
      this.nodes.set(current, { kind: 'dir', mtimeMs: this.nextTime() });
    }
    for (const part of parts) {
      if (part.length === 0) {
        continue;
      }
      current = path.join(current, part);
      if (!this.nodes.has(current)) {
        this.nodes.set(current, { kind: 'dir', mtimeMs: this.nextTime() });
      }
    }
  }

  setFileSync(filePath: string, content: string, mtimeMs?: number): void {
    const normalized = normalizePath(filePath);
    this.setDirSync(path.dirname(normalized));
    this.nodes.set(normalized, { kind: 'file', content, mtimeMs: mtimeMs ?? this.nextTime() });
  }

  setSymlinkSync(target: string, linkPath: string, mtimeMs?: number): void {
    const normalized = normalizePath(linkPath);
    this.setDirSync(path.dirname(normalized));
    this.nodes.set(normalized, { kind: 'symlink', target, mtimeMs: mtimeMs ?? this.nextTime() });
  }

  private resolveTarget(targetPath: string, depth = 0): { path: string; node: NodeEntry } | null {
    if (depth > 16) {
      return null;
    }
    const normalized = normalizePath(targetPath);
    const exact = this.nodes.get(normalized);
    if (exact !== undefined) {
      if (exact.kind === 'symlink') {
        const nextPath = path.isAbsolute(exact.target)
          ? exact.target
          : path.resolve(path.dirname(normalized), exact.target);
        return this.resolveTarget(nextPath, depth + 1);
      }
      return { path: normalized, node: exact };
    }

    // Check if an ancestor component is a symlink
    const parent = path.dirname(normalized);
    if (parent !== normalized) {
      const resolvedParent = this.resolveTarget(parent, depth + 1);
      if (resolvedParent !== null && resolvedParent.path !== parent) {
        return this.resolveTarget(
          path.join(resolvedParent.path, path.basename(normalized)),
          depth + 1,
        );
      }
    }

    return null;
  }

  async exists(targetPath: string): Promise<boolean> {
    return (await this.lstat(targetPath)) !== null;
  }

  async readFile(filePath: string): Promise<string> {
    const resolved = this.resolveTarget(filePath);
    if (resolved === null || resolved.node.kind !== 'file') {
      const error = new Error(`ENOENT: no such file '${filePath}'`) as NodeJS.ErrnoException;
      error.code = 'ENOENT';
      throw error;
    }
    return resolved.node.content;
  }

  async writeFile(filePath: string, content: string): Promise<void> {
    this.setFileSync(filePath, content);
  }

  async readdir(dirPath: string): Promise<readonly DirEntry[]> {
    const resolved = this.resolveTarget(dirPath);
    if (resolved === null || resolved.node.kind !== 'dir') {
      return [];
    }

    const base = resolved.path;
    const entries: DirEntry[] = [];
    for (const [candidate, node] of this.nodes.entries()) {
      if (candidate === base) {
        continue;
      }
      if (path.dirname(candidate) !== base) {
        continue;
      }
      entries.push({
        name: path.basename(candidate),
        isDirectory: node.kind === 'dir',
        isFile: node.kind === 'file',
        isSymbolicLink: node.kind === 'symlink',
      });
    }
    return entries.sort((a, b) => a.name.localeCompare(b.name));
  }

  async lstat(targetPath: string): Promise<FileStat | null> {
    const normalized = normalizePath(targetPath);
    const direct = this.nodes.get(normalized);
    if (direct !== undefined) {
      return {
        isDirectory: direct.kind === 'dir',
        isFile: direct.kind === 'file',
        isSymbolicLink: direct.kind === 'symlink',
        mtimeMs: direct.mtimeMs,
      };
    }

    const parent = path.dirname(normalized);
    if (parent !== normalized) {
      const resolvedParent = this.resolveTarget(parent);
      if (resolvedParent !== null && resolvedParent.path !== parent) {
        return this.lstat(path.join(resolvedParent.path, path.basename(normalized)));
      }
    }

    return null;
  }

  async stat(targetPath: string): Promise<FileStat | null> {
    const resolved = this.resolveTarget(targetPath);
    if (resolved === null) {
      return null;
    }
    return {
      isDirectory: resolved.node.kind === 'dir',
      isFile: resolved.node.kind === 'file',
      isSymbolicLink: false,
      mtimeMs: resolved.node.mtimeMs,
    };
  }

  async mkdir(dirPath: string): Promise<void> {
    this.setDirSync(dirPath);
  }

  async rename(oldPath: string, newPath: string): Promise<void> {
    const from = normalizePath(oldPath);
    const to = normalizePath(newPath);
    const rootNode = this.nodes.get(from);
    if (rootNode === undefined) {
      const error = new Error(`ENOENT: no such path '${oldPath}'`) as NodeJS.ErrnoException;
      error.code = 'ENOENT';
      throw error;
    }

    this.setDirSync(path.dirname(to));
    const toMove: Array<[string, NodeEntry]> = [];
    const prefix = `${from}${path.sep}`;

    for (const [candidate, node] of this.nodes.entries()) {
      if (candidate === from || candidate.startsWith(prefix)) {
        toMove.push([candidate, node]);
      }
    }

    for (const [candidate] of toMove) {
      this.nodes.delete(candidate);
    }

    for (const [candidate, node] of toMove) {
      const relative = candidate === from ? '' : candidate.slice(prefix.length);
      const destination = relative.length === 0 ? to : path.join(to, relative);
      this.nodes.set(destination, node);
    }
  }

  async rm(targetPath: string, options?: { recursive?: boolean; force?: boolean }): Promise<void> {
    const target = normalizePath(targetPath);
    const prefix = `${target}${path.sep}`;
    const existed = this.nodes.has(target);
    if (!existed && !options?.force) {
      const error = new Error(`ENOENT: no such path '${targetPath}'`) as NodeJS.ErrnoException;
      error.code = 'ENOENT';
      throw error;
    }
    this.nodes.delete(target);
    if (options?.recursive) {
      for (const candidate of [...this.nodes.keys()]) {
        if (candidate.startsWith(prefix)) {
          this.nodes.delete(candidate);
        }
      }
    }
  }

  async readlink(targetPath: string): Promise<string> {
    const normalized = normalizePath(targetPath);
    const node = this.nodes.get(normalized);
    if (node === undefined || node.kind !== 'symlink') {
      const error = new Error(`EINVAL: not a symlink '${targetPath}'`) as NodeJS.ErrnoException;
      error.code = 'EINVAL';
      throw error;
    }
    return node.target;
  }

  async symlink(target: string, linkPath: string): Promise<void> {
    this.setSymlinkSync(target, linkPath);
  }
}
