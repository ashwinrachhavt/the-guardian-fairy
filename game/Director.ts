/**
 * Turns story state into the world's behaviour (TECH_SPEC §3). It owns the order and timing of each beat and talks
 * to the engine only through EngineApi, to the player through StoryUi, and to the server through StoryServices.
 */
import { FOREST_FALLBACK, SAGE_RIVER_MEMORY, type ForestSite } from '@/content/forest';
import { creekX, SITES } from '@/engine/world/valley/layout';
import type { EngineApi, Zone } from './EngineApi';
import { reduce } from './story/reducer';
import type { Memory, Sense, StoryEvent, StoryState } from './story/state';

export type JournalEntry = { sense: Sense | null; text: string };
export type StoryUi = {
  /** resolves with what she wrote, or null if she closed the journal without offering */
  openJournal(site: ForestSite): Promise<JournalEntry | null>;
  say(text: string, seconds: number): void;
};
export type StoryServices = {
  askForest(site: ForestSite, memory: string, sense: Sense | null): Promise<string>;
  keepMemory(memory: Memory): void;
  save(state: StoryState): void;
};

const HEALED = 600;
const RIVER = { x: creekX(SITES.riverBend.z), z: SITES.riverBend.z };
const APPROACH: Zone = { id: 'river-approach', x: RIVER.x, z: RIVER.z, radius: 17 };
const BANK: Zone = { id: 'river-bank', x: RIVER.x + 3.4, z: RIVER.z, radius: 4.2, prompt: 'Kneel by the water' };
/** how far the first healing reaches: the bend and its banks, not yet the grove */
const RIVER_HEAL_RADIUS = 46;

export class Director {
  private state: StoryState;
  private busy = false;

  constructor(
    initial: StoryState,
    private readonly api: EngineApi,
    private readonly ui: StoryUi,
    private readonly services: StoryServices,
  ) {
    this.state = initial;
    api.onZoneEntered((id) => void this.entered(id));
    api.onInteract((id) => void this.interacted(id));
    void this.restore();
  }

  get current(): StoryState {
    return this.state;
  }

  private dispatch(event: StoryEvent) {
    const next = reduce(this.state, event);
    if (next === this.state) return false;
    this.state = next;
    this.services.save(next);
    return true;
  }

  /** put the world in the state a save describes, with no transitions */
  private async restore() {
    const { api } = this;
    const { riverBeat, chapter } = this.state;
    if (chapter === 'river' && riverBeat === 'arriving') {
      await api.changeWorld({ hollow: 0, glass: 0, flowFront: HEALED }, 0);
      api.setZones([APPROACH]);
      return;
    }
    if (chapter === 'river' && riverBeat === 'hollowRevealed') {
      await api.blendLight('overcast', 0);
      await api.changeWorld({ hollow: 1, glass: 1, flowFront: -HEALED }, 0);
      api.setZones([BANK]);
      return;
    }
    // the river is healed; a reload during the healing lands here and finishes the transformation quietly
    await api.blendLight('golden', 0);
    await api.changeWorld({ hollow: 1, glass: 1, flowFront: HEALED, heal: { river: RIVER_HEAL_RADIUS } }, 0);
    this.dispatch({ type: 'RIVER_HEALED' });
    this.dispatch({ type: 'TRANSFORMED' });
    api.wear('fairy');
    api.setZones([]);
  }

  private async entered(id: string) {
    if (id !== APPROACH.id || !this.dispatch({ type: 'ILLUSION_BROKEN' })) return;
    const { api } = this;
    api.setZones([BANK]);
    // the beauty was never real: colour, motion and sound leave together
    await Promise.all([api.changeWorld({ hollow: 1, glass: 1, flowFront: -HEALED }, 3.5), api.blendLight('overcast', 4.5)]);
  }

  private async interacted(id: string) {
    if (id !== BANK.id || this.busy || !this.dispatch({ type: 'JOURNAL_OPENED' })) return;
    const { api, ui, services } = this;
    this.busy = true;
    api.setControl(false);
    try {
      const entry = await ui.openJournal('river');
      if (!entry) {
        this.dispatch({ type: 'JOURNAL_CLOSED' });
        return;
      }
      const text = entry.text.trim() || SAGE_RIVER_MEMORY.text;
      const reply = await services.askForest('river', text, entry.sense).catch(() => FOREST_FALLBACK.river);
      const memory: Memory = { site: 'river', sense: entry.sense, text, reply, at: new Date().toISOString() };
      if (!this.dispatch({ type: 'RIVER_MEMORY_OFFERED', memory })) return;
      services.keepMemory(memory);
      api.setZones([]);
      await this.healRiver(reply);
    } finally {
      this.busy = false;
      api.setControl(true);
    }
  }

  private async healRiver(reply: string) {
    const { api, ui } = this;
    // her words go to the water
    api.lightTo(RIVER, 4);
    await api.wait(3.2);
    // colour first, then motion, then sound: the flow starts upstream of the bend and runs down past her
    await api.changeWorld({ flowFront: RIVER.z - 70 }, 0);
    ui.say(reply, 9);
    await Promise.all([api.changeWorld({ flowFront: HEALED, heal: { river: RIVER_HEAL_RADIUS } }, 9), api.blendLight('golden', 9)]);
    api.feeBee();
    this.dispatch({ type: 'RIVER_HEALED' });
    // the light she gave comes back for her
    api.petalSwirl(4);
    await api.wait(1.8);
    api.wear('fairy');
    await api.wait(2.4);
    this.dispatch({ type: 'TRANSFORMED' });
  }
}
