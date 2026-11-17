/**
 * The forest's reply to a memory. Always answers 200 with a line: the AI's if it arrives in time and passes the
 * filter, the author's fallback otherwise. The memory text is never logged.
 */
import { z } from 'zod';
import { fallbackLine, filterReply, forestMessages } from '@/game/forestVoice';

const Body = z.object({
  site: z.enum(['river', 'den']),
  memory: z.string().max(2000),
  sense: z.string().max(40).nullable(),
  /** her river memory, for the den's echo */
  river: z.string().max(2000).nullable().optional(),
});

const TIMEOUT_MS = 3000;

export async function POST(request: Request) {
  const parsed = Body.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return Response.json({ error: 'bad request' }, { status: 400 });
  const { site, memory, sense } = parsed.data;
  const river = parsed.data.river ?? null;
  const fallback = Response.json({ text: fallbackLine(site, river), source: 'fallback' });
  const { AI_BASE_URL, AI_API_KEY, AI_MODEL } = process.env;
  if (!AI_BASE_URL || !AI_API_KEY || !AI_MODEL || !memory.trim()) return fallback;
  try {
    const res = await fetch(`${AI_BASE_URL}/chat/completions`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', authorization: `Bearer ${AI_API_KEY}` },
      body: JSON.stringify({ model: AI_MODEL, messages: forestMessages(site, memory, sense, river), max_tokens: 120, temperature: 0.8 }),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    if (!res.ok) return fallback;
    const data = (await res.json()) as { choices?: { message?: { content?: unknown } }[] };
    const text = filterReply(data.choices?.[0]?.message?.content);
    return text ? Response.json({ text, source: 'ai' }) : fallback;
  } catch {
    return fallback;
  }
}
