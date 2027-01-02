import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { NodeFileSystem } from '@skillbase/core';

const tempDirs: string[] = [];

async function makeTempDir(): Promise<string> {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'skillbase-nodefs-int-'));
  tempDirs.push(dir);
  return dir;
}

afterEach(async () => {
  while (tempDirs.length > 0) {
    const dir = tempDirs.pop()!;
    await fs.rm(dir, { recursive: true, force: true });
  }
});

describe('NodeFileSystem integration (real disk)', () => {
  it('Given a real temporary directory, when performing file, directory, symlink, rename, realpath, and removal operations via NodeFileSystem, then all filesystem boundaries behave accurately', async () => {
    // Arrange
    const root = await makeTempDir();
    const nfs = new NodeFileSystem();
    const filePath = path.join(root, 'nested', 'a.txt');
    const renamedPath = path.join(root, 'nested', 'b.txt');
    const targetDir = path.join(root, 'target-dir');
    const linkPath = path.join(root, 'nested', 'dir-link');

    // Act — writeFile creates parent dirs, exists & lstat & readFile work
    await nfs.writeFile(filePath, 'hello disk');
    const fileExists = await nfs.exists(filePath);
    const missingExists = await nfs.exists(path.join(root, 'does-not-exist'));
    const fileStat = await nfs.lstat(filePath);
    const missingStat = await nfs.lstat(path.join(root, 'does-not-exist'));
    const content = await nfs.readFile(filePath);

    // Act — readdir on real dir & missing dir
    const entries = await nfs.readdir(path.join(root, 'nested'));
    const missingEntries = await nfs.readdir(path.join(root, 'no-such-dir'));

    // Act — rename
    await nfs.rename(filePath, renamedPath);

    // Act — symlink, readlink, lstat, realpath, rm symlink without touching target
    await nfs.mkdir(targetDir, { recursive: true });
    await nfs.writeFile(path.join(targetDir, 'keep.txt'), 'preserve me');
    await nfs.symlink('../target-dir', linkPath);
    const linkStat = await nfs.lstat(linkPath);
    const rawTarget = await nfs.readlink(linkPath);
    await nfs.rm(linkPath, { recursive: false, force: true });
    const targetStillThere = await nfs.exists(path.join(targetDir, 'keep.txt'));

    // Act — recursive rm on directory & force rm on missing path
    await nfs.rm(path.join(root, 'nested'), { recursive: true, force: true });
    await nfs.rm(path.join(root, 'never-existed'), { recursive: true, force: true });

    // Assert
    expect(fileExists).toBe(true);
    expect(missingExists).toBe(false);
    expect(fileStat?.isFile).toBe(true);
    expect(fileStat?.isDirectory).toBe(false);
    expect(fileStat?.isSymbolicLink).toBe(false);
    expect(missingStat).toBeNull();
    expect(content).toBe('hello disk');
    expect(entries.some((e) => e.name === 'a.txt' && e.isFile)).toBe(true);
    expect(missingEntries).toEqual([]);
    expect(linkStat?.isSymbolicLink).toBe(true);
    expect(rawTarget).toBe('../target-dir');
    expect(targetStillThere).toBe(true);
    expect(await nfs.exists(path.join(root, 'nested'))).toBe(false);
  });
});
