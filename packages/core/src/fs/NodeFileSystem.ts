import fs from 'node:fs/promises';
import path from 'node:path';
import type { DirEntry, FileStat, FileSystem } from './FileSystem.js';

function isEnoent(error: unknown): boolean {
  return (
    typeof error === 'object' &&
    error !== null &&
    'code' in error &&
    (error as { code?: unknown }).code === 'ENOENT'
  );
}

function isExdev(error: unknown): boolean {
  return (
    typeof error === 'object' &&
    error !== null &&
    'code' in error &&
    (error as { code?: unknown }).code === 'EXDEV'
  );
}

export class NodeFileSystem implements FileSystem {
  async exists(targetPath: string): Promise<boolean> {
    return (await this.lstat(targetPath)) !== null;
  }

  async readFile(filePath: string): Promise<string> {
    return fs.readFile(filePath, 'utf8');
  }

  async writeFile(filePath: string, content: string): Promise<void> {
    await fs.mkdir(path.dirname(filePath), { recursive: true });
    await fs.writeFile(filePath, content, 'utf8');
  }

  async readdir(dirPath: string): Promise<readonly DirEntry[]> {
    try {
      const entries = await fs.readdir(dirPath, { withFileTypes: true });
      return entries
        .map((entry) => ({
          name: entry.name,
          isDirectory: entry.isDirectory(),
          isFile: entry.isFile(),
          isSymbolicLink: entry.isSymbolicLink(),
        }))
        .sort((a, b) => a.name.localeCompare(b.name));
    } catch (error) {
      if (isEnoent(error)) {
        return [];
      }
      throw error;
    }
  }

  async lstat(targetPath: string): Promise<FileStat | null> {
    try {
      const info = await fs.lstat(targetPath);
      return {
        isDirectory: info.isDirectory(),
        isFile: info.isFile(),
        isSymbolicLink: info.isSymbolicLink(),
        mtimeMs: info.mtimeMs,
      };
    } catch (error) {
      if (isEnoent(error)) {
        return null;
      }
      throw error;
    }
  }

  async stat(targetPath: string): Promise<FileStat | null> {
    try {
      const info = await fs.stat(targetPath);
      return {
        isDirectory: info.isDirectory(),
        isFile: info.isFile(),
        isSymbolicLink: info.isSymbolicLink(),
        mtimeMs: info.mtimeMs,
      };
    } catch (error) {
      if (isEnoent(error)) {
        return null;
      }
      throw error;
    }
  }

  async mkdir(dirPath: string, options?: { recursive?: boolean }): Promise<void> {
    await fs.mkdir(dirPath, { recursive: options?.recursive ?? true });
  }

  async rename(oldPath: string, newPath: string): Promise<void> {
    await fs.mkdir(path.dirname(newPath), { recursive: true });
    try {
      await fs.rename(oldPath, newPath);
    } catch (error) {
      if (!isExdev(error)) {
        throw error;
      }
      // Cross-device fallback: copy first, verify destination exists, then remove source.
      await fs.cp(oldPath, newPath, { recursive: true, verbatimSymlinks: true });
      await fs.rm(oldPath, { recursive: true, force: true });
    }
  }

  async rm(targetPath: string, options?: { recursive?: boolean; force?: boolean }): Promise<void> {
    await fs.rm(targetPath, {
      recursive: options?.recursive ?? false,
      force: options?.force ?? true,
    });
  }

  async readlink(targetPath: string): Promise<string> {
    return fs.readlink(targetPath);
  }

  async symlink(target: string, linkPath: string): Promise<void> {
    await fs.mkdir(path.dirname(linkPath), { recursive: true });
    try {
      await fs.symlink(target, linkPath);
    } catch (error) {
      if (
        process.platform === 'win32' &&
        typeof error === 'object' &&
        error !== null &&
        'code' in error &&
        (error as { code?: unknown }).code === 'EPERM'
      ) {
        const resolved = path.resolve(path.dirname(linkPath), target);
        await fs.symlink(resolved, linkPath, 'junction');
        return;
      }
      throw error;
    }
  }
}
