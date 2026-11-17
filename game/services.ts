/** Browser-side calls to the story's server routes, each safe to fail. */
import { FOREST_FALLBACK, type ForestSite } from '@/content/forest';
import type { StoryServices } from './Director';
import { saveStory } from './story/save';
import type { Memory, Sense } from './story/state';

const SESSION_KEY = 'sage.session';

function sessionId(store: Storage): string {
  let id = store.getItem(SESSION_KEY);
  if (!id) {
    id = crypto.randomUUID();
    store.setItem(SESSION_KEY, id);
  }
  return id;
}

export function browserServices(store: Storage, aiEnabled: boolean): StoryServices {
  return {
    async askForest(site: ForestSite, memory: string, sense: Sense | null) {
      if (!aiEnabled) return FOREST_FALLBACK[site];
      try {
        const res = await fetch('/api/forest', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ site, memory, sense }), signal: AbortSignal.timeout(5000) });
        const data = (await res.json()) as { text?: string };
        return data.text || FOREST_FALLBACK[site];
      } catch {
        return FOREST_FALLBACK[site];
      }
    },
    keepMemory(memory: Memory) {
      void fetch('/api/memory', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ sessionId: sessionId(store), site: memory.site, sense: memory.sense, text: memory.text, reply: memory.reply }),
      }).catch(() => {});
    },
    save: (state) => saveStory(store, state),
  };
}
