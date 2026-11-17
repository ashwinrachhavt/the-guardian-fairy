import { afterEach, describe, expect, it, vi } from 'vitest';
import { POST as forest } from '@/app/api/forest/route';
import { POST as memory } from '@/app/api/memory/route';
import { FOREST_FALLBACK } from '@/content/forest';

const post = (body: unknown) => new Request('http://test/api', { method: 'POST', body: JSON.stringify(body) });
const ask = { site: 'river', memory: 'the creek at dusk', sense: 'sound' };

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe('/api/forest', () => {
  it('answers with the fallback line when no AI is configured', async () => {
    const res = await forest(post(ask));
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ text: FOREST_FALLBACK.river, source: 'fallback' });
  });

  it('echoes her river words in the den fallback, and accepts requests without them', async () => {
    const den = { site: 'den', memory: 'my aunt', sense: null };
    expect((await (await forest(post({ ...den, river: 'The creek behind the house, loud after rain.' }))).json()).text).toContain('the creek behind the house');
    expect((await (await forest(post(den))).json()).text).toBe(FOREST_FALLBACK.den);
  });

  it('answers with the fallback when the AI errors, times out or says something banned', async () => {
    vi.stubEnv('AI_BASE_URL', 'http://ai');
    vi.stubEnv('AI_API_KEY', 'k');
    vi.stubEnv('AI_MODEL', 'm');
    for (const impl of [
      () => Promise.reject(new Error('down')),
      () => Promise.resolve(new Response('nope', { status: 500 })),
      () => Promise.resolve(Response.json({ choices: [{ message: { content: 'I am your grandmother.' } }] })),
    ]) {
      vi.stubGlobal('fetch', vi.fn(impl));
      expect((await (await forest(post(ask))).json()).source).toBe('fallback');
    }
  });

  it('passes a clean AI reply through', async () => {
    vi.stubEnv('AI_BASE_URL', 'http://ai');
    vi.stubEnv('AI_API_KEY', 'k');
    vi.stubEnv('AI_MODEL', 'm');
    vi.stubGlobal('fetch', vi.fn(() => Promise.resolve(Response.json({ choices: [{ message: { content: 'We... hear it. The dusk water.' } }] }))));
    expect(await (await forest(post(ask))).json()).toEqual({ text: 'We... hear it. The dusk water.', source: 'ai' });
  });

  it('rejects a malformed body', async () => {
    expect((await forest(post({ site: 'moon' }))).status).toBe(400);
  });
});

describe('/api/memory', () => {
  const row = { sessionId: 'abcdefgh1234', site: 'river', sense: 'sound', text: 'a memory', reply: 'We remember.' };

  it('reports not-kept without failing when Supabase is not configured or is down', async () => {
    expect(await (await memory(post(row))).json()).toEqual({ ok: false });
    vi.stubEnv('SUPABASE_URL', 'http://db');
    vi.stubEnv('SUPABASE_SERVICE_ROLE_KEY', 'k');
    vi.stubGlobal('fetch', vi.fn(() => Promise.reject(new Error('down'))));
    expect(await (await memory(post(row))).json()).toEqual({ ok: false });
  });

  it('inserts the row with the service key', async () => {
    vi.stubEnv('SUPABASE_URL', 'http://db');
    vi.stubEnv('SUPABASE_SERVICE_ROLE_KEY', 'k');
    const fetchMock = vi.fn((_url: string, _init: RequestInit) => Promise.resolve(new Response(null, { status: 201 })));
    vi.stubGlobal('fetch', fetchMock);
    expect(await (await memory(post(row))).json()).toEqual({ ok: true });
    const [url, init] = fetchMock.mock.calls[0]!;
    expect(url).toBe('http://db/rest/v1/memories');
    expect(JSON.parse(init.body as string)).toMatchObject({ session_id: 'abcdefgh1234', memory_text: 'a memory', forest_reply: 'We remember.' });
  });
});
