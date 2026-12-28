const PLACEHOLDER_PATTERN = /^<.*>$/;

function isUnsetCommand(command) {
  if (typeof command !== 'string') {
    return true;
  }
  const trimmed = command.trim();
  return trimmed.length === 0 || PLACEHOLDER_PATTERN.test(trimmed);
}

export function validateBuildConfig(config) {
  if (!config || typeof config !== 'object') {
    return 'Missing or invalid build-levels configuration.';
  }

  if (!config.unit || typeof config.unit !== 'object') {
    return 'Invalid configuration: Unit test level is missing.';
  }

  if (config.unit.required === false) {
    return 'Invalid configuration: Unit test level is mandatory and cannot be optional.';
  }

  const unitName = typeof config.unit.name === 'string' ? config.unit.name.trim() : '';
  if (unitName.length === 0) {
    return 'Invalid configuration: Unit test level must have a name.';
  }

  if (isUnsetCommand(config.unit.command)) {
    return `Invalid configuration: Required level "${unitName}" has an unset or placeholder command.`;
  }

  if (!Array.isArray(config.otherLevels)) {
    return 'Invalid configuration: otherLevels must be an array.';
  }

  const seenNames = new Set([unitName.toLowerCase()]);

  for (const level of config.otherLevels) {
    if (!level || typeof level !== 'object') {
      return 'Invalid configuration: Each entry in otherLevels must be an object.';
    }

    const name = typeof level.name === 'string' ? level.name.trim() : '';
    if (name.length === 0) {
      return 'Invalid configuration: Every test level must have a non-empty name.';
    }

    const key = name.toLowerCase();
    if (seenNames.has(key)) {
      return `Invalid configuration: Duplicate test level name "${name}".`;
    }
    seenNames.add(key);

    if (typeof level.required !== 'boolean') {
      return `Invalid configuration: Level "${name}" must set required to true or false.`;
    }

    if (level.required && isUnsetCommand(level.command)) {
      return `Invalid configuration: Required level "${name}" has an unset or placeholder command.`;
    }
  }

  if (isUnsetCommand(config.buildCommand)) {
    return 'Invalid configuration: buildCommand is missing or unset.';
  }

  return null;
}

function detectsZeroTests(result) {
  if (result.zeroTests === true) {
    return true;
  }
  const combined = `${result.stdout ?? ''}\n${result.stderr ?? ''}`;
  return /No test files found|0 passed \(0\)/i.test(combined);
}

export function runBuildGate(config, runner) {
  const messages = [];
  const configError = validateBuildConfig(config);
  if (configError !== null) {
    messages.push(configError);
    return { exitCode: 1, messages };
  }

  const orderedLevels = [
    { name: config.unit.name.trim(), command: config.unit.command.trim(), required: true },
    ...config.otherLevels.map((level) => ({
      name: level.name.trim(),
      command: typeof level.command === 'string' ? level.command.trim() : '',
      required: level.required,
    })),
  ];

  for (const level of orderedLevels) {
    if (!level.required) {
      messages.push(`Skipped optional level: ${level.name}`);
      continue;
    }

    messages.push(`Running required level: ${level.name} (${level.command})`);
    const result = runner(level.command);

    if (result.notFound === true || result.exitCode === 127) {
      messages.push(
        `Failed required level: ${level.name} — command or tool unavailable (${level.command}).`,
      );
      return { exitCode: 1, messages };
    }

    if (detectsZeroTests(result)) {
      messages.push(`Failed required level: ${level.name} — runner detected zero tests.`);
      return { exitCode: 1, messages };
    }

    if (result.exitCode !== 0) {
      messages.push(`Failed required level: ${level.name} (exit code ${result.exitCode}).`);
      return { exitCode: result.exitCode, messages };
    }

    messages.push(`Passed required level: ${level.name}`);
  }

  const buildCommand = config.buildCommand.trim();
  messages.push(`Running build: ${buildCommand}`);
  const buildResult = runner(buildCommand);
  if (buildResult.exitCode !== 0) {
    messages.push(`Build failed (exit code ${buildResult.exitCode}).`);
    return { exitCode: buildResult.exitCode, messages };
  }

  messages.push('Build succeeded.');
  return { exitCode: 0, messages };
}
