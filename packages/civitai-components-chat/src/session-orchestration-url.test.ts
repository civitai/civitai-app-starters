import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { chatConfig, configureChat, ORCH_URL } from './config.js';
import { ChatSession } from './session.js';

/**
 * `configureChat({ orchestrationUrl })` moves every orchestrator request the page makes onto the
 * page's own base. Driven through `ChatSession` as `<civitai-chat>` builds it: every request goes out
 * through the global fetch, faked here, and `app.orchestration` throws, so a call still sent through
 * it (to wherever the page's `initialize()` pointed it) fails the test.
 */

const BASE = 'https://chat.example/api/orchestration';
const OPENROUTER = 'https://openrouter.ai/';

const encoder = new TextEncoder();
const chunk = (delta: Record<string, unknown>, finish: string | null = null) =>
  `data: ${JSON.stringify({ id: 'c', object: 'chat.completion.chunk', created: 1, model: 'm', choices: [{ index: 0, delta, finish_reason: finish }] })}\n\n`;

function fakeNetwork() {
  const log: { method: string; url: string }[] = [];
  const fetch = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = String(input instanceof Request ? input.url : input);
    const method = (init?.method ?? (input instanceof Request ? input.method : 'GET')).toUpperCase();
    log.push({ method, url });
    if (url.endsWith('/chat/completions')) {
      if (!JSON.parse(typeof init?.body === 'string' ? init.body : '{}').stream) {
        return Response.json({ id: 't', object: 'chat.completion', created: 1, model: 'm', choices: [{ index: 0, message: { role: 'assistant', content: 'Tides' }, finish_reason: 'stop' }] });
      }
      const parts = [chunk({ role: 'assistant', content: 'High tide is at 7:40.' }), chunk({}, 'stop'), 'data: [DONE]\n\n'];
      const stream = new ReadableStream<Uint8Array>({
        pull(controller) {
          const part = parts.shift();
          if (part === undefined) controller.close();
          else controller.enqueue(encoder.encode(part));
        },
      });
      return new Response(stream, { headers: { 'Content-Type': 'text/event-stream' } });
    }
    if (url.includes('/v2/consumer/workflows') && method === 'GET') return Response.json({ items: [], next: '' });
    if (url.includes('/v2/consumer/workflows') && method === 'POST') return Response.json({ id: `wf-${log.length}`, cost: { total: 0 }, steps: [{ output: { socketUrl: 'wss://voice.example/s' } }] });
    if (url.endsWith('/v2/consumer/blobs/upload')) return Response.json({ uploadUrl: 'https://storage.example/presigned' });
    return Response.json({});
  });
  return { fetch, log };
}

function setup() {
  vi.spyOn(console, 'warn').mockImplementation(() => undefined);
  const network = fakeNetwork();
  vi.stubGlobal('fetch', network.fetch);
  const refuse = vi.fn(async () => {
    throw new Error('sent through app.orchestration');
  });
  const app = {
    getToken: async () => 'token',
    site: {},
    orchestration: { submitWorkflow: refuse, queryWorkflows: refuse, cancelWorkflow: refuse, getWorkflow: refuse },
  } as never;
  const session = new ChatSession(app, { mcp: () => ({ orchestration: false, site: false }) });
  return { session, network, refuse };
}

describe('configureChat({ orchestrationUrl })', () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'Date'] });
  });
  afterEach(() => {
    configureChat({ orchestrationUrl: ORCH_URL });
    vi.useRealTimers();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it("sends every orchestrator request of a reply, a saved chat, the model list, voice and uploads to the page's base", async () => {
    configureChat({ orchestrationUrl: `${BASE}/` });
    const { session, network, refuse } = setup();
    session.newConversation();

    let settled = false;
    const done = session.send('when is high tide?').finally(() => (settled = true));
    for (let ms = 0; !settled && ms < 60_000; ms += 250) await vi.advanceTimersByTimeAsync(250);
    await done;
    expect(session.store.current!.turns.at(-1)!.assistant.status).toBe('done');

    await session.store.refreshList();
    await session.modelCatalog.load();
    const live = await session.openLiveSpeech();
    session.cancelWorkflow(live.workflowId);
    await session.api.presignUpload();
    await session.api.getFreeTier();
    await vi.advanceTimersByTimeAsync(0);

    const urls = network.log.map((request) => request.url);
    // Each kind of call was made, so the check below covers it.
    for (const path of ['/v1/chat/completions', '/v1/models', '/v2/consumer/workflows', '/v2/consumer/blobs/upload', '/v2/consumer/free-tier']) {
      expect(urls.some((url) => url.startsWith(`${BASE}${path}`))).toBe(true);
    }
    expect(network.log).toContainEqual({ method: 'PUT', url: `${BASE}/v2/consumer/workflows/${live.workflowId}` });
    expect(urls.filter((url) => !url.startsWith(`${BASE}/`) && !url.startsWith(OPENROUTER))).toEqual([]);
    expect(refuse).not.toHaveBeenCalled();
    expect(session.orchestrationMcp.url).toBe(`${BASE}/mcp/v2`);
  });

  it('leaves workflow calls on app.orchestration while the base is the public orchestrator', async () => {
    const { session, refuse } = setup();
    await expect(session.store.refreshList()).rejects.toThrow('sent through app.orchestration');
    expect(refuse).toHaveBeenCalled();
    expect(session.orchestrationMcp.url).toBe(`${ORCH_URL}/mcp/v2`);
    expect(chatConfig.orchestrationUrl).toBe(ORCH_URL);
  });
});
