import { describe, expect, it } from 'vitest';
import { HINT_SECONDS, HintClock, hintAtLeast, hintStage } from '@/game/hints';

describe('help that escalates (SCOPE_PLAN §2.3)', () => {
  it('waits, then sends the chickadee, then says the line, then shows the answer', () => {
    expect(hintStage(0)).toBe('none');
    expect(hintStage(HINT_SECONDS.chickadee - 1)).toBe('none');
    expect(hintStage(HINT_SECONDS.chickadee)).toBe('chickadee');
    expect(hintStage(HINT_SECONDS.line)).toBe('line');
    expect(hintStage(HINT_SECONDS.glow)).toBe('glow');
    expect(HINT_SECONDS.chickadee).toBeGreaterThanOrEqual(45);
    expect(HINT_SECONDS.glow).toBeLessThanOrEqual(130);
  });

  it('reports each stage once as the seconds pass, and starts again on progress', () => {
    const clock = new HintClock();
    const reached: string[] = [];
    for (let t = 0; t < HINT_SECONDS.glow + 10; t++) {
      const stage = clock.tick(1);
      if (stage) reached.push(stage);
    }
    expect(reached).toEqual(['chickadee', 'line', 'glow']);
    clock.progress();
    expect(clock.stage).toBe('none');
    expect(clock.tick(1)).toBeNull();
  });

  it('counts a later stage as including the earlier ones', () => {
    expect(hintAtLeast('glow', 'line')).toBe(true);
    expect(hintAtLeast('chickadee', 'glow')).toBe(false);
  });
});
