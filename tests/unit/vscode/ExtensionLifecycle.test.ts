import { describe, expect, it } from 'vitest';
import { activate, deactivate } from '@skillbase/vscode';

describe('VS Code extension entrypoint', () => {
  it('activateAndDeactivate_DefaultLifecycle_CompletesWithoutThrowing', () => {
    // Arrange & Act & Assert
    expect(() => activate()).not.toThrow();
    expect(() => deactivate()).not.toThrow();
  });
});
