import type { Skill } from '@skillbase/core';
import type { Disposable, StatusBarHandle } from './vscodeApi.js';

export class StatusBarController implements Disposable {
  constructor(private readonly item: StatusBarHandle) {
    this.item.setText('$(extensions) Skills: …');
    this.item.setTooltip('SkillBase: loading skills');
    this.item.show();
  }

  update(skills: readonly Skill[]): void {
    const enabledCount = skills.filter((s) => s.physicalState === 'active').length;
    const disabledCount = skills.filter((s) => s.physicalState === 'disabled').length;
    const conflictCount = new Set(
      skills.filter((s) => s.isConflicted).map((s) => `${s.scopeId}\0${s.name}`),
    ).size;

    if (conflictCount > 0) {
      this.item.setText(`$(warning) Skills: ${enabledCount} active (${conflictCount} conflict)`);
      this.item.setTooltip(
        `SkillBase — ${enabledCount} enabled, ${disabledCount} disabled, ${conflictCount} conflicts require resolution.`,
      );
      this.item.setWarning(true);
    } else {
      this.item.setText(`$(extensions) Skills: ${enabledCount} active`);
      this.item.setTooltip(`SkillBase — ${enabledCount} enabled, ${disabledCount} disabled.`);
      this.item.setWarning(false);
    }
  }

  dispose(): void {
    this.item.dispose();
  }
}
