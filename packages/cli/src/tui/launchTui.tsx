import React from 'react';
import { render } from 'ink';
import type { SkillBaseService } from '@skillbase/core';
import { App } from './App.js';

export async function launchTui(service: SkillBaseService): Promise<number> {
  const instance = render(<App service={service} />);
  await instance.waitUntilExit();
  return 0;
}
