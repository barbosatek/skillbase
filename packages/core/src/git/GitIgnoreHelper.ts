import path from 'node:path';
import type { DomainError, GitIgnoreMode, GitIgnoreResult, Result } from '../domain/types.js';
import { err, ok } from '../domain/types.js';
import type { FileSystem } from '../fs/FileSystem.js';

function normalizePattern(pattern: string): string {
  return pattern.trim().replace(/^\/+/, '').replace(/\/+$/, '');
}

export class GitIgnoreHelper {
  constructor(private readonly fs: FileSystem) {}

  async ensureIgnored(params: {
    readonly rootDir: string;
    readonly pattern: string;
    readonly mode: GitIgnoreMode;
  }): Promise<Result<GitIgnoreResult, DomainError>> {
    const resolvedRoot = path.resolve(params.rootDir);
    const formattedPattern = `${normalizePattern(params.pattern)}/`;

    let targetPath: string;
    if (params.mode === 'local') {
      const gitDir = path.join(resolvedRoot, '.git');
      if (!(await this.fs.exists(gitDir))) {
        return err({
          code: 'NotAGitRepository',
          message: `Cannot update .git/info/exclude: "${resolvedRoot}" is not a Git repository.`,
          details: { rootDir: resolvedRoot },
        });
      }
      targetPath = path.join(gitDir, 'info', 'exclude');
    } else {
      targetPath = path.join(resolvedRoot, '.gitignore');
    }

    let existingContent = '';
    if (await this.fs.exists(targetPath)) {
      existingContent = await this.fs.readFile(targetPath);
    }

    const expectedNormalized = normalizePattern(formattedPattern);
    const lines = existingContent.split(/\r?\n/);
    const alreadyPresent = lines.some(
      (line) => normalizePattern(line) === expectedNormalized,
    );

    if (alreadyPresent) {
      return ok({
        targetPath,
        pattern: formattedPattern,
        added: false,
      });
    }

    const prefix =
      existingContent.length === 0
        ? ''
        : existingContent.endsWith('\n')
          ? existingContent
          : `${existingContent}\n`;

    await this.fs.writeFile(targetPath, `${prefix}${formattedPattern}\n`);

    return ok({
      targetPath,
      pattern: formattedPattern,
      added: true,
    });
  }
}
