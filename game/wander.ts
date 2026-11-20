/**
 * Free roam after the credits (DECISIONS E23): the healed valley, every power, and twenty mushrooms and twenty stones
 * hidden in it. This lays out what is still to find (as things in the world, Listen traces and zones), counts each
 * one she picks, and when the last of a kind is found shows the valley's answer: light and sound, no words.
 */
import { tallyLine, WANDER_TEXT } from '@/content/wander';
import type { EngineApi, LaidFind, Zone } from './EngineApi';
import { CAIRN, FAIRY_RING_RADIUS, findId, MUSHROOMS, parseFindId, SITTING_ROCK, STONES } from './wanderFinds';
import { FIND_COUNT, type FindKind, type StoryEvent, type StoryState } from './story/state';
import { creekX } from '@/engine/world/valley/layout';

export type WanderHost = {
  api: EngineApi;
  state(): StoryState;
  dispatch(event: StoryEvent): boolean;
  /** a short count on screen ("Mushrooms 7 / 20") */
  tally(text: string): void;
  fade(black: boolean): Promise<void>;
};

/** how close she must be to pick one (m) */
const REACH = 1.7;
/** where she stands to watch each answer, what she faces (beside it, so she does not hide it), and for how long */
const RING_VIEW = { stand: { x: SITTING_ROCK.x + 6.5, z: SITTING_ROCK.z + 4 }, facing: { x: SITTING_ROCK.x + 1.2, z: SITTING_ROCK.z + 1.8 }, seconds: 9 };
const CAIRN_VIEW = { stand: { x: CAIRN.x - 0.2, z: CAIRN.z + 4.2 }, facing: { x: CAIRN.x - 1.3, z: CAIRN.z }, seconds: 9 };

/**
 * Where free roam begins: on the open bank below the falls, facing down the creek, so the first frame is the whole
 * healed valley in morning light and not whatever bush the ending left her beside.
 */
export const WANDER_ENTRY = { stand: { x: creekX(-126) + 3, z: -126 }, facing: { x: creekX(-96) + 3, z: -96 } } as const;

export const foundOf = (state: StoryState, kind: FindKind) => (kind === 'mushroom' ? state.wander.mushrooms : state.wander.stones);

export class Wander {
  private laid: LaidFind[] = [];
  private traces = new Set<string>();
  private busy = false;

  constructor(private readonly host: WanderHost) {}

  /** the world as the save describes it: what is still hidden, and any answer already given, with no fanfare */
  lay() {
    const { api } = this.host;
    const state = this.host.state();
    const hidden = [
      ...MUSHROOMS.flatMap((m, i) => (foundOf(state, 'mushroom').includes(i) ? [] : [{ id: findId('mushroom', i), kind: 'mushroom' as const, x: m.x, z: m.z }])),
      ...STONES.flatMap((s, i) => (foundOf(state, 'stone').includes(i) ? [] : [{ id: findId('stone', i), kind: 'stone' as const, x: s.x, z: s.z }])),
    ];
    this.laid = api.setFinds(hidden);
    for (const id of this.traces) api.listen.removeTrace(id);
    this.traces.clear();
    // they glow under Listen: just above the thing itself, so a stone on a high rock glows up there
    for (const f of this.laid) {
      api.listen.addTrace(`find-${f.id}`, { x: f.x, z: f.z, y: f.y + 0.03 }, 'mushroom');
      this.traces.add(`find-${f.id}`);
    }
    if (foundOf(state, 'mushroom').length === FIND_COUNT) void api.showFairyRing(SITTING_ROCK, FAIRY_RING_RADIUS, false);
    if (foundOf(state, 'stone').length === FIND_COUNT) void api.showCairn(CAIRN, false);
  }

  /** one small zone on each thing still hidden; a stone on a high rock is only reached from its top */
  zones(): Zone[] {
    return this.laid.map((f) => ({ id: f.id, x: f.x, z: f.z, y: f.y, radius: REACH, prompt: f.kind === 'mushroom' ? WANDER_TEXT.pickMushroom : WANDER_TEXT.pickStone }));
  }

  /** true if the interaction was a find (handled or not) */
  async interact(id: string): Promise<boolean> {
    const find = parseFindId(id);
    if (!find) return false;
    if (this.busy) return true;
    const { api, dispatch } = this.host;
    const found = find.kind === 'mushroom' ? dispatch({ type: 'MUSHROOM_FOUND', mushroom: find.index }) : dispatch({ type: 'STONE_FOUND', stone: find.index });
    if (!found) return true;
    api.pickFind(id);
    api.listen.removeTrace(`find-${id}`);
    this.traces.delete(`find-${id}`);
    this.laid = this.laid.filter((f) => f.id !== id);
    api.setZones(this.zones());
    const count = foundOf(this.host.state(), find.kind).length;
    this.host.tally(tallyLine(find.kind === 'mushroom' ? WANDER_TEXT.mushrooms : WANDER_TEXT.stones, count, FIND_COUNT));
    if (count === FIND_COUNT) await this.answer(find.kind);
    return true;
  }

  /** the last of a kind: she is brought to where the valley answers, and watches it */
  private async answer(kind: FindKind) {
    const { api } = this.host;
    this.busy = true;
    api.setControl(false);
    try {
      await api.wait(1.2);
      const view = kind === 'mushroom' ? RING_VIEW : CAIRN_VIEW;
      const target = kind === 'mushroom' ? SITTING_ROCK : CAIRN;
      await this.host.fade(true);
      api.stand(view.stand, view.facing);
      await this.host.fade(false);
      const shown = kind === 'mushroom' ? api.showFairyRing(SITTING_ROCK, FAIRY_RING_RADIUS, true) : api.showCairn(CAIRN, true);
      await Promise.all([shown, api.regard({ x: target.x, z: target.z, height: kind === 'mushroom' ? 0.4 : 0.9 }, view.seconds)]);
    } finally {
      this.busy = false;
      api.setControl(true);
    }
  }
}
