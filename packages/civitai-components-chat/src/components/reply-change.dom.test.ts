import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';

import type { ChatConversation } from '../store/conversation-store.js';
import { memoryStore, sse, textReply, urlOf } from '../test-support/fake-backend.js';
import { fakeRunner, RUNNER_URL } from '../test-support/fake-runner.js';
import type { CivitaiChat, ReplyChangeDetail } from './civitai-chat.js';
import { defineElements } from './define.js';

/**
 * `replying` and `reply-change`: whether a reply runs in the open chat, and an event as one starts and
 * ends and as the open chat changes, carrying that chat's latest reply's words. A page shows one line
 * of the latest reply, "replying…", and an unread dot when a reply finishes, from these alone.
 */

beforeAll(() => defineElements());
afterEach(() => {
  document.body.replaceChildren();
  localStorage.clear();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

// Every reply's words differ from each other's, and none is '' (the text of a chat with no reply).
const FIRST_REPLY = ['Rivers of Peru: ', 'Amazon and Ucayali.'];
const SECOND_REPLY = 'Lakes of Chile: Llanquihue.';
const CUT_WORDS = 'Half an answer about deserts';
const HANGING_WORDS = 'Planning the picnic';
const ALPHA_REPLY = 'Saved alpha reply about owls.';
const BETA_REPLY = 'Saved beta reply about herons.';
const REMOTE_REPLY = 'Remote reply about glaciers.';

const T = '2026-10-15T00:00:00Z';
const chunk = (delta: Record<string, unknown>, finish: string | null = null) => ({ id: 'r', object: 'chat.completion.chunk', created: 0, model: 'm', choices: [{ index: 0, delta, finish_reason: finish }] });
const encoder = new TextEncoder();

/** A reply that writes `words` and then never ends, until the request is aborted (Stop, or the chat is left). */
function hanging(words: string, signal: AbortSignal | null | undefined): Response {
  const body = new ReadableStream<Uint8Array>({
    start(controller) {
      controller.enqueue(encoder.encode(`data: ${JSON.stringify(chunk({ role: 'assistant', content: words }))}\n\n`));
      signal?.addEventListener('abort', () => controller.error(new DOMException('The operation was aborted.', 'AbortError')));
    },
  });
  return new Response(body, { headers: { 'content-type': 'text/event-stream' } });
}

/** `held`: answered with `words` (in pieces) once the test calls `release()`; `hang`: never ends; `cut`: words, then the service fails. */
type Answer = { words: string[] } | { held: string[] } | 'hang' | 'cut';

/** The host's gateway, answering each reply request from `answers` in order. `release()` lets a held one go. */
function gateway(answers: Answer[]) {
  let release: () => void = () => {
    throw new Error('no reply is held');
  };
  vi.stubGlobal(
    'fetch',
    vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      if (!urlOf(input).includes('/v1/chat/completions')) return new Response('not here', { status: 404 });
      const body = JSON.parse(String(init?.body)) as { stream?: boolean };
      // Naming a new chat: refused, so it changes nothing here.
      if (!body.stream) return new Response('no titles here', { status: 500 });
      const next = answers.shift();
      if (next === undefined) throw new Error('the test asked for more replies than it scripted');
      if (next === 'hang') return hanging(HANGING_WORDS, init?.signal);
      if (next === 'cut') return sse(chunk({ role: 'assistant', content: CUT_WORDS }), { error: { message: 'The model is down', type: 'server_error' } });
      if ('words' in next) return textReply(...next.words);
      return new Promise<Response>((resolve) => (release = () => resolve(textReply(...next.held))));
    }),
  );
  return { release: () => release() };
}

interface Seen {
  detail: ReplyChangeDetail;
  /** `replying` as the event fired. */
  replying: boolean;
  bubbles: boolean;
  composed: boolean;
}

/**
 * Mounts the chat inside another element's shadow root, with `reply-change` heard on `document`: only
 * an event that bubbles and is composed reaches it there.
 */
async function mount(setup: (chat: CivitaiChat) => void): Promise<{ chat: CivitaiChat; seen: Seen[] }> {
  vi.spyOn(console, 'warn').mockImplementation(() => undefined);
  const chat = document.createElement('civitai-chat');
  const seen: Seen[] = [];
  const listener = (event: Event) => {
    if (event.type !== 'reply-change') return;
    seen.push({ detail: (event as CustomEvent<ReplyChangeDetail>).detail, replying: chat.replying, bubbles: event.bubbles, composed: event.composed });
  };
  document.addEventListener('reply-change', listener);
  setup(chat);
  const host = document.createElement('div');
  host.attachShadow({ mode: 'open' }).append(chat);
  document.body.append(host);
  await vi.waitFor(() => expect(chat.shadowRoot!.querySelector('civitai-chat-composer')).not.toBeNull(), { timeout: 10_000 });
  await vi.waitFor(() => expect(chat.canSend).toBe(true));
  return { chat, seen };
}

const details = (seen: Seen[]) => seen.map((s) => s.detail);
const settle = (ms = 80) => new Promise((resolve) => setTimeout(resolve, ms));
const stopButton = (chat: CivitaiChat) => chat.shadowRoot!.querySelector<HTMLButtonElement>('button.cvt-send[aria-label="Stop"]');
const threadText = (chat: CivitaiChat) => chat.shadowRoot!.querySelector('civitai-chat-thread')?.textContent ?? '';
const openFromHistory = (chat: CivitaiChat, id: string) =>
  chat.shadowRoot!.querySelector('civitai-chat-sidebar')!.dispatchEvent(new CustomEvent('cvt-open', { detail: { id }, bubbles: true, composed: true }));
const backendChat = (store = memoryStore()) => (chat: CivitaiChat) => {
  chat.backend = { url: '/api/llm', model: 'host/default-model', store };
};

const savedTurn = (words: string, reply: string) => ({ seq: 1, createdAt: T, user: { content: words, attachments: [] }, assistant: { status: 'done', messages: [{ role: 'assistant', content: reply }] } });
const record = (id: string, turns: unknown[]): ChatConversation => ({ id, title: id, titleSource: 'llm', createdAt: T, updatedAt: T, turns: turns as never });

describe('<civitai-chat> replying and reply-change', () => {
  it('fires running: true as a reply starts and running: false with its final words as it ends, once each', async () => {
    const answers = gateway([{ held: FIRST_REPLY }, { held: [SECOND_REPLY] }]);
    const { chat, seen } = await mount(backendChat());
    const id = chat.chatId!;
    // The new chat the chat starts on, with no reply yet.
    expect(details(seen)).toEqual([{ chatId: id, running: false, text: '' }]);
    expect(chat.replying).toBe(false);

    void chat.send('Name rivers in Peru');
    await vi.waitFor(() => expect(seen).toHaveLength(2));
    expect(seen[1]!.detail).toEqual({ chatId: id, running: true, text: '' });
    expect(chat.replying).toBe(true);

    answers.release();
    await vi.waitFor(() => expect(seen).toHaveLength(3));
    expect(seen[2]!.detail).toEqual({ chatId: id, running: false, text: FIRST_REPLY.join('') });
    expect(chat.replying).toBe(false);

    // The next reply starts with no words of its own, and ends with its own.
    void chat.send('And lakes in Chile');
    await vi.waitFor(() => expect(seen).toHaveLength(4));
    expect(seen[3]!.detail).toEqual({ chatId: id, running: true, text: '' });
    answers.release();
    await vi.waitFor(() => expect(seen).toHaveLength(5));
    expect(seen[4]!.detail).toEqual({ chatId: id, running: false, text: SECOND_REPLY });
    await settle();
    // Not once per word, and nothing twice.
    expect(seen).toHaveLength(5);
    // `replying` read the same as each event said, and every event left the chat's shadow root.
    expect(seen.map((s) => s.replying)).toEqual(seen.map((s) => s.detail.running));
    expect(seen.every((s) => s.bubbles && s.composed)).toBe(true);
  });

  it('ends with running: false and the words kept when the reply fails', async () => {
    gateway(['cut']);
    const { chat, seen } = await mount(backendChat());
    const id = chat.chatId!;
    void chat.send('Tell me about deserts');
    await vi.waitFor(() => expect(seen.at(-1)!.detail.running).toBe(false), { timeout: 5_000 });
    await vi.waitFor(() => expect(seen).toHaveLength(3));
    expect(details(seen).slice(1)).toEqual([
      { chatId: id, running: true, text: '' },
      { chatId: id, running: false, text: CUT_WORDS },
    ]);
    expect(chat.replying).toBe(false);
  });

  it('ends with running: false and the words shown so far when the viewer stops the reply', async () => {
    gateway(['hang']);
    const { chat, seen } = await mount(backendChat());
    const id = chat.chatId!;
    void chat.send('Plan a picnic');
    await vi.waitFor(() => expect(threadText(chat)).toContain(HANGING_WORDS));
    expect(chat.replying).toBe(true);
    stopButton(chat)!.click();
    await vi.waitFor(() => expect(seen).toHaveLength(3));
    expect(details(seen).slice(1)).toEqual([
      { chatId: id, running: true, text: '' },
      { chatId: id, running: false, text: HANGING_WORDS },
    ]);
    expect(chat.replying).toBe(false);
    await settle();
    expect(seen).toHaveLength(3);
  });

  it('names each chat opened, and newChat(), with that chat\'s latest reply, or \'\' when it has none; reopening the open chat fires nothing', async () => {
    gateway([]);
    const store = memoryStore([record('ALPHA', [savedTurn('owls?', ALPHA_REPLY)]), record('BETA', [savedTurn('herons?', BETA_REPLY)]), record('EMPTY', [])]);
    const { chat, seen } = await mount(backendChat(store));
    const first = chat.chatId!;

    chat.conversationId = 'ALPHA';
    await vi.waitFor(() => expect(seen).toHaveLength(2));
    chat.conversationId = 'BETA';
    await vi.waitFor(() => expect(seen).toHaveLength(3));
    chat.conversationId = 'EMPTY';
    await vi.waitFor(() => expect(seen).toHaveLength(4));
    chat.newChat();
    await vi.waitFor(() => expect(seen).toHaveLength(5));
    const fresh = chat.chatId!;
    // Opened from the list, as the viewer does.
    openFromHistory(chat, 'ALPHA');
    await vi.waitFor(() => expect(seen).toHaveLength(6));
    // ALPHA from the list again while it is open: it is read again, and nothing changed.
    const loads = store.calls.filter((call) => call === 'load ALPHA').length;
    openFromHistory(chat, 'ALPHA');
    await vi.waitFor(() => expect(store.calls.filter((call) => call === 'load ALPHA').length).toBe(loads + 1));
    await settle();

    expect(fresh).not.toBe(first);
    expect(details(seen)).toEqual([
      { chatId: first, running: false, text: '' },
      { chatId: 'ALPHA', running: false, text: ALPHA_REPLY },
      { chatId: 'BETA', running: false, text: BETA_REPLY },
      { chatId: 'EMPTY', running: false, text: '' },
      { chatId: fresh, running: false, text: '' },
      { chatId: 'ALPHA', running: false, text: ALPHA_REPLY },
    ]);
    expect(seen.every((s) => s.replying === false)).toBe(true);
  });

  it('a reply left running is not a reply in the chat opened next: running: false there at once, and nothing when it ends', async () => {
    gateway(['hang']);
    const { chat, seen } = await mount(backendChat());
    const left = chat.chatId!;
    void chat.send('Plan a picnic');
    await vi.waitFor(() => expect(threadText(chat)).toContain(HANGING_WORDS));
    chat.newChat();
    const fresh = chat.chatId!;
    expect(fresh).not.toBe(left);
    // At once, while the reply left behind may still be ending.
    expect(chat.replying).toBe(false);
    await vi.waitFor(() => expect(seen).toHaveLength(3));
    expect(seen[2]!.detail).toEqual({ chatId: fresh, running: false, text: '' });
    await settle(150);
    expect(details(seen)).toEqual([
      { chatId: left, running: false, text: '' },
      { chatId: left, running: true, text: '' },
      { chatId: fresh, running: false, text: '' },
    ]);
    expect(chat.replying).toBe(false);
  });
});

describe('<civitai-chat runner="remote"> reply-change', () => {
  it('fires as a reply the runner runs starts and as it ends, with the words the run ended with', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const runner = fakeRunner();
    const store = memoryStore();
    const { chat, seen } = await mount((c) => {
      vi.stubGlobal('fetch', vi.fn(async () => new Response('not here', { status: 404 })));
      c.runner = 'remote';
      c.remoteRunner = { url: RUNNER_URL, fetch: runner.fetch, reconnectDelaysMs: [0] };
      c.backend = { model: 'host/default', store } as never;
    });
    const id = chat.chatId!;
    void chat.send('Tell me about glaciers');
    await vi.waitFor(() => expect(runner.openStreams('r1')).toBe(1));
    expect(chat.replying).toBe(true);
    runner.push('r1', { type: 'text-delta', index: 0, text: 'Remote reply ' });
    runner.push('r1', { type: 'text-delta', index: 0, text: 'about glaciers.' });
    await vi.waitFor(() => expect(threadText(chat)).toContain(REMOTE_REPLY));
    // As a real runner does: the chat's final state is saved into the host's store, then the run ends.
    const run = runner.runs.get('r1')!;
    await store.save(record(run.conversationId, [{ ...savedTurn('Tell me about glaciers', REMOTE_REPLY) }]));
    runner.push('r1', { type: 'run-ended', status: 'done', messages: [{ role: 'assistant', content: REMOTE_REPLY }], steps: 1 });
    await vi.waitFor(() => expect(seen).toHaveLength(3), { timeout: 5_000 });
    await settle();
    expect(details(seen)).toEqual([
      { chatId: id, running: false, text: '' },
      { chatId: id, running: true, text: '' },
      { chatId: id, running: false, text: REMOTE_REPLY },
    ]);
    expect(chat.replying).toBe(false);
    expect(seen.map((s) => s.replying)).toEqual([false, true, false]);
  }, 15_000);
});
