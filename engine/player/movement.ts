/**
 * Sage's vertical movement as a small state machine: on the ground, in a jump, falling, levitating (Space held in the
 * air, once the forest has given her the power) and gliding down after she lets go (DECISIONS E15, E22).
 * Only height lives here. Where she may go sideways stays with the Player and the world's colliders, at every height,
 * so no power can carry her over a trunk, a thicket, the mist wall or the valley's edge.
 * Pure arithmetic, no three.js: the state is changed in place so a frame allocates nothing.
 */

export type Levitation = { enabled: boolean; ceilingMeters: number };

export type Vertical =
  | { kind: 'grounded'; landing: number }
  | { kind: 'jumping'; vy: number }
  | { kind: 'falling'; vy: number }
  | { kind: 'levitating'; vy: number }
  | { kind: 'gliding'; vy: number };

export type VerticalKind = Vertical['kind'];

/** her height (m) and how she is moving up or down */
export type Body = { y: number; vertical: Vertical };

export type VerticalInput = {
  dt: number;
  /** Space went down this frame */
  jumpPressed: boolean;
  /** Space is down */
  jumpHeld: boolean;
  /** the height her feet would rest at where she is now: the ground, or the top of a rock or log */
  support: number;
  levitation: Levitation;
  /** the highest her feet may rise here whatever the ceiling: rock overhead (the keeper's cave). Absent: open sky */
  roof?: number;
};

export const VERTICAL = {
  /** take-off speed and gravity: a hop of about 0.8 m that lasts about 0.7 s */
  jumpSpeed: 4.4,
  gravity: 12,
  /** a drop deeper than this is a fall, not a step down */
  dropHeight: 0.45,
  landSeconds: 0.35,
  /** how fast she rises while Space is held (m/s); she slows into a hover under the ceiling */
  riseSpeed: 2.4,
  /** how quickly her rise eases into the hover, per second */
  hoverEase: 2.2,
  /** the slow fall of a glide (m/s) */
  glideSpeed: 1,
  /** how quickly a fall turns into a glide, per second */
  glideEase: 4,
  /** how quickly she eases onto ground a step up or down, per second */
  settle: 20,
};

export const NO_LEVITATION: Levitation = { enabled: false, ceilingMeters: 0 };

function assertNever(v: never): never {
  throw new Error(`unhandled vertical state ${JSON.stringify(v)}`);
}

export function isAirborne(v: Vertical): boolean {
  return v.kind !== 'grounded';
}

/** her vertical speed (m/s, up is positive): zero on the ground */
export function verticalSpeed(v: Vertical): number {
  return v.kind === 'grounded' ? 0 : v.vy;
}

const ease = (rate: number, dt: number) => 1 - Math.exp(-dt * rate);

/** advance her height by one frame; `body.vertical` may be replaced by the next state */
export function stepVertical(body: Body, input: VerticalInput): void {
  const { dt, support, levitation, roof = Infinity } = input;
  const v = body.vertical;
  const canLevitate = levitation.enabled && levitation.ceilingMeters > 0;
  const ceiling = Math.min(support + levitation.ceilingMeters, Math.max(roof, support));
  switch (v.kind) {
    case 'grounded': {
      v.landing = Math.max(0, v.landing - dt);
      if (input.jumpPressed) {
        body.vertical = { kind: 'jumping', vy: VERTICAL.jumpSpeed };
        ballistic(body, dt, support);
        return;
      }
      // stepping off an edge is a fall; anything gentler she eases onto
      if (support < body.y - VERTICAL.dropHeight) {
        body.vertical = { kind: 'falling', vy: 0 };
        return;
      }
      body.y += (support - body.y) * ease(VERTICAL.settle, dt);
      return;
    }
    case 'jumping':
    case 'falling': {
      // holding Space past the top of a jump, or through a fall, lifts her when she has the power
      const lift = canLevitate && input.jumpHeld && (v.kind === 'falling' || v.vy <= 0 || input.jumpPressed);
      if (lift) {
        body.vertical = { kind: 'levitating', vy: Math.max(0, v.vy) };
        levitate(body, dt, support, ceiling);
        return;
      }
      if (v.kind === 'jumping' && v.vy <= 0) body.vertical = { kind: 'falling', vy: v.vy };
      ballistic(body, dt, support);
      return;
    }
    case 'levitating': {
      if (!canLevitate) {
        body.vertical = { kind: 'falling', vy: Math.min(0, v.vy) };
        ballistic(body, dt, support);
        return;
      }
      if (!input.jumpHeld) {
        body.vertical = { kind: 'gliding', vy: Math.min(0, v.vy) };
        glide(body, dt, support);
        return;
      }
      levitate(body, dt, support, ceiling);
      return;
    }
    case 'gliding': {
      if (!canLevitate) {
        body.vertical = { kind: 'falling', vy: v.vy };
        ballistic(body, dt, support);
        return;
      }
      if (input.jumpPressed) {
        body.vertical = { kind: 'levitating', vy: Math.max(0, v.vy) };
        levitate(body, dt, support, ceiling);
        return;
      }
      glide(body, dt, support);
      return;
    }
    default:
      assertNever(v);
  }
}

/** a jump or a fall under gravity, landing on the support */
function ballistic(body: Body, dt: number, support: number) {
  const v = body.vertical;
  if (v.kind !== 'jumping' && v.kind !== 'falling') return;
  body.y += v.vy * dt;
  v.vy -= VERTICAL.gravity * dt;
  if (v.kind === 'jumping' && v.vy <= 0) body.vertical = { kind: 'falling', vy: v.vy };
  land(body, support);
}

/** up toward the ceiling, slowing into a hover; never above it, and down gently if the ground falls away under her */
function levitate(body: Body, dt: number, support: number, ceiling: number) {
  const v = body.vertical;
  if (v.kind !== 'levitating') return;
  const gap = ceiling - body.y;
  const want = gap >= 0 ? Math.min(VERTICAL.riseSpeed, gap * VERTICAL.hoverEase) : Math.max(-VERTICAL.glideSpeed * 2, gap * VERTICAL.hoverEase);
  v.vy += (want - v.vy) * ease(8, dt);
  body.y += v.vy * dt;
  if (gap >= 0 && body.y > ceiling) {
    body.y = ceiling;
    v.vy = Math.min(v.vy, 0);
  }
  // rising ground (a slope, a rock) carries her up with it
  if (body.y < support) body.y = support;
}

/** a slow, steady fall that lands softly */
function glide(body: Body, dt: number, support: number) {
  const v = body.vertical;
  if (v.kind !== 'gliding') return;
  v.vy += (-VERTICAL.glideSpeed - v.vy) * ease(VERTICAL.glideEase, dt);
  body.y += v.vy * dt;
  land(body, support);
}

function land(body: Body, support: number) {
  const v = body.vertical;
  if (v.kind === 'grounded' || body.y > support || v.vy > 0) return;
  body.y = support;
  body.vertical = { kind: 'grounded', landing: VERTICAL.landSeconds };
}
