/** The keepsake page: what Sage wrote and what the forest answered, in the order she lived it. Pure, no DOM. */
import type { Memory } from './story/state';

export type KeepsakeEntry = { site: Memory['site']; heading: string; words: string; reply: string; date: string };

const HEADINGS: Record<Memory['site'], string> = { river: 'At the river', den: 'At the keeper’s den' };
const SITE_ORDER: readonly Memory['site'][] = ['river', 'den'];

/** a long date in the reader's own calendar, or an empty string if the stored time cannot be read */
export function humanDate(iso: string): string {
  const time = new Date(iso);
  if (Number.isNaN(time.getTime())) return '';
  return time.toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' });
}

export function keepsakeEntries(memories: readonly Memory[]): KeepsakeEntry[] {
  // a stable sort keeps two memories from the same place in the order she wrote them
  return [...memories]
    .sort((a, b) => SITE_ORDER.indexOf(a.site) - SITE_ORDER.indexOf(b.site))
    .map((m) => ({ site: m.site, heading: HEADINGS[m.site], words: m.text, reply: m.reply, date: humanDate(m.at) }));
}
