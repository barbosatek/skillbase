import { spawnSync } from 'node:child_process';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';

const BIN_PATH = path.resolve('packages/cli/dist/bin.js');
const tempDirs: string[] = [];

async function makeTempDir(prefix: string): Promise<string> {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), prefix));
  tempDirs.push(dir);
  return dir;
}

afterEach(async () => {
  while (tempDirs.length > 0) {
    const dir = tempDirs.pop()!;
    await fs.rm(dir, { recursive: true, force: true });
  }
});

const PTY_DRIVER = `
import fcntl, os, pty, re, select, struct, subprocess, sys, termios, time

bin_path, ws_dir, home_dir = sys.argv[1], sys.argv[2], sys.argv[3]
master, slave = pty.openpty()
fcntl.ioctl(master, termios.TIOCSWINSZ, struct.pack("HHHH", 36, 120, 0, 0))
env = {**os.environ, "HOME": home_dir, "USERPROFILE": home_dir, "TERM": "xterm-256color"}
proc = subprocess.Popen(
    [os.environ.get("NODE_BIN", "node"), bin_path],
    cwd=ws_dir,
    env=env,
    stdin=slave,
    stdout=slave,
    stderr=slave,
    close_fds=True,
)
os.close(slave)

ansi_re = re.compile(r"\\x1b\\[[0-9;?]*[A-Za-z]|\\x1b\\][^\\x07]*\\x07")
def read_for(duration=0.45):
    end = time.time() + duration
    chunks = []
    while time.time() < end:
        r, _, _ = select.select([master], [], [], 0.05)
        if r:
            try:
                data = os.read(master, 65536)
                if not data:
                    break
                chunks.append(data)
            except OSError:
                break
    return ansi_re.sub("", b"".join(chunks).decode("utf-8", errors="replace"))

def send(seq):
    for item in seq:
        os.write(master, item)
        transcript.append(read_for(0.08))

transcript = []
try:
    transcript.append(read_for(1.0))
    # Search for plan-work with pasted LF (stripped) + Esc to exit search without clearing
    send([b"/", b"p", b"l", b"a", b"n", b"-", b"w", b"o", b"r", b"k", b"\\n", b"\\r"])
    transcript.append(read_for(0.45))
    # Move down from group header to plan-work and toggle with Space
    send([b"j", b" "])
    transcript.append(read_for(0.6))
    # Quit cleanly with q
    send([b"q"])
    transcript.append(read_for(0.4))
finally:
    try:
        code = proc.wait(timeout=4)
    except subprocess.TimeoutExpired:
        proc.kill()
        code = 124
    os.close(master)

sys.stdout.write("".join(transcript))
sys.exit(code)
`;

describe('Compiled Ink TUI real-PTY E2E (GAP-02)', () => {
  it('Given the compiled CLI launched in a real PTY with conflicts, when searching with LF, toggling a skill with Space, and quitting with q, then search exits cleanly, disk updates, and process exits 0', async () => {
    // Arrange
    const sandbox = await makeTempDir('skillbase-tui-pty-');
    const homeDir = path.join(sandbox, 'home');
    const wsDir = path.join(sandbox, 'workspace');
    await fs.mkdir(path.join(homeDir, '.agents', 'skills'), { recursive: true });
    await fs.mkdir(path.join(wsDir, '.agents', 'skills', 'plan-work'), { recursive: true });
    await fs.mkdir(path.join(wsDir, '.agents', 'skills', 'lint-fix'), { recursive: true });
    await fs.mkdir(path.join(wsDir, '.agents', 'skills-disabled', 'alpha', 'lint-fix'), {
      recursive: true,
    });
    await fs.writeFile(
      path.join(wsDir, '.agents', 'skills', 'plan-work', 'SKILL.md'),
      '---\nname: plan-work\nauthor: alpha\n---\n',
    );
    await fs.writeFile(
      path.join(wsDir, '.agents', 'skills', 'lint-fix', 'SKILL.md'),
      '---\nname: lint-fix\nauthor: alpha\n---\n',
    );
    await fs.writeFile(
      path.join(wsDir, '.agents', 'skills-disabled', 'alpha', 'lint-fix', 'SKILL.md'),
      '---\nname: lint-fix\nauthor: alpha\n---\n',
    );

    // Act
    const result = spawnSync('python3', ['-c', PTY_DRIVER, BIN_PATH, wsDir, homeDir], {
      encoding: 'utf8',
      env: { ...process.env, NODE_BIN: process.execPath },
      timeout: 20000,
    });

    // Assert
    expect(result.status).toBe(0);
    expect(result.stdout).toContain('SkillBase');
    expect(result.stdout).toContain('1 conflict');
    expect(result.stdout).toContain('Disabled plan-work.');
    const disabledPath = path.join(
      wsDir,
      '.agents',
      'skills-disabled',
      'alpha',
      'plan-work',
      'SKILL.md',
    );
    await expect(fs.access(disabledPath)).resolves.toBeUndefined();
  });
});
