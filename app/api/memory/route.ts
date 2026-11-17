/**
 * Keeps a written memory and the forest's reply in the keepsake table (DECISIONS D5). Failure is silent to the
 * player: the client also keeps its own copy. The memory text is never logged.
 */
import { z } from 'zod';

const Body = z.object({
  sessionId: z.string().min(8).max(64),
  site: z.enum(['river', 'den']),
  sense: z.string().max(40).nullable(),
  text: z.string().min(1).max(2000),
  reply: z.string().max(600),
});

export async function POST(request: Request) {
  const parsed = Body.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return Response.json({ ok: false }, { status: 400 });
  const { SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY } = process.env;
  if (!SUPABASE_URL || !SUPABASE_SERVICE_ROLE_KEY) return Response.json({ ok: false });
  const { sessionId, site, sense, text, reply } = parsed.data;
  try {
    const res = await fetch(`${SUPABASE_URL}/rest/v1/memories`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', apikey: SUPABASE_SERVICE_ROLE_KEY, authorization: `Bearer ${SUPABASE_SERVICE_ROLE_KEY}`, prefer: 'return=minimal' },
      body: JSON.stringify({ session_id: sessionId, site, sense, memory_text: text, forest_reply: reply }),
      signal: AbortSignal.timeout(5000),
    });
    return Response.json({ ok: res.ok });
  } catch {
    return Response.json({ ok: false });
  }
}
