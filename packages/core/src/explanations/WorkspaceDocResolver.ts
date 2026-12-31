import path from 'node:path';
import type { WorkspaceDocPresence } from '../domain/types.js';
import type { FileSystem } from '../fs/FileSystem.js';

export const EXCLUDED_WORKSPACE_DOC_DIRS: ReadonlySet<string> = new Set([
  'node_modules',
  '.git',
  'dist',
  'coverage',
  '.agents',
]);

function normalizeDocPattern(raw: string): string | null {
  let normalized = raw.trim().replace(/\\/g, '/');
  while (normalized.startsWith('./')) {
    normalized = normalized.slice(2);
  }
  if (
    normalized.length === 0 ||
    normalized.startsWith('/') ||
    /^[a-zA-Z]:/.test(normalized)
  ) {
    return null;
  }
  const segments = normalized.split('/');
  for (const segment of segments) {
    if (segment.length === 0 || segment === '.' || segment === '..') {
      return null;
    }
  }
  return normalized;
}

function isMarkdownPath(filePath: string): boolean {
  return filePath.toLowerCase().endsWith('.md');
}

function escapeRegexLiteral(text: string): string {
  return text.replace(/[.+?^${}()|[\]\\]/g, '\\$&');
}

function compileGlobRegExp(pattern: string): RegExp {
  let regexSource = '^';
  let i = 0;
  while (i < pattern.length) {
    if (pattern.startsWith('**/', i)) {
      regexSource += '(?:.*/)?';
      i += 3;
    } else if (pattern.startsWith('/**', i) && i + 3 === pattern.length) {
      regexSource += '(?:/.*)?';
      i += 3;
    } else if (pattern.startsWith('**', i)) {
      regexSource += '.*';
      i += 2;
    } else if (pattern[i] === '*') {
      regexSource += '[^/]*';
      i += 1;
    } else {
      regexSource += escapeRegexLiteral(pattern[i]!);
      i += 1;
    }
  }
  regexSource += '$';
  return new RegExp(regexSource);
}

export class WorkspaceDocResolver {
  constructor(private readonly fs: FileSystem) {}

  async resolve(
    patterns: readonly string[],
    workspaceRoots: readonly string[],
    signal?: AbortSignal,
  ): Promise<Readonly<Record<string, WorkspaceDocPresence>>> {
    const result: Record<string, WorkspaceDocPresence> = {};
    const uniquePatterns = [...new Set(patterns)];

    if (uniquePatterns.length === 0) {
      return result;
    }

    const resolvedRoots = [...new Set(workspaceRoots.map((root) => path.resolve(root)))];
    if (resolvedRoots.length === 0) {
      for (const pattern of uniquePatterns) {
        result[pattern] = { exists: false, matches: [] };
      }
      return result;
    }

    const dirScanCache = new Map<string, Promise<readonly string[]>>();

    for (const pattern of uniquePatterns) {
      if (signal?.aborted) {
        result[pattern] = { exists: false, matches: [] };
        continue;
      }

      const normalized = normalizeDocPattern(pattern);
      if (normalized === null) {
        result[pattern] = { exists: false, matches: [] };
        continue;
      }

      const matches = normalized.includes('*')
        ? await this.resolveGlob(normalized, resolvedRoots, dirScanCache, signal)
        : await this.resolveExact(normalized, resolvedRoots, signal);

      result[pattern] = {
        exists: matches.length > 0,
        matches,
      };
    }

    return result;
  }

  private async resolveExact(
    normalizedPattern: string,
    workspaceRoots: readonly string[],
    signal?: AbortSignal,
  ): Promise<readonly string[]> {
    if (!isMarkdownPath(normalizedPattern)) {
      return [];
    }

    const segments = normalizedPattern.split('/');
    for (let i = 0; i < segments.length - 1; i += 1) {
      if (EXCLUDED_WORKSPACE_DOC_DIRS.has(segments[i]!)) {
        return [];
      }
    }

    for (const root of workspaceRoots) {
      if (signal?.aborted) {
        return [];
      }
      if (await this.isRealMarkdownFile(root, segments)) {
        return [normalizedPattern];
      }
    }

    return [];
  }

  private async isRealMarkdownFile(
    root: string,
    segments: readonly string[],
  ): Promise<boolean> {
    let current = root;
    for (let i = 0; i < segments.length; i += 1) {
      current = path.join(current, segments[i]!);
      const stat = await this.fs.lstat(current);
      if (stat === null || stat.isSymbolicLink) {
        return false;
      }
      const isLast = i === segments.length - 1;
      if (isLast) {
        return stat.isFile;
      }
      if (!stat.isDirectory) {
        return false;
      }
    }
    return false;
  }

  private async resolveGlob(
    normalizedPattern: string,
    workspaceRoots: readonly string[],
    dirScanCache: Map<string, Promise<readonly string[]>>,
    signal?: AbortSignal,
  ): Promise<readonly string[]> {
    const segments = normalizedPattern.split('/');
    const firstWildcardIdx = segments.findIndex((seg) => seg.includes('*'));
    const prefixSegments = firstWildcardIdx === -1 ? segments : segments.slice(0, firstWildcardIdx);

    for (const seg of prefixSegments) {
      if (EXCLUDED_WORKSPACE_DOC_DIRS.has(seg)) {
        return [];
      }
    }

    const remainingSegments = segments.slice(prefixSegments.length);
    const recursive =
      remainingSegments.length > 1 || remainingSegments.some((seg) => seg.includes('**'));
    const matcher = compileGlobRegExp(normalizedPattern);
    const matched = new Set<string>();

    for (const root of workspaceRoots) {
      if (signal?.aborted) {
        break;
      }
      const cacheKey = `${root}\0${prefixSegments.join('/')}\0${recursive ? '1' : '0'}`;
      let scanPromise = dirScanCache.get(cacheKey);
      if (scanPromise === undefined) {
        scanPromise = this.collectMarkdownFiles(root, prefixSegments, recursive, signal);
        dirScanCache.set(cacheKey, scanPromise);
      }
      const candidates = await scanPromise;
      for (const candidate of candidates) {
        if (matcher.test(candidate)) {
          matched.add(candidate);
        }
      }
    }

    return [...matched].sort((a, b) => a.localeCompare(b));
  }

  private async collectMarkdownFiles(
    root: string,
    prefixSegments: readonly string[],
    recursive: boolean,
    signal?: AbortSignal,
  ): Promise<readonly string[]> {
    let startDir = root;
    for (const seg of prefixSegments) {
      startDir = path.join(startDir, seg);
      const stat = await this.fs.lstat(startDir);
      if (stat === null || stat.isSymbolicLink || !stat.isDirectory) {
        return [];
      }
    }

    const results: string[] = [];
    const startPrefix = prefixSegments.join('/');
    await this.walkDirectory(startDir, startPrefix, recursive, results, signal);
    return results;
  }

  private async walkDirectory(
    dirPath: string,
    relativePrefix: string,
    recursive: boolean,
    results: string[],
    signal?: AbortSignal,
  ): Promise<void> {
    if (signal?.aborted) {
      return;
    }

    const entries = await this.fs.readdir(dirPath);
    for (const entry of entries) {
      if (signal?.aborted) {
        return;
      }
      if (entry.isSymbolicLink) {
        continue;
      }

      const nextRel = relativePrefix.length > 0 ? `${relativePrefix}/${entry.name}` : entry.name;
      if (entry.isDirectory) {
        if (!recursive || EXCLUDED_WORKSPACE_DOC_DIRS.has(entry.name)) {
          continue;
        }
        await this.walkDirectory(path.join(dirPath, entry.name), nextRel, true, results, signal);
      } else if (entry.isFile && isMarkdownPath(entry.name)) {
        results.push(nextRel);
      }
    }
  }
}
