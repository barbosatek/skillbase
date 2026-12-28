export interface BuildLevel {
  name: string;
  command: string;
  required: boolean;
}

export interface BuildLevelsConfig {
  unit: {
    name: string;
    command: string;
    required?: true;
  };
  otherLevels: BuildLevel[];
  buildCommand: string;
}

export interface CommandResult {
  exitCode: number;
  stdout: string;
  stderr: string;
  notFound?: boolean;
  zeroTests?: boolean;
}

export type CommandRunner = (command: string) => CommandResult;

export interface BuildGateResult {
  exitCode: number;
  messages: string[];
}

export function validateBuildConfig(config: BuildLevelsConfig): string | null;
export function runBuildGate(config: BuildLevelsConfig, runner: CommandRunner): BuildGateResult;
