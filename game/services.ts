/** Browser-side calls to the story's server routes, each safe to fail. */
import type { ForestSite } from '@/content/forest';
import { fallbackLine } from './forestVoice';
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
    async askForest(site: ForestSite, memory: string, sense: Sense | null, river: string | null = null) {
      const fallback = fallbackLine(site, river);
      if (!aiEnabled) return fallback;
      try {
        const res = await fetch('/api/forest', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ site, memory, sense, river }), signal: AbortSignal.timeout(5000) });
        const data = (await res.json()) as { text?: string };
        return data.text || fallback;
      } catch {
        return fallback;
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
