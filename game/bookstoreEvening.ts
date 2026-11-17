/**
 * The bookstore at closing (DECISIONS E12), one step at a time: carry each return to its gap, close up the shop,
 * then the donation box. The Director owns what happens after Granny's book is found.
 */
import { CLOSING_PROMPTS, LIGHTS_OUT_THOUGHT, OBJECTIVE, SHELVING_THOUGHTS } from '@/content/bookstore';
import { CART_STAND, CLOSING_SPOTS, DONATION_BOX, ORIGIN, RETURNS } from '@/engine/interiors/layout';
import type { EngineApi, Zone } from './EngineApi';
import { nextClosingStep, type ClosingStep } from './story/bookstore';
import { RETURN_COUNT, type ClosingTask, type StoryEvent, type StoryState } from './story/state';

export type Evening = {
  api: EngineApi;
  say(text: string, seconds: number): void;
  setObjective(text: string | null): void;
  state(): StoryState;
  dispatch(event: StoryEvent): boolean;
};

export const DONATION_BOX_ZONE: Zone = { id: 'donation-box', x: ORIGIN.x + DONATION_BOX.x, z: ORIGIN.z + DONATION_BOX.z + 1.0, radius: 1.5, prompt: 'Look in the donation box' };
const THOUGHT_SECONDS = 4.5;
const at = (p: { x: number; z: number }) => ({ x: ORIGIN.x + p.x, z: ORIGIN.z + p.z });

function zoneFor(step: ClosingStep): Zone {
  switch (step.kind) {
    case 'take':
      return { id: 'shop-cart', ...at(CART_STAND), radius: 1.2, prompt: `Pick up ${RETURNS[step.book]!.title}` };
    case 'shelve':
      return { id: 'shop-gap', ...at(RETURNS[step.book]!.stand), radius: 1.3, prompt: `Shelve ${RETURNS[step.book]!.title}` };
    case 'close':
      return { id: `shop-${step.task}`, ...at(CLOSING_SPOTS[step.task].stand), radius: 1.0, prompt: CLOSING_PROMPTS[step.task] };
    case 'donationBox':
      return DONATION_BOX_ZONE;
  }
}

function objectiveFor(step: ClosingStep, state: StoryState): string {
  if (step.kind === 'take' || step.kind === 'shelve') return OBJECTIVE.returns(state.booksShelved.length, RETURN_COUNT);
  return step.kind === 'close' ? OBJECTIVE.close : OBJECTIVE.donationBox;
}

/** zones, the soft light and the objective line for whatever comes next */
export function showNextStep(evening: Evening) {
  const { api } = evening;
  const step = nextClosingStep(evening.state());
  if (!step) {
    api.setZones([]);
    api.highlight(null);
    evening.setObjective(null);
    return;
  }
  api.setZones([zoneFor(step)]);
  api.highlight(step.kind === 'take' ? { kind: 'cart' } : step.kind === 'shelve' ? { kind: 'gap', book: step.book } : step);
  api.showGrannyBook(step.kind === 'donationBox');
  evening.setObjective(objectiveFor(step, evening.state()));
}

/** put the shop as a save left it, with no transitions */
export async function restoreEvening(evening: Evening) {
  const { api } = evening;
  const state = evening.state();
  for (const book of state.booksShelved) api.shelveBook(book, true);
  for (const task of state.closing) api.closeUp(task, true);
  if (state.closing.includes('lights')) await api.blendLight('shopDusk', 0);
  if (state.booksShelved.length >= 2) api.chickadeeAtWindow();
  showNextStep(evening);
}

/** handles a shop zone's E; returns false for zones that are not the shop's (the donation box is the Director's) */
export function interactInShop(evening: Evening, id: string): boolean {
  const step = nextClosingStep(evening.state());
  if (!step || !id.startsWith('shop-')) return false;
  if (step.kind === 'take' && id === 'shop-cart') take(evening, step.book);
  else if (step.kind === 'shelve' && id === 'shop-gap') shelve(evening, step.book);
  else if (step.kind === 'close' && id === `shop-${step.task}`) void closeUp(evening, step.task);
  return true;
}

function take(evening: Evening, book: number) {
  if (!evening.dispatch({ type: 'BOOK_TAKEN', book })) return;
  evening.api.takeBook(book);
  showNextStep(evening);
}

function shelve(evening: Evening, book: number) {
  if (!evening.dispatch({ type: 'BOOK_SHELVED', book })) return;
  const { api } = evening;
  api.shelveBook(book);
  const thought = SHELVING_THOUGHTS[book];
  if (thought) evening.say(thought.text, THOUGHT_SECONDS);
  // the second book brings a visitor to the window
  if (evening.state().booksShelved.length === 2) api.chickadeeAtWindow();
  showNextStep(evening);
}

async function closeUp(evening: Evening, task: ClosingTask) {
  if (!evening.dispatch({ type: 'CLOSING_DONE', task })) return;
  const { api } = evening;
  api.closeUp(task);
  showNextStep(evening);
  if (task !== 'lights') return;
  // the room goes blue: the light the night film begins in
  evening.say(LIGHTS_OUT_THOUGHT.text, THOUGHT_SECONDS);
  await api.blendLight('shopDusk', 6);
}
