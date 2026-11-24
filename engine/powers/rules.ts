/**
 * The numbers and pure rules behind Sage's powers (SCOPE_PLAN §3): how far Listen reaches, how a trace brightens as
 * she nears it, and how what she casts (an ember orb, then a bolt from her staff) flies. No three.js, so it can be
 * tested on its own.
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

type Point = { x: number; y: number; z: number };

/**
 * What a click casts. Before the forest changes her it is an ember orb lobbed from her hand; once she is its guardian
 * it is a bolt from her staff. Both are one shape, so nothing downstream asks which she is.
 */
export type ProjectileKind = 'ember' | 'bolt';
export type ProjectileSpec = {
  kind: ProjectileKind;
  /** where it leaves her */
  from: 'hand' | 'staff';
  /** launch speed (m/s) and the pull on it (m/s²); with no pull it flies straight */
  speed: number;
  gravity: number;
  /** the path is lifted above where the camera looks, which is down at her shoulders (radians) */
  lift: number;
  minElevation: number;
  maxElevation: number;
  cooldownSeconds: number;
  /** one that has met nothing by then goes out */
  lifeSeconds: number;
  /** at most this many in the air at once */
  pool: number;
  /** sampled at least this often along its path, so it cannot pass through a trunk or a jar between two frames (m) */
  step: number;
  /** aim assist: a mission target within this angle of the camera's ray draws it (radians) */
  assistRadians: number;
  /** and no further from her than this (m) */
  assistRange: number;
};

const BOLT_SPEED = 70;
/** how far a bolt flies before it goes out (m) */
const BOLT_RANGE = 45;

export const PROJECTILES = {
  /** a soft arc from her hand: about 12 m on level ground */
  ember: {
    kind: 'ember',
    from: 'hand',
    speed: 12,
    gravity: 7,
    lift: 0.35,
    minElevation: -0.35,
    maxElevation: 0.9,
    cooldownSeconds: 0.6,
    lifeSeconds: 2.2,
    pool: 6,
    step: 0.2,
    assistRadians: (15 * Math.PI) / 180,
    assistRange: 22,
  },
  /** fast and straight from the staff: at the camera's resting pitch it meets level ground about 20 m ahead */
  bolt: {
    kind: 'bolt',
    from: 'staff',
    speed: BOLT_SPEED,
    gravity: 0,
    lift: 0.1,
    minElevation: -0.9,
    maxElevation: 0.9,
    cooldownSeconds: 0.25,
    lifeSeconds: BOLT_RANGE / BOLT_SPEED,
    pool: 4,
    step: 0.2,
    // narrower than the orb's: at this reach 15° would take in half the valley
    assistRadians: (12 * Math.PI) / 180,
    assistRange: 40,
  },
} as const satisfies Record<ProjectileKind, ProjectileSpec>;
export const EMBER: ProjectileSpec = PROJECTILES.ember;
export const BOLT: ProjectileSpec = PROJECTILES.bolt;
/** the most of any kind in the air at once */
export const PROJECTILE_POOL = Math.max(EMBER.pool, BOLT.pool);

/** the guardian casts bolts from her staff; before that, embers from her hand */
export const projectileFor = (transformed: boolean): ProjectileSpec => (transformed ? BOLT : EMBER);

/** how far one can get before it goes out, along its path (m) */
export const projectileReach = (spec: ProjectileSpec) => spec.speed * spec.lifeSeconds;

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
 * The launch velocity from the way the camera looks (a unit vector, y up). The camera sits behind and above her
 * looking down at her shoulders, so the path is lifted by `spec.lift` and kept between sensible elevations.
 */
export function launchVelocity(spec: ProjectileSpec, look: Point, out: Point = { x: 0, y: 0, z: 0 }): Point {
  const flat = Math.hypot(look.x, look.z) || 1;
  const elevation = Math.min(spec.maxElevation, Math.max(spec.minElevation, Math.asin(Math.max(-1, Math.min(1, look.y))) + spec.lift));
  const across = Math.cos(elevation) * spec.speed;
  const x = (look.x / flat) * across;
  const z = (look.z / flat) * across;
  out.x = x;
  out.y = Math.sin(elevation) * spec.speed;
  out.z = z;
  return out;
}

/** where it is `t` seconds after leaving `from` at `velocity` */
export function projectileAt<P extends Point>(spec: ProjectileSpec, from: Point, velocity: Point, t: number, out: P): P {
  out.x = from.x + velocity.x * t;
  out.y = from.y + velocity.y * t - 0.5 * spec.gravity * t * t;
  out.z = from.z + velocity.z * t;
  return out;
}

/**
 * The way to look (a unit vector, as `launchVelocity` takes it) so that a cast from `from` reaches `target`: the low
 * arc that lands there, a long lob when it is out of reach, or the straight line when nothing pulls on it.
 */
export function lookToReach(spec: ProjectileSpec, from: Point, target: Point, out: Point = { x: 0, y: 0, z: 0 }): Point {
  const dx = target.x - from.x;
  const dz = target.z - from.z;
  const across = Math.max(Math.hypot(dx, dz), 1e-3);
  const rise = target.y - from.y;
  let elevation = Math.atan2(rise, across);
  if (spec.gravity > 1e-6) {
    const v2 = spec.speed * spec.speed;
    const reach = v2 * v2 - spec.gravity * (spec.gravity * across * across + 2 * rise * v2);
    elevation = reach >= 0 ? Math.atan((v2 - Math.sqrt(reach)) / (spec.gravity * across)) : Math.PI / 4;
  }
  const look = elevation - spec.lift;
  out.x = (dx / across) * Math.cos(look);
  out.y = Math.sin(look);
  out.z = (dz / across) * Math.cos(look);
  return out;
}

/** a cast is allowed once the last one is far enough behind */
export const castReady = (spec: ProjectileSpec, now: number, lastCast: number) => now - lastCast >= spec.cooldownSeconds - 1e-6;

/**
 * Sweep its path from `t0` to `t1` seconds after launch, in samples no more than `spec.step` apart, and stop at the
 * first one `meets` calls solid: `out` is that point and its time is returned. -1 when the stretch is clear (`out` is
 * then where it is at `t1`). However far one frame carries it, nothing wider than a step is passed through.
 */
export function firstMeeting<P extends Point>(spec: ProjectileSpec, from: Point, velocity: Point, t0: number, t1: number, meets: (at: P) => boolean, out: P): number {
  const metres = Math.hypot(velocity.x, velocity.y, velocity.z) * (t1 - t0);
  const samples = Math.max(1, Math.ceil(metres / spec.step));
  for (let s = 1; s <= samples; s++) {
    const t = t0 + ((t1 - t0) * s) / samples;
    if (meets(projectileAt(spec, from, velocity, t, out))) return t;
  }
  return -1;
}

/**
 * Aim assist (SCOPE_PLAN §2: hard means thinking, never reflexes): the mission target the cast should go to, as the
 * index into `targets`, or -1 to fly straight. A target counts when it lies within `maxRadians` of the camera's ray
 * (from `eye` along unit `ray`) and within `range` of her; of those, the one nearest the ray wins, and the nearer
 * one breaks a tie. Only the first `count` targets are read, so a caller can reuse a longer pool.
 */
export function pickAimTarget(eye: Point, ray: Point, sage: Point, targets: readonly Point[], maxRadians: number, range: number, count = targets.length): number {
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
