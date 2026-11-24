/**
 * Boots the engine for a scene and wires input, world, player, camera and lighting into one frame loop.
 * The only engine entry point the React layer calls.
 */
import * as THREE from 'three/webgpu';
import { Engine, type FrameStats } from './core/Engine';
import { Input, type Intent } from './core/Input';
import { Assets } from './core/assets';
import { drawBreakdown, type DrawRow } from './core/drawBreakdown';
import { Reach } from './core/reach';
import { readParams, TIMES_OF_DAY, type Params, type TimeOfDay } from './core/params';
import { KNOBS, withOverrides, cleanGpuName, guessTier, webglRendererName } from './core/quality';
import { Lighting } from './sky/Lighting';
import { GRADE } from './core/grade';
import { Ambience } from './audio/Ambience';
import { ShotPlayer, type CinematicShot } from './cinematics/ShotPlayer';
import { SHOTS } from '@/content/cinematics/shots';
import { buildValley, type Valley } from './world/valley/ValleyScene';
import { HEAL_SITES, WorldState, type HealSite, type WorldLook } from './world/WorldState';
import { creekDistance, creekX, DEN, HEAD_OF_VALLEY_Z, inPlayArea, onDenLedge, ANIMALS_AT_HOME, ANIMALS_WANDERED, GROVE_HIDES, GROVE_HIDE_SOUTH_LIMIT, PLUNGE_POOL, scatterValley, SITES, SPOTS, TRAIL, VALLEY, waterHalfWidth } from './world/valley/layout';
import { waterLevelAt } from './world/valley/creek';
import { Colliders } from './world/Colliders';
import { Standables } from './world/Standables';
import { MOVEMENT, Player, type ClipInfo, type Ground } from './player/Player';
import { CameraRig, type CameraWorld } from './player/CameraRig';
import { OUTFITS, type Outfit } from './player/appearance';
import { Tweens } from './core/Tweens';
import { Motes } from './fx/Motes';
import type { VerticalKind } from './player/movement';
import { LevitationWisp } from './fx/LevitationWisp';
import { Atmosphere } from './fx/Atmosphere';
import { Words } from './fx/Words';
import { Markers } from './fx/Markers';
import { WordStones } from './fx/WordStones';
import { GroveObjects, type GroveObjectKind } from './fx/GroveObjects';
import { Finds } from './fx/Finds';
import { buildHairBloom } from './fx/HairBloom';
import { Chickadee } from './actors/Chickadee';
import { Animals, type AnimalId } from './actors/Animals';
import { Den } from './actors/Den';
import { VoiceWisps } from './fx/VoiceWisps';
import { buildDenLedge } from './world/valley/denLedge';
import { buildDenCave, underCaveRoof } from './world/valley/denCave';
import { ledgeDressing } from './world/valley/ledgeDressing';
import { glowBall } from './powers/glow';
import { Keepsakes } from './fx/Keepsakes';
import { listenReach, traceGlow } from './powers/rules';
import { Reticle } from './powers/Reticle';
import { GrannySpirit, SPIRIT_HEIGHT } from './actors/GrannySpirit';
import { Powers } from './powers/Powers';
import type { OrbProbe } from './powers/Projectiles';
import { buildBookstore } from './interiors/Bookstore';
import { hidingSpot } from './world/valley/hides';
import { ORIGIN, resolveInRoom, ROOM, SHOP_SPAWN, wallDistance, WINDOW_SILL } from './interiors/layout';
import { LENS_CLEAR, LENS_CLEAR_PLAY, SHOT_CLEAR, VIEW_TARGET } from './veg/viewClearance';
import type { EngineApi, LaidFind, OrbHit, WordStonesLaid, Zone } from '@/game/EngineApi';
import type { Power } from '@/game/story/state';
import { loadSettings } from '@/game/settings';
import { perchRocks, STONES } from '@/game/wanderFinds';
import { givenSpot } from '@/game/groveObjects';
import { NOTE_PAGE_COUNT } from '@/game/story/state';

export type GameStatus =
  | { kind: 'loading'; step: string }
  | { kind: 'ready'; backend: FrameStats['backend']; tier: string; gpu: string }
  /** an authored shot is playing: the UI letterboxes and hides prompts */
  | { kind: 'cinematic'; active: boolean }
  /** what E would do here, or null when there is nothing to do */
  | { kind: 'prompt'; text: string | null }
  /** where the chickadee is, in degrees right of the view direction (negative = left), or null when it is absent */
  | { kind: 'guide'; bearingDegrees: number | null }
  /** where the next step is, relative to the view, or null when there is none or guidance is off */
  | { kind: 'waypoint'; mark: { bearingDegrees: number; metres: number } | null }
  | { kind: 'error'; message: string };

export type GameHandle = {
  /** present when ?debug=1 (or in dev); the React layer publishes it as window.__sage for the mounted game only */
  debug: DebugApi | null;
  /** the story's handle on the world */
  api: EngineApi;
  dispose(): void;
};

export type DebugApi = {
  params: Params;
  spots: string[];
  teleport(spot: string): boolean;
  enterPlace(place: 'bookstore' | 'forest'): void;
  /** put Sage at any point, facing a camera yaw */
  place(x: number, z: number, yaw: number): void;
  setTimeOfDay(tod: TimeOfDay): void;
  walk(seconds: number, intent: Partial<Intent>): void;
  /** walk (not teleport) to a point, steering straight at it; resolves on arrival (recordings) */
  walkTo(x: number, z: number): Promise<void>;
  freeze(on: boolean): void;
  /** the height she would stand at here: the ground, or the top of a rock or log */
  groundAt(x: number, z: number): number;
  /** the solid things nearest Sage: where each is and how far its top stands above the ground there (m) */
  solidsNear(count: number): { x: number; z: number; rise: number }[];
  /** points on the trail where something solid stands too high to walk over (should be empty) */
  trailObstacles(): { x: number; z: number; rise: number }[];
  keeperPose(pose: 'hunched' | 'turned' | 'open'): void;
  /** turn the keeper's named bones by hand, in radians about each bone's own axes (for finding a pose) */
  keeperTune(turns: Record<string, [number, number, number]>): void;
  /** where the story's next step is, if guidance is showing one */
  waypoint(): { x: number; z: number } | null;
  /** the real bush or trunk the arrival would choose near a spot */
  plantNear: EngineApi['plantNear'];
  /** where the river's word-stones and their stepping stones came to rest (null until the story lays them out) */
  wordStones(): WordStonesLaid | null;
  /** where the grove's answers lie (her hand and the trees excluded), and the one she carries */
  groveObjects(): { lying: { kind: GroveObjectKind; x: number; z: number }[]; held: GroveObjectKind | null };
  /** Granny's spirit at a point for a while (dawn) */
  grannyAppear(at: { x: number; z: number }, seconds: number): void;
  /** the chickadee's two-note song */
  feeBee(): void;
  setOutfit(name: Outfit): void;
  shots: string[];
  playShot(id: string): boolean;
  shotActive(): boolean;
  /** any authored moment is on screen: a shot, a look, the transformation, a level opening */
  letterboxed(): boolean;
  cameraState(): { position: number[]; direction: number[] };
  setLook(look: WorldLook): void;
  /** raw world uniforms for tuning: hollow 0..1, glass 0..1, creek flow front (z), healing radii (m) */
  setWorld(values: { hollow?: number; glass?: number; flowFront?: number; heal?: Partial<Record<HealSite, number>> }): void;
  /** hold the camera at a world position looking at a target (close-ups, authored shots) */
  cameraPose(position: [number, number, number], target: [number, number, number]): void;
  cameraFollow(): void;
  state(): {
    position: number[];
    heading: number;
    speed: number;
    tod: TimeOfDay;
    cameraYaw: number;
    outfit: Outfit;
    chickadee: number[] | null;
    movement: VerticalKind;
    /** where the mist wall stands (z), or null when there is none */
    mistFront: number | null;
    /** how many levitation petals and motes have been let go */
    wisps: number;
    /** where the camera is (world) */
    camera: number[];
  };
  /** give or take the levitation power (the story does this at the transformation); the ceiling is in metres */
  levitation(enabled: boolean, ceilingMeters?: number): void;
  stats(): FrameStats & { cpuMs: number; elapsed: number; tier: string; gpu: string; world: ReturnType<Valley['stats']> };
  /** one frame's draw calls and triangles by pass and scene group */
  drawBreakdown(): Promise<DrawRow[]>;
  /** a power without its trial, for testing ('all' for every one); ?powers=all does the same from the start */
  grantPower(power: Power | 'all'): void;
  /** what she may use now: the story's powers plus any granted */
  powers(): Record<Power, boolean>;
  /** hold Listen (true) or let it go (false), as if Q were held */
  listen(on: boolean): void;
  /** every Listen trace and whether it is glowing now */
  traces(): { id: string; kind: string; x: number; z: number; revealed: boolean }[];
  /** send an ember orb the way the camera looks, as a click would; false if she cannot (no power, recharging, held) */
  castOrb(): boolean;
  /** send an orb from her hand to land on a point (captures and checks: the world answers as to any orb) */
  castOrbAt(x: number, y: number, z: number): boolean;
  /** how many leaves and petals orbs have knocked loose */
  orbScatter(): number;
  /** what the last orb landed on */
  lastOrbHit(): OrbHit | null;
  /** free roam: the hidden things still lying in the valley, where they came to rest */
  finds(): { id: string; x: number; y: number; z: number }[];
  /** send an orb on the arc that lands at a point, as a player aiming at it would; false if she cannot */
  castOrbToward(x: number, y: number, z: number): boolean;
  /** the den's jars not yet broken open */
  jars(): { x: number; y: number; z: number }[];
  /** the height of the keeper's ledge top */
  ledgeTop(): number;
  /** canopy trees and thickets within `reach` m of a point, nearest first (camera and foliage captures) */
  plantsNear(x: number, z: number, reach: number): { kind: string; x: number; z: number; scale: number }[];
  /** the story's handle on the world, for driving authored moments from captures */
  api: EngineApi;
};

declare global {
  interface Window {
    __sage?: DebugApi;
    /** the live story state (debug and the playthrough script) */
    __story?: () => import('@/game/story/state').StoryState;
  }
}

/** where the picked bloom sits, from her head bone (m): out to her left, up, and forward of the ear */
const HAIR_BLOOM = { out: 0.088, up: 0.1, forward: 0.025, scale: 0.85 };
/** how far from her the carried voice circles (m): its halo is 0.22 m, so it clears her hair and shoulders */
const WISP_ORBIT = 0.55;
/** a level opening: how far the lens goes out toward the mist (m), how high it rides, and how long it takes to rise and to come back */
/**
 * where Granny's spirit stands at dawn: beside the plunge pool, across the falls from the den (x, z), about 12 m from
 * where the chickadee leads Sage, so from the lens behind her the whole 13 m figure fills most of the frame
 */
const DAWN_SPIRIT = { x: creekX(PLUNGE_POOL.z) + 5.5, z: PLUNGE_POOL.z + 0.5 };
/** how wide the corridor of foliage cleared between the lens and her is (m): her raised hand is 4.8 m off her middle */
const SPIRIT_CLEAR_RADIUS = 6;
/** the lens for her: metres behind Sage and to her side, height above the ground, and where it aims (m, share of her height) */
const SPIRIT_VIEW = { back: 6, side: 2.8, height: 0.45, aimAside: 2.5, aimUp: 0.55 };
/** the transformation's lens: metres from her, height of what it circles, the arc it sweeps in front of her (rad) */
const TRANSFORM_VIEW = { distance: 3.3, centre: 1.0, pitch: 0.06, arc: 1.9, still: 0.35 };
/** the transformation's light: a warm key from the lens side and a pink rim behind her (intensity, candela) */
const TRANSFORM_LIGHT = { key: 9, rim: 16, fadeSeconds: 1.2 };
/** foliage gives way this far from the lens (m) while an authored shot flies through the canopy */
const LENS_CLEAR_SHOT = { goneAt: 4.5, fadeTo: 6.5 };
/** her height and a hand over it: how far below a rock roof her feet stay (m) */
const HEAD_CLEARANCE = 2;
/**
 * The release's lens, as offsets from the den (x, metres above the ledge top, z): first from over the plunge pool,
 * in past the edge of the falling water to the keeper and his jars in the cave, then drawn back and tilted up after the streams of light (seconds to arrive and return)
 */
const RELEASE_VIEW = {
  wide: { position: [4.6, 0.7, 9.4], target: [-0.4, 1.4, 0.5] },
  away: { position: [7.5, 2.4, 14], target: [0, 5.5, 8] },
  inSeconds: 2.2,
  returnSeconds: 1.8,
} as const;
/** how long the camera looks at an animal's wrong-voice reaction (s) */
const ANIMAL_GLANCE_SECONDS = 1.6;
/** where on each animal an orb's aim settles, above what it stands on (m) */
const ANIMAL_AIM_HEIGHT: Record<AnimalId, number> = { deer: 0.8, frog: 0.25, raven: 0.3, hummingbird: 0.8 };
/** an animal, or one of the grove's things on the ground, is drawn within this of the camera (m, scaled by the tier) */
const ANIMAL_REACH_METRES = 110;
const GROVE_OBJECT_REACH_METRES = 90;
/** her head above her feet (m): the point foliage keeps clear of, seen from the lens */
const VIEW_HEAD_HEIGHT = 1.5;
const OPENING = { pushMetres: 16, height: 5.5, liftSeconds: 1.1, returnSeconds: 1.4, clearMetres: 4, lowHeight: 2.3 };
const IDLE_INTENT: Intent = { moveX: 0, moveY: 0, lookX: 0, lookY: 0, run: false, jump: false, jumpHeld: false, zoom: 0 };
const WALK_INTENT: Intent = { ...IDLE_INTENT, moveY: 1 };

export async function startGame(container: HTMLElement, report: (s: GameStatus) => void): Promise<GameHandle> {
  /** an authored moment is on screen (letterbox up, controls held) */
  let letterboxed = false;
  const onStatus = (s: GameStatus) => {
    if (s.kind === 'cinematic') letterboxed = s.active;
    report(s);
  };
  const params = readParams(window.location.search, process.env.NODE_ENV === 'production');
  const gpu = cleanGpuName(webglRendererName());
  const chosen = loadSettings(window.localStorage).tier;
  const tier = params.tier ?? (params.test ? 'high' : chosen !== 'auto' ? chosen : guessTier(gpu));
  const knobs = withOverrides(KNOBS[tier], params.knobs);

  onStatus({ kind: 'loading', step: 'Waking the renderer' });
  const engine = await Engine.create(container, knobs, params.forceWebGL);
  const assets = new Assets(engine.renderer);

  onStatus({ kind: 'loading', step: 'Growing the forest' });

  const outfitTextures = Object.fromEntries(
    await Promise.all(
      OUTFITS.map(async (name) => {
        const t = await assets.loadTexture(`/assets/character/outfits/body_${name}.webp`, { color: true, repeat: 1 });
        t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping;
        return [name, t] as const;
      }),
    ),
  ) as Record<Outfit, THREE.Texture>;
  const world = new WorldState();
  world.setLook(params.look);
  /** every placement the valley is grown with on this tier */
  const grown = scatterValley(knobs.density);
  /** and the authored rocks laid over it: what a small thing can be hidden beside */
  const landmarks = [...grown, ...perchRocks()];
  const [valley, character, clipInfo] = await Promise.all([
    // the grove's five things, the wandered animals and the stones on the ground are there to be seen: nothing low grows over them
    buildValley(assets, knobs, world, [...perchRocks(), ...ledgeDressing()], [...Object.values(GROVE_HIDES).map((hide) => hidingSpot(hide, landmarks, GROVE_HIDE_SOUTH_LIMIT)), ANIMALS_WANDERED.frog, ANIMALS_WANDERED.hummingbird,...Array.from({ length: NOTE_PAGE_COUNT }, (_, i) => givenSpot(i)), ...STONES.filter((s) => !s.perch)]),
    assets.loadGLTF('/assets/character/sage.glb'),
    fetch('/assets/character/sage.clips.json').then((r) => r.json() as Promise<Record<string, ClipInfo>>),
  ]);
  engine.scene.add(valley.group);
  // the keeper's ledge stands against the falls in every chapter; she stands on it like any rock
  const ledge = await buildDenLedge(valley.heightfield, assets, world);
  // and the cave over it, behind the falling water
  const cave = buildDenCave(valley.heightfield, ledge.top, ledge.material, tier !== 'low');
  engine.scene.add(ledge.mesh, cave.mesh);
  const colliders = new Colliders([...valley.colliders, ...cave.colliders]);
  const cameraBlockers = new Colliders([...valley.cameraBlockers, ...cave.colliders]);
  const standables = new Standables([...valley.standables, ledge.standable]);
  let place: 'forest' | 'bookstore' = 'forest';
  const ground: Ground = {
    heightAt: (x, z) => (place === 'bookstore' ? ORIGIN.y : valley.heightfield.heightAt(x, z)),
    standAt: (x, z, r) => (place === 'bookstore' ? ORIGIN.y : Math.max(valley.heightfield.heightAt(x, z), standables.topUnder(x, z, r))),
    resolve: (x, z, r) => {
      if (place === 'forest') return colliders.resolve(x, z, r);
      const p = resolveInRoom(x - ORIGIN.x, z - ORIGIN.z, r);
      return { x: p.x + ORIGIN.x, z: p.z + ORIGIN.z };
    },
    // the mist stops her going up the valley past it; if she is somehow beyond it already, she is free to walk out
    // the foot of the falls is the head of the valley: the slope above it is not hers to climb, but the keeper's ledge is
    // under the cave's roof she rises no higher than leaves her head clear of the rock
    roofAt: (x, z) => (place === 'forest' && underCaveRoof(x, z) ? cave.underside - HEAD_CLEARANCE : Infinity),
    contains: (x, z) => (place === 'bookstore' ? Math.abs(x - ORIGIN.x) < ROOM.halfX && Math.abs(z - ORIGIN.z) < ROOM.halfZ : inPlayArea(x, z) && (z > HEAD_OF_VALLEY_Z || onDenLedge(x, z)) && (z >= mistFront + 1.5 || player.position.z < mistFront + 1)),
  };
  const bookstore = buildBookstore();
  // only one place is drawn at a time
  bookstore.group.visible = false;
  engine.scene.add(bookstore.group);

  const lighting = new Lighting(engine.scene, knobs.shadowMapSize, knobs.shadows);
  let tod: TimeOfDay = params.tod;
  const applyLight = (next: TimeOfDay) => {
    lighting.apply(next, engine.renderer);
    valley.setSkyTint(lighting.current.skyColor);
  };
  applyLight(tod);

  const player = new Player(character, clipInfo, { curls: knobs.hairCurls, staffShadow: tier !== 'low' });
  let outfit: Outfit = 'forest';
  player.wear(outfitTextures[outfit]);
  engine.scene.add(player.root);
  const cameraWorld: CameraWorld = {
    groundAt: (x, z) => ground.heightAt(x, z),
    raycast: (from, dir, maxDist) => {
      const horizontal = Math.hypot(dir.x, dir.z);
      if (horizontal < 1e-3) return Infinity;
      if (place === 'bookstore') return Math.min(wallDistance(from.x - ORIGIN.x, from.z - ORIGIN.z, dir.x, dir.z), dir.y > 1e-3 ? (ROOM.height - 0.3 - from.y) / dir.y : Infinity);
      const xz = cameraBlockers.raycastXZ(from.x, from.z, dir.x, dir.z, maxDist * horizontal, 0.15);
      return xz / horizontal;
    },
  };
  const rig = new CameraRig(engine.camera, cameraWorld);
  const input = new Input(engine.renderer.domElement, !params.test);

  const teleport = (name: string) => {
    const spot = SPOTS[name];
    if (!spot) return false;
    player.place(spot.x, spot.z, spot.yaw, ground);
    rig.snapBehind(spot.yaw);
    return true;
  };
  teleport(params.spot && SPOTS[params.spot] ? params.spot : 'trailhead');
  engine.frozen = params.freeze;

  const ambience = new Ambience();
  player.onStep = (running) => ambience.footstep(running, creekDistance(player.position.x, player.position.z) < 2.6);
  const viewForward = new THREE.Vector3();
  // the bloom she may pick on the way in: it rides on her head bone, tucked into her curls above the ear
  const hairBloom = buildHairBloom();
  hairBloom.visible = false;
  const head = player.root.getObjectByName('Bip01_Head');
  if (head) {
    player.root.updateMatrixWorld(true);
    const at = head.getWorldPosition(new THREE.Vector3());
    // model forward is (sin h, 0, cos h); her left is forward turned a quarter turn about up
    const forward = new THREE.Vector3(Math.sin(player.heading), 0, Math.cos(player.heading));
    const left = new THREE.Vector3(forward.z, 0, -forward.x);
    hairBloom.position.copy(at).addScaledVector(left, HAIR_BLOOM.out).addScaledVector(forward, HAIR_BLOOM.forward).setY(at.y + HAIR_BLOOM.up);
    // it faces out from the side of her head and a little up
    hairBloom.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), left.clone().setY(0.55).normalize());
    hairBloom.scale.setScalar(HAIR_BLOOM.scale);
    engine.scene.add(hairBloom);
    head.attach(hairBloom);
  }
  const wear = (name: Outfit) => {
    outfit = name;
    player.wear(outfitTextures[name], name === 'fairy');
    // the guardian's own flowers take its place
    if (name !== 'forest') hairBloom.visible = false;
  };
  const shots = new ShotPlayer({
    rig,
    groundAt: (x, z) => valley.heightfield.heightAt(x, z),
    placeActor: (x, z, yaw) => player.place(x, z, yaw, ground),
    actorPosition: () => player.position,
    apply: (shot) => {
      tod = shot.tod;
      applyLight(tod);
      world.setLook(shot.look);
      wear(shot.outfit);
    },
  });
  const playShot = (shot: CinematicShot) => {
    shots.play(shot);
    onStatus({ kind: 'cinematic', active: true });
  };
  let shotDone: (() => void) | null = null;
  shots.onEnd = () => {
    onStatus({ kind: 'cinematic', active: false });
    shotDone?.();
    shotDone = null;
  };

  const tweens = new Tweens();
  const motes = new Motes();
  const levitationWisp = new LevitationWisp();
  const atmosphere = new Atmosphere(world, Math.round(1100 * knobs.density));
  const words = new Words();
  const markers = new Markers((x, z) => valley.heightfield.heightAt(x, z));
  const wordStones = new WordStones();
  let wordStonesLaid: WordStonesLaid | null = null;
  const groveObjects = new GroveObjects(world);
  /** free roam's hidden mushrooms and stones, and the ring and cairn they answer with (DECISIONS E23) */
  const finds = new Finds(world);
  let findsLaid: LaidFind[] = [];
  /** where each of the grove's answers lies on the ground, and the one in her hand */
  const groveRest = new Map<GroveObjectKind, { x: number; y: number; z: number }>();
  let groveHeld: GroveObjectKind | null = null;
  /** ground a small stone can lie on in plain sight: nothing over it, no boulder beside it, no trunk in it, out of the water */
  const openGround = (x: number, z: number) => {
    const free = colliders.resolve(x, z, 0.7);
    const earth = valley.heightfield.heightAt(x, z);
    return free.x === x && free.z === z && standables.topUnder(x, z, 0.45) < earth + 0.06 && standables.topUnder(x, z, 1.3) < earth + 0.35 && creekDistance(x, z) > 2.8;
  };
  /** the open ground nearest a spot, looking outward in rings (the scatter differs by quality tier) */
  const nearestOpenGround = (x: number, z: number, keepOff: { x: number; z: number }) => {
    for (let ring = 0; ring <= 5; ring++) {
      for (let turn = 0; turn < (ring ? 8 : 1); turn++) {
        const px = x + Math.cos((turn * Math.PI) / 4) * ring * 0.9;
        const pz = z + Math.sin((turn * Math.PI) / 4) * ring * 0.9;
        // not where she stands to set a stone down: the two would read as one thing
        if (openGround(px, pz) && Math.hypot(px - keepOff.x, pz - keepOff.z) > 3) return { x: px, z: pz };
      }
    }
    return { x, z };
  };
  const chickadee = new Chickadee((x, z) => valley.heightfield.heightAt(x, z));
  /** the top of whatever is under a spot: the earth, or the rock an animal sits on */
  const restAt = (x: number, z: number) => Math.max(valley.heightfield.heightAt(x, z), standables.topUnder(x, z, 0.3));
  const animals = new Animals(restAt);
  const ANIMAL_IDS = Object.keys(ANIMALS_AT_HOME) as AnimalId[];
  // the voice she carries: a small wisp of rhododendron light at her shoulder, the same as the ones over the animals.
  // It glows but casts no light: a lamp this close tinted her hair pink.
  const wisp = new THREE.Group();
  const wispGlow = new THREE.Mesh(new THREE.IcosahedronGeometry(0.07, 2), glowBall('rhodo', 4, 1.2));
  const wispHalo = new THREE.Mesh(new THREE.IcosahedronGeometry(0.22, 2), glowBall('rhodo', 1.1, 2.8));
  wispGlow.renderOrder = wispHalo.renderOrder = 2;
  wisp.add(wispGlow, wispHalo);
  wisp.visible = false;
  const keepsakes = new Keepsakes((x, z) => valley.heightfield.heightAt(x, z), (z) => waterLevelAt(valley.heightfield, z));
  const voiceWisps = new VoiceWisps(restAt);
  const reducedMotion = typeof window !== 'undefined' && window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : null;
  // he and his hoard sit on top of the ledge
  const den = new Den((x, z) => Math.max(valley.heightfield.heightAt(x, z), standables.topAt(x, z)));
  // he arrives after the world is up; until then his seat and his hoard are there without him
  void assets
    .loadGLTF('/assets/character/keeper/keeper.glb')
    .then((keeper) => den.setFigure(keeper.scene, keeper.animations, tier !== 'low'))
    .catch((error: unknown) => console.warn('the keeper could not be loaded', error));
  const lantern = new THREE.PointLight(0xf2c46d, 0, 15);
  /** a soft warm fill on her from the camera's side while the lantern is lit, so the guardian's dress never reads as a black cloak at night */
  const sageFill = new THREE.PointLight(0xffe4bd, 0, 3.6, 2);
  let lanternOn = false;
  let lanternTarget: { x: number; z: number } | null = null;
  let firefliesOn = false;
  let fireflyClock = 0;
  const tracks = new THREE.Group();
  /** each sign's footprints share one material, so Listen can light them one sign at a time */
  let trackPrints: { x: number; z: number; material: THREE.MeshBasicNodeMaterial }[] = [];
  const PRINT_DARK = new THREE.Color(0x0c0a08);
  const PRINT_EMBER = new THREE.Color(0xf2c46d);
  /** where the lantern gutters (Chapter 4's dark stretches) */
  let darkPlaces: { x: number; z: number; radius: number }[] = [];
  /** the glow an orb leaves where it landed in the dark */
  const orbGlow = new THREE.PointLight(0xf2c46d, 0, 13);
  const orbGlowBall = new THREE.Mesh(new THREE.IcosahedronGeometry(0.32, 2), glowBall('ember', 2.2, 2));
  orbGlowBall.renderOrder = 2;
  orbGlow.add(orbGlowBall);
  orbGlow.visible = false;
  let orbGlowUntil = 0;
  const granny = new THREE.PointLight(0xd98bb0, 0, 14);
  const spirit = new GrannySpirit();
  /** the held camera that looks up at her, while she is there */
  let spiritView: { kind: 'pose'; position: THREE.Vector3; target: THREE.Vector3 } | null = null;
  /** the story wants the keeper in the valley (he stands aside while Granny is there) */
  let keeperShown = false;
  /** no mist wall until the story sets one */
  const NO_MIST = -1e6;
  let mistFront = NO_MIST;
  let mistTouched: () => void = () => {};
  let mistTouchedAt = -Infinity;
  const beacon = new THREE.PointLight(0xf2c46d, 0, 14);
  let beaconAt: THREE.Vector3 | null = null;
  let guidanceOn = true;
  let waypointSent = '';
  let beaconEmbers = 0;
  let grannyUntil = 0;
  let grannyPetals = 0;
  engine.scene.add(keepsakes.group, atmosphere.sprite, motes.group, levitationWisp.group, words.group, markers.group, wordStones.group, wordStones.light, groveObjects.group, groveObjects.light, finds.group, chickadee.root, animals.group, wisp, voiceWisps.group, orbGlow, den.group, lantern, tracks, granny, spirit.group, beacon, sageFill);
  // set pieces are drawn only within reach of the camera, scaled by the tier as the trees' distances are; past it the
  // mist has them, and the GPU would still draw every part
  const fallsMist = valley.group.getObjectByName('falls-mist');
  const reaches = [
    new Reach(den.group, DEN, 150 * knobs.lodScale),
    ...(fallsMist ? [new Reach(fallsMist, SITES.falls, 120 * knobs.lodScale)] : []),
  ];
  /** the stumps, stones, logs and thickets a small thing can be hidden beside */
  const hidingProps = landmarks.filter((p) => p.kind === 'stump' || p.kind === 'rottedStump' || p.kind === 'boulder' || p.kind === 'rock' || p.kind === 'log' || p.kind === 'brokenLog' || p.kind === 'rhodo');
  /** every canopy tree and thicket the valley was grown with, for finding a real one near a spot */
  const plants = grown.filter((p) => p.kind === 'rhodo' || p.kind === 'poplar' || p.kind === 'birch' || p.kind === 'hemlock');
  const canopyTrees = plants.filter((p) => p.kind !== 'rhodo');
  const thickets = plants.filter((p) => p.kind === 'rhodo');
  /** how near the line from a to b passes to any canopy tree's trunk (m, on the map): a lens closer than a few metres is in its branches */
  const treeClearance = (a: THREE.Vector3, b: THREE.Vector3) => {
    const dx = b.x - a.x;
    const dz = b.z - a.z;
    const len2 = Math.max(dx * dx + dz * dz, 1e-6);
    let best = Infinity;
    for (const t of canopyTrees) {
      const k = THREE.MathUtils.clamp(((t.x - a.x) * dx + (t.z - a.z) * dz) / len2, 0, 1);
      best = Math.min(best, Math.hypot(a.x + dx * k - t.x, a.z + dz * k - t.z));
    }
    return best;
  };
  /** the path of an orb or a bolt, sampled: the first solid thing at a point, nearest kinds first */
  const probe: OrbProbe = (p) => {
    if (place !== 'forest') return null;
    const earth = valley.heightfield.heightAt(p.x, p.z);
    for (const id of ANIMAL_IDS) {
      const spot = animals.at[id];
      // generous: she aims at the animal, not at a hoof
      if (Math.hypot(p.x - spot.x, p.z - spot.z) < 1.3 && p.y < earth + 2.6) return { target: 'animal', id };
    }
    if (den.group.visible && Math.hypot(p.x - DEN.x, p.z - DEN.z) < 14) {
      const jar = den.jarPositions.findIndex((j, i) => !den.broken.has(i) && j.distanceToSquared(p) < 0.3);
      if (jar >= 0) return { target: 'jar', id: String(jar) };
    }
    const water = waterLevelAt(valley.heightfield, p.z);
    if (creekDistance(p.x, p.z) < waterHalfWidth(p.z) + 0.8 && p.y <= water) return { target: 'water', id: null };
    for (let i = 0; i < canopyTrees.length; i++) {
      const t = canopyTrees[i]!;
      const r = 0.5 * t.scale * (t.girth ?? 1) + 0.12;
      if (Math.abs(p.x - t.x) < r && Math.abs(p.z - t.z) < r && Math.hypot(p.x - t.x, p.z - t.z) < r && p.y < earth + 16) {
        return { target: world.glassAtPoint(t.x, t.z) > 0.4 ? 'glassTree' : 'tree', id: String(i) };
      }
    }
    for (let i = 0; i < thickets.length; i++) {
      const t = thickets[i]!;
      const r = 1.5 * t.scale;
      if (Math.abs(p.x - t.x) < r && Math.abs(p.z - t.z) < r && Math.hypot(p.x - t.x, p.z - t.z) < r && p.y < earth + 2.2 * t.scale) return { target: 'rhodo', id: String(i) };
    }
    if (p.y <= Math.max(earth, standables.topUnder(p.x, p.z, 0.05))) return { target: 'ground', id: null };
    return null;
  };
  const powers = new Powers({
    groundAt: (x, z) => valley.heightfield.heightAt(x, z),
    input,
    ambience,
    motes,
    world,
    camera: engine.camera,
    canAct: () => controlEnabled && !engine.frozen && !shots.active && !letterboxed && place === 'forest',
    sage: () => ({ position: player.position, heading: player.heading, transformed: outfit === 'fairy' }),
    probe,
    levitate: (levitation) => player.setLevitation(levitation),
    startle: (at) => void chickadee.startle(at),
    staffTip: (out) => player.staffTip(out),
    thrustStaff: () => player.thrustStaff(),
    aimTargets: (out, range) => {
      if (place !== 'forest') return 0;
      let n = 0;
      const put = (x: number, y: number, z: number) => {
        const v = out[n] ?? (out[n] = new THREE.Vector3());
        v.set(x, y, z);
        n++;
      };
      // each at the height the probe meets it: an animal's body, a jar itself, the ground of a dark stretch, a trunk
      for (const id of ANIMAL_IDS) {
        const spot = animals.at[id];
        if (animals.drawn(id)) put(spot.x, restAt(spot.x, spot.z) + ANIMAL_AIM_HEIGHT[id], spot.z);
      }
      if (den.group.visible) den.jarPositions.forEach((j, i) => void (den.broken.has(i) || put(j.x, j.y, j.z)));
      for (const d of darkPlaces) put(d.x, valley.heightfield.heightAt(d.x, d.z) + 0.2, d.z);
      if (world.glass.value > 0) {
        for (const t of canopyTrees) {
          if (Math.abs(t.x - player.position.x) > range || Math.abs(t.z - player.position.z) > range) continue;
          if (world.glassAtPoint(t.x, t.z) > 0.4) put(t.x, valley.heightfield.heightAt(t.x, t.z) + 1.3, t.z);
        }
      }
      return n;
    },
  });
  const reticle = params.hud ? new Reticle(container) : null;
  if (params.allPowers) powers.grant('all');
  engine.scene.add(...powers.objects);
  let sparkles: { at: THREE.Vector3; color: 'rhodo' | 'ember' }[] = [];
  let sparkleClock = 0;
  /**
   * An authored look: the camera eases from behind Sage to a vantage, holds there while `drift` nudges it (k 0..1),
   * and eases back. Letterboxed, with her controls held.
   */
  const authoredLook = async (vantage: THREE.Vector3, look: THREE.Vector3, seconds: number, drift: (k: number, position: THREE.Vector3) => void) => {
    const rest = rig.restingPose(player.position.clone(), rig.yaw);
    const pose = { kind: 'pose' as const, position: rest.position.clone(), target: rest.target.clone() };
    const wasEnabled = controlEnabled;
    controlEnabled = false;
    rig.mode = pose;
    onStatus({ kind: 'cinematic', active: true });
    const travel = Math.min(2.2, seconds * 0.3);
    await tweens.run(travel, (k) => {
      pose.position.lerpVectors(rest.position, vantage, k);
      pose.target.lerpVectors(rest.target, look, k);
    });
    // a slow drift while it holds, so the frame is never dead still
    await tweens.run(Math.max(0, seconds - travel * 2), (k) => drift(k, pose.position.copy(vantage)), (t) => t);
    const end = pose.position.clone();
    await tweens.run(travel, (k) => {
      pose.position.lerpVectors(end, rest.position, k);
      pose.target.lerpVectors(look, rest.target, k);
    });
    rig.mode = { kind: 'follow' };
    rig.snapBehind(rig.yaw);
    onStatus({ kind: 'cinematic', active: false });
    controlEnabled = wasEnabled;
  };
  /** widen (or restore) how far from the lens foliage dissolves */
  const clearLens = (wide: boolean) => {
    const to = wide ? LENS_CLEAR_SHOT : LENS_CLEAR_PLAY;
    LENS_CLEAR.goneAt.value = to.goneAt;
    LENS_CLEAR.fadeTo.value = to.fadeTo;
  };
  /** cuts instead of camera moves (DESIGN_SYSTEM §8) */
  const cutsOnly = () => reducedMotion?.matches ?? false;
  /** 0..1: the transformation's key and rim lights (they borrow the lantern and Granny's light, unused then) */
  const transformLit = { value: 0 };
  const lightHead = new THREE.Vector3();
  const lightAway = new THREE.Vector3();
  const handAt = new THREE.Vector3();
  let guideSent = '';
  let zones: Zone[] = [];
  /** debug walkTo: where Sage is walking on her own, if anywhere */
  let walkTarget: { x: number; z: number; arrived: () => void } | null = null;
  /** camera forward is (sin y, 0, -cos y), so the yaw that faces a point is atan2(dx, -dz) */
  const steer = (target: { x: number; z: number; arrived: () => void }) => {
    const dx = target.x - player.position.x;
    const dz = target.z - player.position.z;
    if (Math.hypot(dx, dz) < 0.35) {
      walkTarget = null;
      target.arrived();
      return null;
    }
    return { intent: WALK_INTENT, yaw: Math.atan2(dx, -dz) };
  };
  let inside = new Set<string>();
  let promptZone: Zone | null = null;
  let controlEnabled = true;
  let controlBeforePause = true;
  let zoneEntered: (id: string) => void = () => {};
  let interacted: (id: string) => void = () => {};
  const updateZones = () => {
    const { x, z } = player.position;
    const now = new Set(zones.filter((zone) => Math.hypot(x - zone.x, z - zone.z) < zone.radius && (zone.y === undefined || Math.abs(player.position.y - zone.y) < 1.3)).map((zone) => zone.id));
    for (const id of now) if (!inside.has(id)) zoneEntered(id);
    inside = now;
    const next = (controlEnabled && !shots.active && zones.find((zone) => zone.prompt && now.has(zone.id))) || null;
    if (next?.id !== promptZone?.id) onStatus({ kind: 'prompt', text: next?.prompt ?? null });
    promptZone = next;
  };

  /**
   * The authored look up at Granny (DESIGN_SYSTEM §6): the lens low on the ground behind Sage and off to one side, so
   * she is small in a lower corner and the whole spirit, head to hem, stands in the rest of the frame. The side with
   * no trunk between the lens and Sage wins.
   */
  const spiritShot = (feet: THREE.Vector3, stand: THREE.Vector3) => {
    const toward = new THREE.Vector3(stand.x - feet.x, 0, stand.z - feet.z).normalize();
    const right = new THREE.Vector3(-toward.z, 0, toward.x);
    const options = [1, -1].map((sign) => {
      const offset = toward.clone().multiplyScalar(-SPIRIT_VIEW.back).addScaledVector(right, sign * SPIRIT_VIEW.side);
      const length = offset.length();
      const room = cameraBlockers.raycastXZ(feet.x, feet.z, offset.x, offset.z, length + 0.5, 0.3);
      return { sign, offset, length, room: Math.min(room, length + 0.5) };
    });
    const best = options.reduce((a, b) => (b.room > a.room + 0.2 ? b : a));
    const position = feet.clone().add(best.offset.multiplyScalar(Math.min(1, Math.max(0.3, (best.room - 0.4) / best.length))));
    position.y = Math.max(feet.y, valley.heightfield.heightAt(position.x, position.z)) + SPIRIT_VIEW.height;
    // aim a little to Sage's other side, which pushes her toward the corner, and well up the spirit's body
    const target = stand.clone().addScaledVector(right, best.sign * SPIRIT_VIEW.aimAside).setY(stand.y + SPIRIT_HEIGHT * SPIRIT_VIEW.aimUp);
    return { position, target };
  };

  /**
   * The release, as an authored shot: from across the plunge pool the lens finds the keeper whole on his ledge with
   * the jars around him, then eases back and tilts up as the streams of light leave the jars and go out over the
   * valley, and comes home behind Sage. Letterboxed, her controls held.
   */
  const releaseView = async (seconds: number) => {
    const top = ledge.top;
    const at = (v: readonly [number, number, number]) => new THREE.Vector3(DEN.x + v[0], top + v[1], DEN.z + v[2]);
    const wide = { position: at(RELEASE_VIEW.wide.position), target: at(RELEASE_VIEW.wide.target) };
    const away = { position: at(RELEASE_VIEW.away.position), target: at(RELEASE_VIEW.away.target) };
    const rest = rig.restingPose(player.position.clone(), rig.yaw);
    const pose = { kind: 'pose' as const, position: rest.position.clone(), target: rest.target.clone() };
    const wasEnabled = controlEnabled;
    controlEnabled = false;
    rig.mode = pose;
    clearLens(true);
    onStatus({ kind: 'cinematic', active: true });
    const cut = cutsOnly();
    const between = (a: typeof wide, b: typeof wide, k: number) => {
      pose.position.lerpVectors(a.position, b.position, k);
      pose.target.lerpVectors(a.target, b.target, k);
    };
    await tweens.run(cut ? 0 : RELEASE_VIEW.inSeconds, (k) => between(rest, wide, k));
    const hold = Math.max(0, seconds - RELEASE_VIEW.inSeconds - RELEASE_VIEW.returnSeconds);
    await tweens.run(hold, (k) => between(wide, away, cut ? 0 : k));
    await tweens.run(cut ? 0 : RELEASE_VIEW.returnSeconds, (k) => between(cut ? wide : away, rest, k));
    rig.mode = { kind: 'follow' };
    rig.snapBehind(rig.yaw);
    clearLens(false);
    onStatus({ kind: 'cinematic', active: false });
    controlEnabled = wasEnabled;
  };

  const api: EngineApi = {
    setZones: (next) => {
      zones = next;
    },
    onZoneEntered: (handler) => {
      zoneEntered = handler;
    },
    onInteract: (handler) => {
      interacted = handler;
    },
    setControl: (enabled) => {
      controlEnabled = enabled;
    },
    blendLight: (next, seconds) => {
      const from = { ...lighting.current };
      tod = next;
      return tweens.run(seconds, (k) => {
        lighting.blend(from, next, k, engine.renderer);
        valley.setSkyTint(lighting.current.skyColor);
      });
    },
    changeWorld: (change, seconds) => {
      const start = { hollow: world.hollow.value, glass: world.glass.value, flowFront: world.flowFront.value, heal: Object.fromEntries(HEAL_SITES.map((site) => [site, world.healRadius[site].value])) as Record<HealSite, number> };
      const lerp = (a: number, b: number | undefined, k: number) => (b === undefined ? a : a + (b - a) * k);
      return tweens.run(seconds, (k) => {
        world.hollow.value = lerp(start.hollow, change.hollow, k);
        world.glass.value = lerp(start.glass, change.glass, k);
        world.flowFront.value = lerp(start.flowFront, change.flowFront, k);
        for (const site of HEAL_SITES) world.healRadius[site].value = lerp(start.heal[site], change.heal?.[site], k);
      });
    },
    wait: (seconds) => tweens.wait(seconds),
    wear: (name) => wear(name),
    lightTo: (target, seconds) => {
      const from = player.position.clone().setY(player.position.y + 1.2);
      motes.flow(from, new THREE.Vector3(target.x, valley.heightfield.heightAt(target.x, target.z) + 0.5, target.z), 70, seconds, 'ember');
    },
    wordsTo: (text, target, seconds) => {
      // a page of her words a step ahead of her and above her shoulders, where the camera behind her can read it
      const forward = new THREE.Vector3(Math.sin(player.heading), 0, Math.cos(player.heading));
      const page = player.position.clone().addScaledVector(forward, 1.2).setY(player.position.y + 2.25);
      const right = new THREE.Vector3().setFromMatrixColumn(engine.camera.matrixWorld, 0).setY(0).normalize();
      const cx = creekX(target.z);
      const water = new THREE.Vector3(cx, waterLevelAt(valley.heightfield, target.z), target.z);
      const along = new THREE.Vector3(creekX(target.z + 1) - cx, 0, 1).normalize();
      void words.release(text, page, right, water, along, 6, seconds);
    },
    transform: async (seconds) => {
      const wasEnabled = controlEnabled;
      controlEnabled = false;
      onStatus({ kind: 'cinematic', active: true });
      const centre = player.position.clone().setY(player.position.y + TRANSFORM_VIEW.centre);
      // the lens sweeps an arc in front of her, so we see her face as the clothes weave on (orbit yaw −heading puts
      // the camera on her facing side); with reduced motion it holds a three-quarter view
      const still = cutsOnly();
      rig.yaw = -player.heading - (still ? TRANSFORM_VIEW.still : TRANSFORM_VIEW.arc / 2);
      rig.pitch = TRANSFORM_VIEW.pitch;
      rig.mode = { kind: 'orbit', center: centre, distance: TRANSFORM_VIEW.distance, speed: still ? 0 : TRANSFORM_VIEW.arc / seconds };
      void tweens.run(TRANSFORM_LIGHT.fadeSeconds, (k) => (transformLit.value = k));
      // a column of petals and embers from the ground to above her head, for the whole change
      const feet = () => player.position;
      motes.column(feet, 170, seconds * 0.95, 'rhodo');
      motes.column(feet, 90, seconds * 0.95, 'ember');
      let dressed = false;
      // the clothes come from the ground up over the middle of the turn: skirts, train, mantle, sleeves, flowers
      await tweens.run(seconds, (k) => {
        const woven = THREE.MathUtils.clamp((k - 0.25) / 0.5, 0, 1);
        if (woven > 0 && !dressed) {
          dressed = true;
          outfit = 'fairy';
          player.wear(outfitTextures.fairy, false);
        }
        if (dressed) player.revealGuardian(Math.round(woven * player.guardianPieces));
      }, (t) => t);
      wear('fairy');
      void tweens.run(TRANSFORM_LIGHT.fadeSeconds, (k) => (transformLit.value = 1 - k));
      rig.mode = { kind: 'follow' };
      rig.snapBehind(player.headingAsYaw);
      onStatus({ kind: 'cinematic', active: false });
      controlEnabled = wasEnabled;
    },
    petalSwirl: (seconds) => motes.swirl(() => player.position, 90, seconds, 'rhodo'),
    feeBee: () => ambience.feeBee(),
    speak: (url) => ambience.speak(url),
    motif: (stage) => ambience.motif(stage),
    enterPlace: (next) => {
      place = next;
      bookstore.group.visible = next === 'bookstore';
      valley.group.visible = next === 'forest';
      // she is dressed for where she is: the pink cardigan at work (as in the films), the green one on the trail
      wear(next === 'bookstore' ? 'bookstore' : 'forest');
      if (next === 'bookstore') {
        player.place(ORIGIN.x + SHOP_SPAWN.x, ORIGIN.z + SHOP_SPAWN.z, SHOP_SPAWN.yaw, ground);
        rig.distance = 2.4;
        // the room is small: keep the camera out of her hair, lift it over her head near walls, never through the ceiling
        rig.minArm = 1.1;
        rig.crowdLift = 0.7;
        rig.ceiling = ORIGIN.y + ROOM.height - 0.25;
        rig.swingFromWalls = true;
        rig.snapBehind(SHOP_SPAWN.yaw);
        tod = 'shop';
        applyLight(tod);
        chickadee.hide();
      } else {
        rig.distance = 3.2;
        // a thicket at her back: the arm stops a step out of her hair and lifts over her head; the leaves at the lens give way
        rig.minArm = 1.0;
        rig.crowdLift = 0.45;
        rig.ceiling = Infinity;
        rig.swingFromWalls = false;
        rig.focus = null;
        teleport('trailhead');
        chickadee.hide();
      }
    },
    takeBook: (index) => {
      bookstore.takeBook(index);
      player.setCarrying(true);
      ambience.shop('pickup');
    },
    shelveBook: (index, instant) => {
      bookstore.shelve(index, instant);
      player.setCarrying(false);
      if (!instant) ambience.shop('slide');
    },
    closeUp: (task, instant) => {
      bookstore.closeUp(task, instant);
      if (!instant) ambience.shop(task === 'sign' ? 'sign' : task === 'lights' ? 'lights' : 'switch');
    },
    highlight: (target) => {
      const at = bookstore.highlight(target);
      rig.focus = at && place === 'bookstore' ? { x: ORIGIN.x + at.x, z: ORIGIN.z + at.z } : null;
    },
    showGrannyBook: (visible) => bookstore.setGrannyBook(visible),
    setWordStones: (layout) => {
      wordStonesLaid = null;
      // laying them out again puts any carried stone back on the bank
      player.setCarrying(false);
      if (!layout) {
        wordStones.set(null, [], []);
        return null;
      }
      const height = (x: number, z: number) => valley.heightfield.heightAt(x, z);
      const water = (z: number) => waterLevelAt(valley.heightfield, z);
      // the line keeps its shape and its distance from the creek as it slides along the valley
      const along = (p: { x: number; z: number }, shift: number) => ({ x: p.x - creekX(p.z) + creekX(p.z + shift), z: p.z + shift });
      const roomAt = (shift: number) => openGround(along(layout.stand, shift).x, along(layout.stand, shift).z) && layout.places.every((p) => standables.topUnder(along(p, shift).x, along(p, shift).z, 0.9) < water(p.z + shift) + 0.04);
      // nearest stretch of water with no boulder in it, looking a step at a time either way from the bend
      const shift = Array.from({ length: 15 }, (_, i) => Math.ceil(i / 2) * 1.5 * (i % 2 ? 1 : -1)).find(roomAt) ?? 0;
      const stand = along(layout.stand, shift);
      const stones = layout.stones.map((s) => nearestOpenGround(s.x, s.z, stand));
      const places = layout.places.map((p) => along(p, shift));
      // a stepping stone stands proud of the still water, or of the bank where the line reaches it
      wordStones.set(
        layout,
        stones.map((p) => ({ ...p, y: Math.max(height(p.x, p.z), standables.topUnder(p.x, p.z, 0.2)) })),
        places.map((p) => ({ ...p, y: Math.max(water(p.z), height(p.x, p.z)) + 0.09 })),
      );
      wordStonesLaid = { stones, places, stand };
      return wordStonesLaid;
    },
    liftWordStone: (index) => {
      wordStones.lift(index);
      player.setCarrying(true);
      ambience.shop('pickup');
    },
    setWaitingStone: (index) => wordStones.setWaiting(index),
    beckonWordStone: (index) => wordStones.beckon(index),
    refuseCarried: () => {
      wordStones.refuse();
      groveObjects.refuse();
      ambience.shop('refuse');
    },
    setGroveObjects: (layout) => {
      groveRest.clear();
      groveObjects.beckon(null);
      if (groveHeld) player.setCarrying(false);
      groveHeld = null;
      if (!layout) {
        groveObjects.lay(null);
        return null;
      }
      const ground = (p: { x: number; z: number }) => ({ ...p, y: valley.heightfield.heightAt(p.x, p.z) });
      const lying = layout.lying.map((p) => {
        const spot = hidingSpot(p, hidingProps, layout.southLimit);
        // the bank is not open ground (it is the water's edge), and that is where the river's stone belongs
        return { kind: p.kind, ...(p.beside === 'water' ? spot : nearestOpenGround(spot.x, spot.z, { x: Infinity, z: Infinity })) };
      });
      for (const p of lying) groveRest.set(p.kind, ground(p));
      groveObjects.lay(Object.fromEntries(lying.map((p) => [p.kind, ground(p)])));
      for (const p of layout.given) groveObjects.setDown(p.kind, ground(p));
      return lying;
    },
    liftGroveObject: (kind) => {
      const back = groveHeld && groveRest.get(groveHeld);
      if (groveHeld && back) groveObjects.lie(groveHeld, back);
      groveObjects.carry(kind, player.handAnchor);
      groveHeld = kind;
      player.setCarrying(true);
      ambience.shop('pickup');
    },
    giveGroveObject: (kind, at) => {
      const ground = { ...at, y: valley.heightfield.heightAt(at.x, at.z) };
      groveObjects.setDown(kind, ground);
      if (groveHeld === kind) {
        groveHeld = null;
        player.setCarrying(false);
      }
      const burst = new THREE.Vector3(ground.x, ground.y + 0.2, ground.z);
      motes.swirl(() => burst, 18, 2.6, 'ember');
    },
    beckonGroveObject: (kind) => groveObjects.beckon(kind),
    placeWordStone: (index, instant) => {
      wordStones.place(index, instant);
      if (!instant) player.setCarrying(false);
      const at = wordStones.placeOf(index);
      if (instant || !at) return;
      motes.swirl(() => at, 18, 2.6, 'ember');
    },
    chickadeeAtWindow: () => {
      chickadee.perchAt(new THREE.Vector3(ORIGIN.x + WINDOW_SILL.x, ORIGIN.y + WINDOW_SILL.y, ORIGIN.z + WINDOW_SILL.z));
      ambience.feeBee();
    },
    playShot: (id) =>
      new Promise((resolve) => {
        const shot = SHOTS[id];
        if (!shot) return resolve();
        shotDone = resolve;
        playShot(shot);
      }),
    playVoice: (voice) => ambience.voice(voice),
    animalReact: (animal, reaction) => {
      animals.react(animal, reaction);
      // from behind her, a wrong voice's comic reaction is small and hidden: the camera glances at it and comes back
      if (reaction === 'confused' && controlEnabled) rig.glance(animals.at[animal], ANIMAL_GLANCE_SECONDS, cutsOnly());
    },
    setCarrying: (carrying) => {
      wisp.visible = carrying;
    },
    strikeLighter: async () => {
      const hand = new THREE.Vector3();
      ambience.shop('switch');
      motes.swirl(() => player.handAnchor.getWorldPosition(hand), 12, 1.6, 'ember');
      await tweens.wait(0.9);
    },
    setMemoryLights: (lights) => keepsakes.setLights(lights),
    takeMemoryLight: async (id) => {
      const hand = new THREE.Vector3();
      await keepsakes.take(id, player.handAnchor);
      ambience.power('found');
      motes.swirl(() => player.handAnchor.getWorldPosition(hand), 14, 2.2, 'ember');
    },
    launchBarkBoat: (from) => {
      ambience.power('water');
      return keepsakes.launch(from);
    },
    setLantern: (on) => {
      lanternOn = on;
    },
    setLanternTarget: (target) => {
      lanternTarget = target;
    },
    setFireflies: (on) => {
      firefliesOn = on;
    },
    setDarkPlaces: (places) => {
      darkPlaces = places;
    },
    glowAt: (at, seconds) => {
      orbGlow.position.set(at.x, Math.max(at.y, valley.heightfield.heightAt(at.x, at.z)) + 0.35, at.z);
      orbGlow.visible = true;
      orbGlowUntil = engine.elapsed + seconds;
    },
    breakJar: (near, reach) => {
      const at = den.breakJar(near, reach);
      if (!at) return false;
      // the memory leaves its glass (the orb's own landing is the bloom): its light goes up and out over the valley
      motes.release([at], 6);
      if (!reducedMotion?.matches) motes.swirl(() => at, 10, 1.8, 'rhodo');
      return true;
    },
    setVoiceWisps: (wisps) => voiceWisps.set(wisps.map((w) => animals.at[w.animal])),
    setAnimalsWandered: (wandered) => {
      const next = wandered ? ANIMALS_WANDERED : ANIMALS_AT_HOME;
      if (animals.at === next) return;
      animals.setPlaces(next);
      if (wandered || place !== 'forest') return;
      // they come home while she watches the meadow: each arrives in a turn of embers, not out of nothing
      for (const id of ANIMAL_IDS) {
        if (ANIMALS_WANDERED[id] === next[id]) continue;
        const at = new THREE.Vector3(next[id].x, restAt(next[id].x, next[id].z) + 0.5, next[id].z);
        motes.swirl(() => at, 14, 2.2, 'ember');
      }
    },
    setTracks: (points) => {
      tracks.clear();
      for (const t of trackPrints) t.material.dispose();
      trackPrints = [];
      const print = new THREE.CircleGeometry(0.2, 12).rotateX(-Math.PI / 2).scale(0.75, 1, 1.6);
      for (const p of points) {
        // faint until she listens; then the ones in reach glow ember
        const dark = new THREE.MeshBasicNodeMaterial({ color: PRINT_DARK, transparent: true, opacity: 0.18, depthWrite: false });
        dark.fog = false;
        trackPrints.push({ x: p.x, z: p.z, material: dark });
        // three long strides of a very large walker
        for (let i = 0; i < 3; i++) {
          const side = i % 2 === 0 ? 0.3 : -0.3;
          const along = (i - 1) * 1.25;
          const x = p.x + Math.sin(p.yaw) * along + Math.cos(p.yaw) * side;
          const z = p.z + Math.cos(p.yaw) * along - Math.sin(p.yaw) * side;
          const m = new THREE.Mesh(print, dark);
          m.position.set(x, valley.heightfield.heightAt(x, z) + 0.04, z);
          m.rotation.y = p.yaw;
          tracks.add(m);
        }
      }
    },
    keeperPose: (pose) => den.setPose(pose),
    showKeeper: (visible) => {
      keeperShown = visible;
      den.group.visible = visible && !spirit.group.visible;
    },
    setMistFront: (z, seconds) => {
      const to = z ?? NO_MIST;
      // the first wall is simply there; after that it parts up the valley
      if (seconds <= 0 || mistFront === NO_MIST || to > mistFront) {
        mistFront = to;
        return;
      }
      const from = mistFront;
      // taking the wall away walks it off the head of the valley, so it is seen to go
      const end = to === NO_MIST ? VALLEY.zMin - 60 : to;
      void tweens.run(seconds, (k) => {
        mistFront = from + (end - from) * k;
        if (k >= 1) mistFront = to;
      });
    },
    onMistTouched: (handler) => {
      mistTouched = handler;
    },
    setWaypoint: (at) => {
      beaconAt = at ? new THREE.Vector3(at.x, valley.heightfield.heightAt(at.x, at.z), at.z) : null;
    },
    waypoint: () => (beaconAt && place === 'forest' ? { x: beaconAt.x, z: beaconAt.z } : null),
    setGuidance: (on) => {
      guidanceOn = on;
    },
    releaseMemories: (seconds) => {
      motes.release(den.jarPositions, seconds);
      void tweens.run(seconds * 0.6, (k) => {
        den.glow.value = 1 - k;
      });
      return releaseView(seconds + RELEASE_VIEW.returnSeconds);
    },
    setHoardLit: (lit) => {
      den.glow.value = lit ? 1 : 0;
    },
    grannyAppear: (_at, seconds) => {
      grannyUntil = engine.elapsed + seconds;
      if (spirit.group.visible) return;
      // she rises beside the plunge pool, on the far side of the falls from the keeper's ledge: against the dark of the
      // cliff and the trees (in front of the white water her light is lost), and with nothing of the den in her frame
      const stand = new THREE.Vector3(DAWN_SPIRIT.x, 0, DAWN_SPIRIT.z);
      stand.y = valley.heightfield.heightAt(stand.x, stand.z) - 0.5;
      granny.position.set(stand.x, stand.y + 1.8, stand.z);
      const feet = player.position.clone();
      spirit.appear(stand, feet);
      // the keeper and his jars step out of the picture while she is there
      den.group.visible = false;
      const to = spiritShot(feet, stand);
      const from = rig.restingPose(feet, rig.yaw);
      const view = { kind: 'pose' as const, position: from.position.clone(), target: from.target.clone() };
      spiritView = view;
      rig.mode = view;
      clearLens(true);
      SHOT_CLEAR.at.value.set(stand.x, stand.y, stand.z);
      SHOT_CLEAR.radius.value = SPIRIT_CLEAR_RADIUS;
      void tweens.run(reducedMotion?.matches ? 0 : 5, (k) => {
        view.position.lerpVectors(from.position, to.position, k);
        view.target.lerpVectors(from.target, to.target, k);
      });
    },
    setMarkers: (list) => markers.set(list),
    removeMarker: (id) => markers.remove(id),
    setGuide: (target, close) => {
      chickadee.leadMetres = close ? 4.5 : 7;
      chickadee.setGuide(target);
      chickadee.appear(player.position);
    },
    teleport: (spot) => void teleport(spot),
    stand: (at, facing) => {
      // camera forward is (sin y, 0, −cos y), so the yaw that faces a point is atan2(dx, −dz)
      const yaw = Math.atan2(facing.x - at.x, -(facing.z - at.z));
      player.place(at.x, at.z, yaw, ground);
      rig.snapBehind(yaw);
    },
    whereIsSage: () => (place === 'forest' ? { x: player.position.x, z: player.position.z, heading: player.heading } : null),
    regard: (target, seconds) => {
      const feet = player.position.clone();
      const aim = new THREE.Vector3(target.x, valley.heightfield.heightAt(target.x, target.z) + (target.height ?? 1), target.z);
      // a vantage behind and above her, on the line from the target through Sage, so both are in frame
      const away = feet.clone().sub(aim).setY(0);
      const dist = Math.max(away.length(), 0.01);
      away.multiplyScalar(1 / dist);
      const side = new THREE.Vector3(-away.z, 0, away.x);
      const vantage = feet.clone().addScaledVector(away, 4.2).addScaledVector(side, 1.6);
      vantage.y = Math.max(feet.y + 2.6, ground.heightAt(vantage.x, vantage.z) + 1.2);
      const look = aim.clone().lerp(feet.clone().setY(feet.y + 1.2), 0.25);
      return authoredLook(vantage, look, seconds, (k, position) => position.addScaledVector(side, k * 0.5).setY(vantage.y + k * 0.25));
    },
    openWay: async (toward, mistTo, seconds) => {
      const feet = player.position.clone();
      const heightAt = (x: number, z: number) => valley.heightfield.heightAt(x, z);
      const flat = (from: THREE.Vector3, to: { x: number; z: number }) => new THREE.Vector3(to.x - from.x, 0, to.z - from.z).normalize();
      const wall = mistFront === NO_MIST ? feet.z - 40 : mistFront;
      // the lens rises over her, then goes out to the open air above the creek, short of where the mist stands: near
      // enough that the wall is a wall, and the forest is seen coming out of it
      const overZ = Math.min(feet.z - 2, Math.max(wall + 12, feet.z - OPENING.pushMetres));
      const over = { x: creekX(overZ), z: overZ };
      const ahead = flat(feet, toward);
      // it rises behind her if the air there is clear of branches, else straight over her head
      const lift = [-2.4, 0, 2].map((back) => feet.clone().addScaledVector(ahead, back)).reduce((a, b) => (treeClearance(b, b) > Math.min(treeClearance(a, a), OPENING.clearMetres) ? b : a));
      // under trees it stays below the boughs: a lens among needles shows nothing
      lift.y = feet.y + (treeClearance(lift, lift) >= OPENING.clearMetres ? 3.4 : OPENING.lowHeight);
      // of the ways out toward the creek, the one that keeps furthest from the trees, straightest first
      const straight = flat(feet, over);
      const span = Math.min(Math.hypot(over.x - feet.x, over.z - feet.z), OPENING.pushMetres);
      const paths = [0, 0.45, -0.45, 0.9, -0.9].map((turn) => {
        const out = straight.clone().applyAxisAngle(THREE.Object3D.DEFAULT_UP, turn);
        const reach = Math.max(0, Math.min(span, cameraBlockers.raycastXZ(feet.x, feet.z, out.x, out.z, OPENING.pushMetres, 0.5) - 1));
        const end = feet.clone().addScaledVector(out, reach);
        // the way there, and the first stretch of what it then looks along, both clear of trunks
        const view = end.clone().addScaledVector(flat(end, toward), 12);
        return { end, clear: Math.min(treeClearance(lift, end), treeClearance(end, view) + 0.5, OPENING.clearMetres) };
      });
      const path = paths.reduce((a, b) => (b.clear > a.clear + 0.3 ? b : a));
      const push = path.end;
      const rise = path.clear >= OPENING.clearMetres ? OPENING.height : OPENING.lowHeight + 0.5;
      push.y = Math.max(heightAt(push.x, push.z) + rise, feet.y + rise - 0.5);
      const look = push.clone().addScaledVector(flat(push, toward), 30);
      look.y = heightAt(look.x, look.z) + 2.5;
      const rest = rig.restingPose(feet, rig.yaw);
      const pose = { kind: 'pose' as const, position: rest.position.clone(), target: rest.target.clone() };
      const wasEnabled = controlEnabled;
      controlEnabled = false;
      rig.mode = pose;
      clearLens(true);
      onStatus({ kind: 'cinematic', active: true });
      // the bird leaves from just ahead of the lens and stays ahead of it, into where the mist was
      const from = feet.clone().addScaledVector(ahead, 1.2).setY(feet.y + 2.3);
      const land = push.clone().addScaledVector(flat(push, toward), 14);
      land.y = heightAt(land.x, land.z) + 2.2;
      chickadee.flyThrough(from, land, seconds * 0.85);
      // a few embers go with it, so the eye can follow something that small
      motes.flow(from, land, 14, seconds * 0.85, 'ember');
      ambience.feeBee();
      await tweens.run(OPENING.liftSeconds, (k) => {
        pose.position.lerpVectors(rest.position, lift, k);
        pose.target.lerpVectors(rest.target, look, k);
      });
      const pushSeconds = Math.max(0.5, seconds - OPENING.liftSeconds - OPENING.returnSeconds);
      api.setMistFront(mistTo, pushSeconds);
      await tweens.run(pushSeconds, (k) => pose.position.lerpVectors(lift, push, k));
      await tweens.run(OPENING.returnSeconds, (k) => {
        pose.position.lerpVectors(push, rest.position, k);
        pose.target.lerpVectors(look, rest.target, k);
      });
      rig.mode = { kind: 'follow' };
      rig.snapBehind(rig.yaw);
      clearLens(false);
      onStatus({ kind: 'cinematic', active: false });
      controlEnabled = wasEnabled;
    },
    dismissGuide: () => chickadee.leave(),
    plantNear: (plant, spot, reach) => {
      const near = plants.filter((p) => p.kind === plant && Math.hypot(p.x - spot.x, p.z - spot.z) <= reach);
      const size = (p: (typeof plants)[number]) => p.scale * (p.girth ?? 1);
      const best = near.reduce<(typeof plants)[number] | null>((a, p) => (!a || size(p) > size(a) ? p : a), null);
      // the same radius the valley's colliders give it (ValleyScene: a thicket 1 m, a poplar trunk 0.5 m, as baked)
      return best && { x: best.x, z: best.z, radius: (plant === 'rhodo' ? 1 : 0.5) * size(best) };
    },
    wearBloom: (on) => {
      hairBloom.visible = on && outfit === 'forest';
    },
    setSparkles: (points) => {
      sparkles = points.map((p) => ({ at: new THREE.Vector3(p.x, valley.heightfield.heightAt(p.x, p.z) + p.height, p.z), color: p.color }));
    },
    setPowers: (given) => powers.setStory(given),
    setLevitationCeiling: (metres) => powers.setLevitationCeiling(metres),
    powerEarned: () => powers.earned(),
    setFinds: (list) => {
      const laid = list.map((f) => {
        // a mushroom at the foot of a trunk, never inside it; a stone on whatever rock is under it (its high rock)
        const free = colliders.resolve(f.x, f.z, f.kind === 'mushroom' ? 0.3 : 0.2);
        const y = Math.max(valley.heightfield.heightAt(free.x, free.z), standables.topUnder(free.x, free.z, 0.08));
        return { ...f, x: free.x, z: free.z, y };
      });
      finds.lay(laid);
      findsLaid = laid;
      return laid;
    },
    pickFind: (id) => {
      const at = finds.where(id);
      if (!at) return;
      finds.pick(id);
      const puff = at.clone().setY(at.y + 0.2);
      motes.swirl(() => puff, 14, 1.8, 'rhodo');
      motes.swirl(() => puff, 8, 1.8, 'ember');
      ambience.power('found');
    },
    showFairyRing: async (at, radius, animate) => {
      finds.showRing(at, radius, (x, z) => valley.heightfield.heightAt(x, z), animate, 5);
      if (!animate) return;
      ambience.power('ringOpens');
      const centre = new THREE.Vector3(at.x, valley.heightfield.heightAt(at.x, at.z) + 0.6, at.z);
      await tweens.wait(5.5);
      motes.swirl(() => centre, 40, 4, 'rhodo');
      motes.swirl(() => centre, 24, 4, 'ember');
      await tweens.wait(3);
    },
    showCairn: async (at, animate) => {
      finds.showCairn(at, valley.heightfield.heightAt(at.x, at.z), animate, 5);
      if (!animate) return;
      await tweens.wait(5.6);
      ambience.power('cairnLit');
      const top = new THREE.Vector3(at.x, valley.heightfield.heightAt(at.x, at.z) + 1.8, at.z);
      motes.swirl(() => top, 30, 4.5, 'ember');
      motes.swirl(() => top, 18, 4.5, 'rhodo');
      await tweens.wait(3);
    },
    listen: powers.traces,
    orbs: powers.orbs,
    setPaused: (paused) => {
      engine.frozen = paused;
      engine.still = paused;
      controlBeforePause = paused ? controlEnabled : controlBeforePause;
      controlEnabled = paused ? false : controlBeforePause;
      if (paused && document.pointerLockElement) document.exitPointerLock();
    },
    setCovered: (covered) => {
      engine.covered = covered;
    },
    setVolume: (volume) => {
      ambience.volume = volume;
    },
    setSensitivity: (multiplier) => {
      input.sensitivity = 0.0022 * multiplier;
    },
    titleView: (on) => {
      controlEnabled = !on;
      if (on) {
        rig.mode = { kind: 'orbit', center: player.position.clone().setY(player.position.y + 1.4), distance: 7.5, speed: 0.06 };
        rig.pitch = 0.12;
      } else {
        rig.mode = { kind: 'follow' };
        rig.snapBehind(player.headingAsYaw);
      }
    },
  };

  engine.onUpdate((dt) => {
    const live = dt > 0 && controlEnabled ? input.read(dt) : (dt > 0 && input.read(dt), IDLE_INTENT);
    const directed = shots.active ? shots.update(dt) : null;
    const walking = !directed && walkTarget ? steer(walkTarget) : null;
    const intent = directed?.intent ?? walking?.intent ?? live;
    tweens.update(dt);
    motes.update(dt);
    words.update(dt);
    markers.update(dt);
    chickadee.update(dt, player.position);
    animals.update(dt);
    animals.cull(engine.camera.position, ANIMAL_REACH_METRES * knobs.lodScale);
    groveObjects.cull(engine.camera.position, GROVE_OBJECT_REACH_METRES * knobs.lodScale);
    den.update(dt, engine.camera.position);
    for (const reach of reaches) reach.update(engine.camera.position);
    // lantern: warm light at her side, brighter as she nears the next sign
    const near = lanternTarget ? Math.max(0, 1 - Math.hypot(player.position.x - lanternTarget.x, player.position.z - lanternTarget.z) / 14) : 0;
    // in a dark stretch it gutters almost out
    const gutter = darkPlaces.reduce((most, d) => Math.max(most, 1 - THREE.MathUtils.smoothstep(Math.hypot(player.position.x - d.x, player.position.z - d.z), d.radius * 0.55, d.radius)), 0);
    const wantLantern = lanternOn ? (2.4 + near * near * 7 + Math.sin(engine.elapsed * 11) * 0.12) * (1 - 0.88 * gutter) : 0;
    // an orb's glow lingers where it landed, and fades over its last few seconds
    const glowLeft = orbGlowUntil - engine.elapsed;
    orbGlow.visible = glowLeft > 0;
    orbGlow.intensity = Math.min(1, glowLeft / 4) * (7 + Math.sin(engine.elapsed * 7) * 0.4);
    orbGlowBall.scale.setScalar(0.4 + Math.min(1, glowLeft / 4) * 0.6);
    // the dark stretch closes in on the picture, and an orb's glow nearby opens it again
    const litNear = glowLeft > 0 ? Math.min(1, glowLeft / 4) * (1 - THREE.MathUtils.smoothstep(orbGlow.position.distanceTo(player.position), 6, 11)) : 0;
    GRADE.gloom.value += (gutter * (1 - litNear) - GRADE.gloom.value) * (1 - Math.exp(-dt * 1.5));
    // the keeper's footprints: Listen lights the ones in reach
    if (trackPrints.length) {
      const reach = listenReach(outfit === 'fairy');
      for (const t of trackPrints) {
        const g = traceGlow(Math.hypot(player.position.x - t.x, player.position.z - t.z), reach, powers.listenLevel);
        t.material.color.lerpColors(PRINT_DARK, PRINT_EMBER, g);
        t.material.opacity = 0.18 + 0.72 * g;
      }
    }
    voiceWisps.update(dt, reducedMotion?.matches ?? false);
    lantern.intensity += (wantLantern - lantern.intensity) * (1 - Math.exp(-dt * 4));
    // held low and a step ahead, so it lights the ground and not her hair
    lantern.position.set(player.position.x + Math.sin(player.heading) * 0.7, player.position.y + 0.65, player.position.z + Math.cos(player.heading) * 0.7);
    // between her and the lens, at her chest: it lights what the camera sees of her and little else
    sageFill.intensity = lanternOn ? Math.min(lantern.intensity, 3) * 0.45 : 0;
    sageFill.position.set(player.position.x + (engine.camera.position.x - player.position.x) * 0.45, player.position.y + 1.15, player.position.z + (engine.camera.position.z - player.position.z) * 0.45);
    if (transformLit.value > 0) {
      // the transformation: a key between the lens and her face, a little above; a rim behind her shoulders
      lightHead.copy(player.position).setY(player.position.y + 1.45);
      lightAway.copy(lightHead).sub(engine.camera.position).setY(0).normalize();
      lantern.position.copy(lightHead).addScaledVector(lightAway, -1.6).setY(lightHead.y + 0.5);
      lantern.intensity = TRANSFORM_LIGHT.key * transformLit.value;
      granny.position.copy(lightHead).addScaledVector(lightAway, 1.3).setY(lightHead.y + 0.9);
      granny.intensity = TRANSFORM_LIGHT.rim * transformLit.value;
    }
    fireflyClock -= dt;
    if (firefliesOn && fireflyClock <= 0) {
      fireflyClock = 1.2;
      motes.drift(() => player.position, 7, 7);
    }
    lighting.mistFront.value = place === 'forest' ? mistFront : NO_MIST;
    if (place === 'forest' && player.position.z < mistFront + 4 && player.position.z >= mistFront && engine.elapsed - mistTouchedAt > 25) {
      mistTouchedAt = engine.elapsed;
      mistTouched();
    }
    // the beacon: embers keep rising from the spot, bright enough to find across the grey of the Hollow
    const showWay = beaconAt !== null && guidanceOn && place === 'forest';
    beacon.intensity += ((showWay ? 5 + Math.sin(engine.elapsed * 2.2) * 1.2 : 0) - beacon.intensity) * (1 - Math.exp(-dt * 2));
    beaconEmbers -= dt;
    if (showWay && beaconAt) {
      const at = beaconAt;
      beacon.position.set(at.x, at.y + 0.9, at.z);
      if (beaconEmbers <= 0) {
        beaconEmbers = 0.45;
        motes.swirl(() => at, 7, 3.4, 'ember');
      }
    }
    // optional things to do keep a few small lights rising, so they are found by eye and not by a marker
    sparkleClock -= dt;
    if (sparkleClock <= 0 && place === 'forest') {
      sparkleClock = 0.7;
      for (const s of sparkles) motes.swirl(() => s.at, 4, 3, s.color);
    }
    // Granny: petals keep rising where she stands, with a soft light
    const here = engine.elapsed < grannyUntil;
    if (!here && spirit.group.visible) spirit.leave();
    spirit.update(dt);
    if (spiritView && !spirit.group.visible) {
      // she has gone: the camera comes back to Sage
      if (rig.mode === spiritView) {
        rig.mode = { kind: 'follow' };
        rig.snapBehind(player.headingAsYaw);
      }
      spiritView = null;
      clearLens(false);
      SHOT_CLEAR.radius.value = 0;
      den.group.visible = keeperShown;
    }
    if (transformLit.value === 0) granny.intensity += ((here ? 4 : 0) - granny.intensity) * (1 - Math.exp(-dt * 1.5));
    grannyPetals -= dt;
    if (here && grannyPetals <= 0) {
      grannyPetals = 0.5;
      const feet = granny.position.clone().setY(granny.position.y - 1.3);
      motes.swirl(() => feet, 26, 3.2, 'rhodo');
      motes.swirl(() => feet, 8, 3.2, 'ember');
    }
    // the voice she carries rides the orb she casts, and is back at her shoulder if the orb found no home
    const riding = wisp.visible ? powers.orbs.newest() : null;
    if (riding) wisp.position.copy(riding);
    else if (wisp.visible) wisp.position.set(player.position.x + Math.sin(engine.elapsed * 1.7) * WISP_ORBIT, player.position.y + 1.6 + Math.sin(engine.elapsed * 2.6) * 0.08, player.position.z + Math.cos(engine.elapsed * 1.7) * WISP_ORBIT);
    // compass: the bird's bearing relative to where the camera looks, in 5-degree steps so the UI rarely re-renders
    const bx = chickadee.position.x - engine.camera.position.x;
    const bz = chickadee.position.z - engine.camera.position.z;
    // guidance is for the forest; in the bookstore the bird only visits the window
    const bearing = chickadee.visible && place === 'forest' ? Math.round((Math.atan2(bx * viewForward.z - bz * viewForward.x, bx * viewForward.x + bz * viewForward.z) * -180) / Math.PI / 5) * 5 : null;
    if (String(bearing) !== guideSent) {
      guideSent = String(bearing);
      onStatus({ kind: 'guide', bearingDegrees: bearing });
    }
    // the waypoint, as the HUD shows it: degrees right of the view and metres away, in coarse steps
    let way = 'null';
    if (showWay && beaconAt) {
      const wx = beaconAt.x - engine.camera.position.x;
      const wz = beaconAt.z - engine.camera.position.z;
      const degrees = Math.round((Math.atan2(wx * viewForward.z - wz * viewForward.x, wx * viewForward.x + wz * viewForward.z) * -180) / Math.PI / 5) * 5;
      const metres = Math.hypot(beaconAt.x - player.position.x, beaconAt.z - player.position.z);
      way = `${degrees}:${metres < 30 ? Math.round(metres) : Math.round(metres / 5) * 5}`;
    }
    if (way !== waypointSent) {
      waypointSent = way;
      const [degrees, metres] = way.split(':').map(Number);
      onStatus({ kind: 'waypoint', mark: way === 'null' ? null : { bearingDegrees: degrees!, metres: metres! } });
    }
    updateZones();
    if (controlEnabled && promptZone && input.hit('KeyE')) interacted(promptZone.id);
    powers.update(dt, engine.elapsed);
    player.update(dt, intent, directed?.yaw ?? walking?.yaw ?? rig.yaw, ground);
    // what she carries rides in her right palm: after her pose for this frame, or it trails the hand
    player.handAnchor.getWorldPosition(handAt);
    levitationWisp.update(dt, player.position, player.movementState === 'levitating' || player.movementState === 'gliding');
    wordStones.update(dt, handAt, player.heading);
    groveObjects.update(dt);
    keepsakes.update(dt, engine.elapsed);
    finds.update(dt, engine.camera.position);
    for (const at of finds.arrivals('ring', dt)) motes.swirl(() => at, 5, 1.6, 'rhodo');
    for (const at of finds.arrivals('cairn', dt)) {
      ambience.power('stoneSet');
      motes.swirl(() => at, 4, 1.2, 'ember');
    }
    bookstore.update(dt, { x: handAt.x, y: handAt.y, z: handAt.z, heading: player.heading });
    rig.floating = player.floating;
    rig.update(dt, intent, player.position, player.speed, player.headingAsYaw);
    // the reticle follows the camera as it is this frame
    reticle?.update(powers.aimShown, powers.aimPoint, powers.aimLocked, engine.camera, container.clientWidth, container.clientHeight);
    // foliage clears from the line between the lens and her head
    VIEW_TARGET.value.set(player.position.x, player.position.y + VIEW_HEAD_HEIGHT, player.position.z);
    lighting.follow(player.position);
    const { x, z } = player.position;
    ambience.update({
      creekDistance: place === 'bookstore' ? 999 : creekDistance(x, z),
      fallsDistance: place === 'bookstore' ? 999 : Math.hypot(x - SITES.falls.x, z - SITES.falls.z),
      flow: world.flowAtZ(z),
      hollow: world.hollowAtPoint(x, z),
      night: tod === 'night',
      listen: powers.listenLevel,
    });
    engine.camera.getWorldDirection(viewForward).setY(0).normalize();
    valley.update(engine.camera.position, viewForward);
    atmosphere.sprite.visible = place === 'forest';
    atmosphere.follow(engine.camera.position, viewForward);
    // motes burn brighter as the light goes: the sun's strength stands in for the hour
    const dark = THREE.MathUtils.clamp(1 - lighting.current.sunIntensity / 2.2, 0, 1) * (tod === 'night' || tod === 'dusk' ? 1 : 0.4);
    atmosphere.glow.value += (2.4 + dark * 1.6 - atmosphere.glow.value) * (1 - Math.exp(-dt * 2));
    atmosphere.night.value += ((tod === 'night' ? 1 : 0) - atmosphere.night.value) * (1 - Math.exp(-dt * 0.5));
  });

  let debugApi: DebugApi | null = null;
  if (params.debug) {
    debugApi = {
      params,
      spots: Object.keys(SPOTS),
      teleport,
      enterPlace: (next) => api.enterPlace(next),
      place: (x, z, yaw) => {
        player.place(x, z, yaw, ground);
        rig.snapBehind(yaw);
      },
      setTimeOfDay: (next) => {
        if (!TIMES_OF_DAY.includes(next)) throw new Error(`unknown time of day ${next}`);
        tod = next;
        applyLight(tod);
      },
      walk: (seconds, intent) => {
        // a scripted step replaces a walk in progress, or the walk would steer straight over it
        walkTarget = null;
        input.scripted = { secondsLeft: seconds, intent };
      },
      walkTo: (x, z) =>
        new Promise((resolve) => {
          walkTarget = { x, z, arrived: resolve };
        }),
      setLook: (look) => world.setLook(look),
      setWorld: (values) => {
        if (values.hollow !== undefined) world.hollow.value = values.hollow;
        if (values.glass !== undefined) world.glass.value = values.glass;
        if (values.flowFront !== undefined) world.flowFront.value = values.flowFront;
        for (const site of HEAL_SITES) if (values.heal?.[site] !== undefined) world.healRadius[site].value = values.heal[site]!;
      },
      feeBee: () => ambience.feeBee(),
      keeperPose: (pose) => den.setPose(pose),
      keeperTune: (turns) => den.tune(turns),
      waypoint: () => api.waypoint(),
      plantNear: (plant, spot, reach) => api.plantNear(plant, spot, reach),
      wordStones: () => wordStonesLaid,
      groveObjects: () => ({ lying: [...groveRest].filter(([kind]) => kind !== groveHeld && groveObjects.isLying(kind)).map(([kind, p]) => ({ kind, x: p.x, z: p.z })), held: groveHeld }),
      grannyAppear: (at, seconds) => api.grannyAppear(at, seconds),
      setOutfit: wear,
      shots: Object.keys(SHOTS),
      playShot: (id) => {
        const shot = SHOTS[id];
        if (!shot) return false;
        playShot(shot);
        return true;
      },
      shotActive: () => shots.active,
      letterboxed: () => letterboxed,
      cameraState: () => ({ position: engine.camera.position.toArray(), direction: engine.camera.getWorldDirection(new THREE.Vector3()).toArray() }),
      cameraPose: (position, target) => {
        rig.mode = { kind: 'pose', position: new THREE.Vector3(...position), target: new THREE.Vector3(...target) };
      },
      cameraFollow: () => {
        rig.mode = { kind: 'follow' };
        rig.snapBehind(player.headingAsYaw);
      },
      freeze: (on) => {
        engine.frozen = on;
      },
      groundAt: (x, z) => ground.standAt(x, z, MOVEMENT.radius * MOVEMENT.feetShare),
      solidsNear: (count) =>
        valley.standables
          .map((s) => ({ x: s.x, z: s.z, rise: standables.topAt(s.x, s.z) - valley.heightfield.heightAt(s.x, s.z) }))
          .sort((a, b) => Math.hypot(a.x - player.position.x, a.z - player.position.z) - Math.hypot(b.x - player.position.x, b.z - player.position.z))
          .slice(0, count),
      trailObstacles: () => {
        const out: { x: number; z: number; rise: number }[] = [];
        for (let i = 0; i < TRAIL.length - 1; i++) {
          const [ax, az] = TRAIL[i]!;
          const [bx, bz] = TRAIL[i + 1]!;
          const steps = Math.ceil(Math.hypot(bx - ax, bz - az) / 0.4);
          for (let k = 0; k <= steps; k++) {
            const x = ax + ((bx - ax) * k) / steps;
            const z = az + ((bz - az) * k) / steps;
            const rise = standables.topUnder(x, z, 0.2) - valley.heightfield.heightAt(x, z);
            if (rise > 0.35) out.push({ x, z, rise });
          }
        }
        return out;
      },
      state: () => ({
        position: player.position.toArray(),
        heading: player.heading,
        speed: player.speed,
        tod,
        cameraYaw: rig.yaw,
        outfit,
        chickadee: chickadee.visible ? chickadee.position.toArray() : null,
        movement: player.movementState,
        mistFront: mistFront === NO_MIST ? null : mistFront,
        wisps: levitationWisp.count,
        camera: engine.camera.position.toArray(),
      }),
      levitation: (enabled, ceilingMeters = 4) => player.setLevitation({ enabled, ceilingMeters }),
      stats: () => ({ ...engine.stats(), cpuMs: engine.cpuMs, elapsed: engine.elapsed, tier, gpu, world: valley.stats() }),
      drawBreakdown: () => drawBreakdown(engine.renderer, () => lighting.sun.shadow.map),
      grantPower: (power) => powers.grant(power),
      powers: () => powers.usable(),
      listen: (on) => {
        powers.forceListen = on;
      },
      traces: () => powers.traces.list(),
      castOrb: () => powers.cast(engine.elapsed),
      castOrbAt: (x, y, z) => powers.castAt({ x, y, z }, engine.elapsed),
      orbScatter: () => powers.scatter.count,
      castOrbToward: (x, y, z) => powers.castToward({ x, y, z }, engine.elapsed),
      jars: () => den.jarPositions.flatMap((p, i) => (den.broken.has(i) ? [] : [{ x: p.x, y: p.y, z: p.z }])),
      ledgeTop: () => ledge.top,
      plantsNear: (x, z, reach) =>
        plants
          .map((p) => ({ kind: p.kind, x: p.x, z: p.z, scale: p.scale * (p.girth ?? 1), d: Math.hypot(p.x - x, p.z - z) }))
          .filter((p) => p.d <= reach)
          .sort((a, b) => a.d - b.d)
          .map(({ kind, x: px, z: pz, scale }) => ({ kind, x: px, z: pz, scale })),
      api,
      lastOrbHit: () => powers.orbs.lastHit,
      finds: () => findsLaid.filter((f) => finds.where(f.id)).map(({ id, x, y, z }) => ({ id, x, y, z })),
    };
  }

  // compile shaders before the first visible frame so the player never sees a hitch
  onStatus({ kind: 'loading', step: 'Warming the light' });
  // the powers' effects are hidden until first used: shown faintly in front of the camera for the compile and one
  // frame through the post chain, so the first Listen, orb or float does not stall on a shader
  const warmAt = engine.camera.getWorldDirection(new THREE.Vector3()).multiplyScalar(3).add(engine.camera.position);
  powers.warmUp(warmAt);
  levitationWisp.warmUp(warmAt);
  await engine.renderer.compileAsync(engine.scene, engine.camera);
  engine.renderOnce();
  powers.warmUp(null);
  levitationWisp.warmUp(null);
  engine.start();
  onStatus({ kind: 'ready', backend: engine.backend, tier, gpu });
  const opening = params.shot ? SHOTS[params.shot] : undefined;
  if (opening) playShot(opening);

  return {
    debug: debugApi,
    api,
    dispose() {
      reticle?.dispose();
      groveObjects.dispose();
      finds.dispose();
      input.dispose();
      ambience.dispose();
      assets.dispose();
      engine.dispose();
    },
  };
}

