/**
 * Boots the engine for a scene and wires input, world, player, camera and lighting into one frame loop.
 * The only engine entry point the React layer calls.
 */
import * as THREE from 'three/webgpu';
import { Engine, type FrameStats } from './core/Engine';
import { Input, type Intent } from './core/Input';
import { Assets } from './core/assets';
import { readParams, TIMES_OF_DAY, type Params, type TimeOfDay } from './core/params';
import { KNOBS, cleanGpuName, guessTier, webglRendererName } from './core/quality';
import { Lighting } from './sky/Lighting';
import { Ambience } from './audio/Ambience';
import { ShotPlayer, type CinematicShot } from './cinematics/ShotPlayer';
import { SHOTS } from '@/content/cinematics/shots';
import { buildValley, type Valley } from './world/valley/ValleyScene';
import { HEAL_SITES, WorldState, type HealSite, type WorldLook } from './world/WorldState';
import { creekDistance, creekX, inPlayArea, SITES, SPOTS, TRAIL, VALLEY } from './world/valley/layout';
import { WATER_ABOVE_BED } from './world/valley/creek';
import { Colliders } from './world/Colliders';
import { Standables } from './world/Standables';
import { Player, type ClipInfo, type Ground } from './player/Player';
import { CameraRig, type CameraWorld } from './player/CameraRig';
import { OUTFITS, type Outfit } from './player/appearance';
import { Tweens } from './core/Tweens';
import { Motes } from './fx/Motes';
import { Atmosphere } from './fx/Atmosphere';
import { Words } from './fx/Words';
import { Markers } from './fx/Markers';
import { WordStones } from './fx/WordStones';
import { Chickadee } from './actors/Chickadee';
import { Animals } from './actors/Animals';
import { Den } from './actors/Den';
import { GrannySpirit, SPIRIT_HEIGHT } from './actors/GrannySpirit';
import { buildBookstore } from './interiors/Bookstore';
import { ORIGIN, resolveInRoom, ROOM, SHOP_SPAWN, wallDistance, WINDOW_SILL } from './interiors/layout';
import type { EngineApi, WordStonesLaid, Zone } from '@/game/EngineApi';
import { loadSettings } from '@/game/settings';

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
  /** the solid things nearest Sage: where each is and how far its top stands above the ground there (m) */
  solidsNear(count: number): { x: number; z: number; rise: number }[];
  /** points on the trail where something solid stands too high to walk over (should be empty) */
  trailObstacles(): { x: number; z: number; rise: number }[];
  keeperPose(pose: 'hunched' | 'turned' | 'open'): void;
  /** where the story's next step is, if guidance is showing one */
  waypoint(): { x: number; z: number } | null;
  /** where the river's word-stones and their stepping stones came to rest (null until the story lays them out) */
  wordStones(): WordStonesLaid | null;
  /** Granny's spirit at a point for a while (dawn) */
  grannyAppear(at: { x: number; z: number }, seconds: number): void;
  /** the chickadee's two-note song */
  feeBee(): void;
  setOutfit(name: Outfit): void;
  shots: string[];
  playShot(id: string): boolean;
  shotActive(): boolean;
  cameraState(): { position: number[]; direction: number[] };
  setLook(look: WorldLook): void;
  /** raw world uniforms for tuning: hollow 0..1, glass 0..1, creek flow front (z), healing radii (m) */
  setWorld(values: { hollow?: number; glass?: number; flowFront?: number; heal?: Partial<Record<HealSite, number>> }): void;
  /** hold the camera at a world position looking at a target (close-ups, authored shots) */
  cameraPose(position: [number, number, number], target: [number, number, number]): void;
  cameraFollow(): void;
  state(): { position: number[]; heading: number; speed: number; tod: TimeOfDay; cameraYaw: number; outfit: Outfit; chickadee: number[] | null };
  stats(): FrameStats & { cpuMs: number; tier: string; gpu: string; world: ReturnType<Valley['stats']> };
};

declare global {
  interface Window {
    __sage?: DebugApi;
    /** the live story state (debug and the playthrough script) */
    __story?: () => import('@/game/story/state').StoryState;
  }
}

const IDLE_INTENT: Intent = { moveX: 0, moveY: 0, lookX: 0, lookY: 0, run: false, jump: false, zoom: 0 };
const WALK_INTENT: Intent = { ...IDLE_INTENT, moveY: 1 };

export async function startGame(container: HTMLElement, onStatus: (s: GameStatus) => void): Promise<GameHandle> {
  const params = readParams(window.location.search, process.env.NODE_ENV === 'production');
  const gpu = cleanGpuName(webglRendererName());
  const chosen = loadSettings(window.localStorage).tier;
  const tier = params.tier ?? (params.test ? 'high' : chosen !== 'auto' ? chosen : guessTier(gpu));
  const knobs = KNOBS[tier];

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
  const [valley, character, clipInfo] = await Promise.all([
    buildValley(assets, knobs, world),
    assets.loadGLTF('/assets/character/sage.glb'),
    fetch('/assets/character/sage.clips.json').then((r) => r.json() as Promise<Record<string, ClipInfo>>),
  ]);
  engine.scene.add(valley.group);
  const colliders = new Colliders(valley.colliders);
  const cameraBlockers = new Colliders(valley.cameraBlockers);
  const standables = new Standables(valley.standables);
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
    contains: (x, z) => (place === 'bookstore' ? Math.abs(x - ORIGIN.x) < ROOM.halfX && Math.abs(z - ORIGIN.z) < ROOM.halfZ : inPlayArea(x, z) && (z >= mistFront + 1.5 || player.position.z < mistFront + 1)),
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

  const player = new Player(character, clipInfo, { curls: knobs.hairCurls });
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
  const wear = (name: Outfit) => {
    outfit = name;
    player.wear(outfitTextures[name], name === 'fairy');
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
  const atmosphere = new Atmosphere(world, Math.round(1100 * knobs.density));
  const words = new Words();
  const markers = new Markers((x, z) => valley.heightfield.heightAt(x, z));
  const wordStones = new WordStones();
  let wordStonesLaid: WordStonesLaid | null = null;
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
  const animals = new Animals((x, z) => valley.heightfield.heightAt(x, z), SITES.meadow);
  // the voice she carries: a small ember light at her shoulder
  const wisp = new THREE.PointLight(0xf2c46d, 0, 6);
  const wispGlow = new THREE.Mesh(new THREE.SphereGeometry(0.05, 10, 10), new THREE.MeshBasicNodeMaterial({ color: 0xffe2a6 }));
  wisp.add(wispGlow);
  wisp.visible = false;
  const den = new Den((x, z) => valley.heightfield.heightAt(x, z));
  // his portraits arrive after the world is up; until then (or if a file is missing) the stand-in sits there
  void Promise.all((['hunched', 'turned', 'open'] as const).map((pose) => assets.loadTexture(`/assets/character/keeper/${pose}.webp`, { color: true, repeat: 1 })))
    .then(([hunched, turned, open]) => {
      for (const map of [hunched!, turned!, open!]) map.wrapS = map.wrapT = THREE.ClampToEdgeWrapping;
      den.setPortraits({ hunched: hunched!, turned: turned!, open: open! });
    })
    .catch(() => {});
  const lantern = new THREE.PointLight(0xf2c46d, 0, 15);
  let lanternOn = false;
  let lanternTarget: { x: number; z: number } | null = null;
  let firefliesOn = false;
  let fireflyClock = 0;
  const tracks = new THREE.Group();
  const granny = new THREE.PointLight(0xd98bb0, 0, 14);
  const spirit = new GrannySpirit();
  /** the held camera that looks up at her, while she is there */
  let spiritView: { kind: 'pose'; position: THREE.Vector3; target: THREE.Vector3 } | null = null;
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
  engine.scene.add(atmosphere.sprite, motes.group, words.group, markers.group, wordStones.group, wordStones.light, chickadee.root, animals.group, wisp, den.group, lantern, tracks, granny, spirit.group, beacon);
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
    const now = new Set(zones.filter((zone) => Math.hypot(x - zone.x, z - zone.z) < zone.radius).map((zone) => zone.id));
    for (const id of now) if (!inside.has(id)) zoneEntered(id);
    inside = now;
    const next = (controlEnabled && !shots.active && zones.find((zone) => zone.prompt && now.has(zone.id))) || null;
    if (next?.id !== promptZone?.id) onStatus({ kind: 'prompt', text: next?.prompt ?? null });
    promptZone = next;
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
      const water = new THREE.Vector3(cx, valley.heightfield.heightAt(cx, target.z) + WATER_ABOVE_BED, target.z);
      const along = new THREE.Vector3(creekX(target.z + 1) - cx, 0, 1).normalize();
      void words.release(text, page, right, water, along, 6, seconds);
    },
    transform: async (seconds) => {
      const wasEnabled = controlEnabled;
      controlEnabled = false;
      onStatus({ kind: 'cinematic', active: true });
      const centre = () => player.position.clone().setY(player.position.y + 1.05);
      rig.mode = { kind: 'orbit', center: centre(), distance: 4.3, speed: (Math.PI * 1.25) / seconds };
      rig.pitch = 0.08;
      motes.swirl(() => player.position, 150, seconds * 0.9, 'rhodo');
      motes.swirl(() => player.position, 80, seconds * 0.9, 'ember');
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
      rig.mode = { kind: 'follow' };
      rig.snapBehind(player.headingAsYaw);
      onStatus({ kind: 'cinematic', active: false });
      controlEnabled = wasEnabled;
    },
    petalSwirl: (seconds) => motes.swirl(() => player.position, 90, seconds, 'rhodo'),
    feeBee: () => ambience.feeBee(),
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
        rig.minArm = 0.6;
        rig.crowdLift = 0;
        rig.ceiling = Infinity;
        rig.swingFromWalls = false;
        rig.focus = null;
        teleport('trailhead');
        chickadee.hide();
      }
    },
    takeBook: (index) => {
      bookstore.takeBook(index);
      ambience.shop('pickup');
    },
    shelveBook: (index, instant) => {
      bookstore.shelve(index, instant);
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
      if (!layout) {
        wordStones.set(null, [], []);
        return null;
      }
      const height = (x: number, z: number) => valley.heightfield.heightAt(x, z);
      const water = (z: number) => height(creekX(z), z) + WATER_ABOVE_BED;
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
      ambience.shop('pickup');
    },
    placeWordStone: (index, instant) => {
      wordStones.place(index, instant);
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
    animalReact: (animal, reaction) => animals.react(animal, reaction),
    setCarrying: (carrying) => {
      wisp.visible = carrying;
      wisp.intensity = carrying ? 2.2 : 0;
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
    setTracks: (points) => {
      tracks.clear();
      const print = new THREE.CircleGeometry(0.2, 12).rotateX(-Math.PI / 2).scale(0.75, 1, 1.6);
      const dark = new THREE.MeshBasicNodeMaterial({ color: 0x0c0a08, transparent: true, opacity: 0.7, depthWrite: false });
      for (const p of points) {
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
      den.group.visible = visible;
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
      return tweens.run(seconds * 0.6, (k) => {
        den.glow.value = 1 - k;
      });
    },
    setHoardLit: (lit) => {
      den.glow.value = lit ? 1 : 0;
    },
    grannyAppear: (at, seconds) => {
      const y = valley.heightfield.heightAt(at.x, at.z);
      granny.position.set(at.x, y + 1.3, at.z);
      grannyUntil = engine.elapsed + seconds;
      if (spirit.group.visible) return;
      // she rises well beyond the place Sage walks to, so she towers over the water
      const feet = player.position.clone();
      const away = new THREE.Vector3(at.x - feet.x, 0, at.z - feet.z);
      if (away.lengthSq() < 0.01) away.set(0, 0, -1);
      away.normalize();
      // she stands to one side of the falls, against the dark of the cliff and the trees: in front of the white
      // water her light is lost
      const side = new THREE.Vector3(-away.z, 0, away.x);
      const stand = new THREE.Vector3(at.x + away.x * 7 - side.x * 12, 0, at.z + away.z * 7 - side.z * 12);
      stand.y = valley.heightfield.heightAt(stand.x, stand.z) - 0.5;
      spirit.appear(stand, feet);
      // a low camera behind Sage and on her other side (clear ground, no ferns in the lens) looks up at her: Sage small in one corner of the frame,
      // Granny filling the rest
      const from = rig.restingPose(feet, rig.yaw);
      const to = { position: feet.clone().addScaledVector(away, -6).addScaledVector(side, 2.6).setY(feet.y + 0.9), target: stand.clone().setY(stand.y + SPIRIT_HEIGHT * 0.52) };
      const view = { kind: 'pose' as const, position: from.position.clone(), target: from.target.clone() };
      spiritView = view;
      rig.mode = view;
      void tweens.run(5, (k) => {
        view.position.lerpVectors(from.position, to.position, k);
        view.target.lerpVectors(from.target, to.target, k);
      });
    },
    setMarkers: (list) => markers.set(list),
    removeMarker: (id) => markers.remove(id),
    setGuide: (target) => {
      chickadee.setGuide(target);
      chickadee.appear(player.position);
    },
    teleport: (spot) => void teleport(spot),
    whereIsSage: () => (place === 'forest' ? { x: player.position.x, z: player.position.z, heading: player.heading } : null),
    regard: async (target, seconds) => {
      const feet = player.position.clone();
      const rest = rig.restingPose(feet, rig.yaw);
      const aim = new THREE.Vector3(target.x, valley.heightfield.heightAt(target.x, target.z) + (target.height ?? 1), target.z);
      // a vantage behind and above her, on the line from the target through Sage, so both are in frame
      const away = feet.clone().sub(aim).setY(0);
      const dist = Math.max(away.length(), 0.01);
      away.multiplyScalar(1 / dist);
      const side = new THREE.Vector3(-away.z, 0, away.x);
      const vantage = feet.clone().addScaledVector(away, 4.2).addScaledVector(side, 1.6);
      vantage.y = Math.max(feet.y + 2.6, ground.heightAt(vantage.x, vantage.z) + 1.2);
      const look = aim.clone().lerp(feet.clone().setY(feet.y + 1.2), 0.25);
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
      await tweens.run(Math.max(0, seconds - travel * 2), (k) => {
        pose.position.copy(vantage).addScaledVector(side, k * 0.5).setY(vantage.y + k * 0.25);
      }, (t) => t);
      const end = pose.position.clone();
      await tweens.run(travel, (k) => {
        pose.position.lerpVectors(end, rest.position, k);
        pose.target.lerpVectors(look, rest.target, k);
      });
      rig.mode = { kind: 'follow' };
      rig.snapBehind(rig.yaw);
      onStatus({ kind: 'cinematic', active: false });
      controlEnabled = wasEnabled;
    },
    setPaused: (paused) => {
      engine.frozen = paused;
      controlBeforePause = paused ? controlEnabled : controlBeforePause;
      controlEnabled = paused ? false : controlBeforePause;
      if (paused && document.pointerLockElement) document.exitPointerLock();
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
    wordStones.update(dt, player.position, player.heading);
    chickadee.update(dt, player.position);
    animals.update(dt);
    den.update(dt, engine.camera.position);
    bookstore.update(dt, { x: player.position.x, y: player.position.y, z: player.position.z, heading: player.heading });
    // lantern: warm light at her side, brighter as she nears the next sign
    const near = lanternTarget ? Math.max(0, 1 - Math.hypot(player.position.x - lanternTarget.x, player.position.z - lanternTarget.z) / 14) : 0;
    const wantLantern = lanternOn ? 2.4 + near * near * 7 + Math.sin(engine.elapsed * 11) * 0.12 : 0;
    lantern.intensity += (wantLantern - lantern.intensity) * (1 - Math.exp(-dt * 4));
    // held low and a step ahead, so it lights the ground and not her hair
    lantern.position.set(player.position.x + Math.sin(player.heading) * 0.7, player.position.y + 0.65, player.position.z + Math.cos(player.heading) * 0.7);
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
    }
    granny.intensity += ((here ? 4 : 0) - granny.intensity) * (1 - Math.exp(-dt * 1.5));
    grannyPetals -= dt;
    if (here && grannyPetals <= 0) {
      grannyPetals = 0.5;
      const feet = granny.position.clone().setY(granny.position.y - 1.3);
      motes.swirl(() => feet, 26, 3.2, 'rhodo');
      motes.swirl(() => feet, 8, 3.2, 'ember');
    }
    if (wisp.visible) wisp.position.set(player.position.x + Math.sin(engine.elapsed * 1.7) * 0.35, player.position.y + 1.55 + Math.sin(engine.elapsed * 2.6) * 0.08, player.position.z + Math.cos(engine.elapsed * 1.7) * 0.35);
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
    player.update(dt, intent, directed?.yaw ?? walking?.yaw ?? rig.yaw, ground);
    rig.update(dt, intent, player.position, player.speed, player.headingAsYaw);
    lighting.follow(player.position);
    const { x, z } = player.position;
    ambience.update({
      creekDistance: place === 'bookstore' ? 999 : creekDistance(x, z),
      fallsDistance: place === 'bookstore' ? 999 : Math.hypot(x - SITES.falls.x, z - SITES.falls.z),
      flow: world.flowAtZ(z),
      hollow: world.hollowAtPoint(x, z),
      night: tod === 'night',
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
      waypoint: () => api.waypoint(),
      wordStones: () => wordStonesLaid,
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
      }),
      stats: () => ({ ...engine.stats(), cpuMs: engine.cpuMs, tier, gpu, world: valley.stats() }),
    };
  }

  // compile shaders before the first visible frame so the player never sees a hitch
  onStatus({ kind: 'loading', step: 'Warming the light' });
  await engine.renderer.compileAsync(engine.scene, engine.camera);
  engine.start();
  onStatus({ kind: 'ready', backend: engine.backend, tier, gpu });
  const opening = params.shot ? SHOTS[params.shot] : undefined;
  if (opening) playShot(opening);

  return {
    debug: debugApi,
    api,
    dispose() {
      input.dispose();
      ambience.dispose();
      assets.dispose();
      engine.dispose();
    },
  };
}

