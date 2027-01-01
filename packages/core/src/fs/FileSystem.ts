export interface DirEntry {
  readonly name: string;
  readonly isDirectory: boolean;
  readonly isFile: boolean;
  readonly isSymbolicLink: boolean;
}

export interface FileStat {
  readonly isDirectory: boolean;
  readonly isFile: boolean;
  readonly isSymbolicLink: boolean;
  readonly mtimeMs?: number;
}

export interface FileSystem {
  exists(targetPath: string): Promise<boolean>;
  readFile(filePath: string): Promise<string>;
  writeFile(filePath: string, content: string): Promise<void>;
  readdir(dirPath: string): Promise<readonly DirEntry[]>;
  lstat(targetPath: string): Promise<FileStat | null>;
  stat(targetPath: string): Promise<FileStat | null>;
  mkdir(dirPath: string, options?: { recursive?: boolean }): Promise<void>;
  rename(oldPath: string, newPath: string): Promise<void>;
  rm(targetPath: string, options?: { recursive?: boolean; force?: boolean }): Promise<void>;
  readlink(targetPath: string): Promise<string>;
  symlink(target: string, linkPath: string): Promise<void>;
}
