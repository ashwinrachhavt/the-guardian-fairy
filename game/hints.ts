/**
 * Never stuck (SCOPE_PLAN §2.3): the longer she goes without progress in a chapter, the plainer the help. First the
 * chickadee flies to the answer, then the line at the top says what to do, then the answer itself glows. Any progress
 * starts the wait again. Pure rules; each mission decides what "the answer" is and shows it.
 */
export const HINT_STAGES = ['none', 'chickadee', 'line', 'glow'] as const;
export type HintStage = (typeof HINT_STAGES)[number];

/** seconds without progress before each stage: the chickadee at about a minute, the glow at about two */
export const HINT_SECONDS = { chickadee: 60, line: 90, glow: 120 } as const;

export function hintStage(stuckSeconds: number): HintStage {
  if (stuckSeconds >= HINT_SECONDS.glow) return 'glow';
  if (stuckSeconds >= HINT_SECONDS.line) return 'line';
  if (stuckSeconds >= HINT_SECONDS.chickadee) return 'chickadee';
  return 'none';
}

/** a stage reached already includes every stage before it */
export const hintAtLeast = (stage: HintStage, wanted: HintStage) => HINT_STAGES.indexOf(stage) >= HINT_STAGES.indexOf(wanted);

/**
 * A wait for help that missions run while their chapter lasts: `tick` is called with game seconds as they pass,
 * `progress` starts the wait again, and `stage` says how far the help has gone. It holds no timers of its own.
 */
export class HintClock {
  private stuck = 0;

  get seconds(): number {
    return this.stuck;
  }

  get stage(): HintStage {
    return hintStage(this.stuck);
  }

  /** returns the stage reached by this tick, or null when the stage did not change */
  tick(seconds: number): HintStage | null {
    const before = this.stage;
    this.stuck += seconds;
    const after = this.stage;
    return after === before ? null : after;
  }

  progress() {
    this.stuck = 0;
  }
}
