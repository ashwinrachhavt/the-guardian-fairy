/**
 * The numbers and pure rules behind Sage's powers (SCOPE_PLAN §3): how far Listen reaches, how a trace brightens as
 * she nears it, and how an ember orb leaves her hand and falls. No three.js, so it can be tested on its own.
 */
import type { Power, Powers } from '@/game/story/state';

export const LISTEN = {
  /** before the transformation she hears only what is close, and it comes and goes */
  faintReach: 6,
  /** after it, the whole clearing around her */
  fullReach: 18,
  /** a trace brightens over this last stretch as she comes into reach of it (m) */
  edge: 2.5,
  /** how long the world takes to dim or come back when Q goes down or up (the dimming itself: core/grade, audio/mix) */
  fadeSeconds: 0.35,
} as const;

export const ORB = {
  /** launch speed (m/s) and the gentle gravity of the arc (m/s²): about 12 m on level ground */
  speed: 12,
  gravity: 7,
  /** the arc is lifted above where the camera looks, which is down at her shoulders */
  lift: 0.35,
  minElevation: -0.35,
  maxElevation: 0.9,
  cooldownSeconds: 0.6,
  /** an orb that has met nothing by then goes out */
  lifeSeconds: 2.2,
  /** at most this many in the air at once */
  pool: 6,
  /** sampled at least this often along its path, so it cannot pass through a trunk (m) */
  step: 0.2,
  /** aim assist: a mission target within this angle of the camera's ray draws the orb to it (radians, about 15°) */
  assistRadians: (15 * Math.PI) / 180,
  /** and no further from her than a long lob carries (m) */
  assistRange: 22,
} as const;

/** how far Listen reaches: short before the forest has changed her, wide after */
export const listenReach = (transformed: boolean) => (transformed ? LISTEN.fullReach : LISTEN.faintReach);

/** 0..1: how brightly a trace `distance` metres away shows while Listen is at `level` (0..1) */
export function traceGlow(distance: number, reach: number, level: number): number {
  const inside = Math.min(1, Math.max(0, (reach - distance) / LISTEN.edge));
  return inside * Math.min(1, Math.max(0, level));
}

/** the faint Listen of before the transformation wavers like a voice heard through water; after it, it holds steady */
export function listenFlicker(elapsed: number, transformed: boolean, phase = 0): number {
  if (transformed) return 1;
  const wave = Math.sin(elapsed * 7.3 + phase) * 0.5 + Math.sin(elapsed * 2.9 + phase * 1.7) * 0.5;
  return 0.55 + 0.45 * (wave * 0.5 + 0.5);
}

/** what the player may use: what the story has given her, plus anything a test has granted */
export function usablePowers(story: Powers, granted: ReadonlySet<Power>): Powers {
  return { listen: story.listen || granted.has('listen'), orb: story.orb || granted.has('orb'), levitate: story.levitate || granted.has('levitate') };
}

/**
 * The orb's launch velocity from the way the camera looks (a unit vector, y up). The camera sits behind and above
 * her looking down at her shoulders, so the arc is lifted by ORB.lift and kept between sensible elevations.
 */
export function orbLaunch(look: { x: number; y: number; z: number }): { x: number; y: number; z: number } {
  const flat = Math.hypot(look.x, look.z) || 1;
  const elevation = Math.min(ORB.maxElevation, Math.max(ORB.minElevation, Math.asin(Math.max(-1, Math.min(1, look.y))) + ORB.lift));
  const across = Math.cos(elevation) * ORB.speed;
  return { x: (look.x / flat) * across, y: Math.sin(elevation) * ORB.speed, z: (look.z / flat) * across };
}

/** where an orb is `t` seconds after leaving `from` at `velocity` */
export function orbAt(from: { x: number; y: number; z: number }, velocity: { x: number; y: number; z: number }, t: number, out: { x: number; y: number; z: number }) {
  out.x = from.x + velocity.x * t;
  out.y = from.y + velocity.y * t - 0.5 * ORB.gravity * t * t;
  out.z = from.z + velocity.z * t;
  return out;
}

/** a cast is allowed once the last one is far enough behind */
export const orbReady = (now: number, lastCast: number) => now - lastCast >= ORB.cooldownSeconds - 1e-6;

type Point = { x: number; y: number; z: number };

/**
 * Aim assist (SCOPE_PLAN §2: hard means thinking, never reflexes): the mission target the orb should go to, as the
 * index into `targets`, or -1 to fly straight. A target counts when it lies within `maxRadians` of the camera's ray
 * (from `eye` along unit `ray`) and within `range` of her; of those, the one nearest the ray wins, and the nearer
 * one breaks a tie. Only the first `count` targets are read, so a caller can reuse a longer pool.
 */
export function pickAimTarget(eye: Point, ray: Point, sage: Point, targets: readonly Point[], maxRadians = ORB.assistRadians, range = ORB.assistRange, count = targets.length): number {
  const minCos = Math.cos(maxRadians);
  let best = -1;
  let bestCos = minCos;
  let bestDistance = Infinity;
  for (let i = 0; i < Math.min(count, targets.length); i++) {
    const t = targets[i]!;
    if (Math.hypot(t.x - sage.x, t.z - sage.z) > range) continue;
    const dx = t.x - eye.x;
    const dy = t.y - eye.y;
    const dz = t.z - eye.z;
    const distance = Math.hypot(dx, dy, dz);
    if (distance < 1e-6) continue;
    const cos = (dx * ray.x + dy * ray.y + dz * ray.z) / distance;
    if (cos < minCos) continue;
    if (cos > bestCos + 1e-4 || (Math.abs(cos - bestCos) <= 1e-4 && distance < bestDistance)) {
      best = i;
      bestCos = cos;
      bestDistance = distance;
    }
  }
  return best;
}
