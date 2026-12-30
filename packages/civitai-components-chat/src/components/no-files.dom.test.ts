import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';

import { flush } from '../test-support/fakes.js';
import type { CivitaiChat } from './civitai-chat.js';
import { defineElements } from './define.js';

beforeAll(() => defineElements());
afterEach(() => {
  document.body.replaceChildren();
  localStorage.clear();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

function fakeApp() {
  return {
    getToken: async () => 'token',
    requestGrants: async () => true,
    site: { get: async () => ({ username: 'viewer' }) },
    orchestration: { queryWorkflows: async () => ({ items: [], next: '' }), submitWorkflow: vi.fn() },
  } as never;
}

async function mount(noFiles: boolean, signedIn = true): Promise<{ chat: CivitaiChat; fetch: ReturnType<typeof vi.fn> }> {
  const fetch = vi.fn(async () => new Response('{}', { status: 503 }));
  vi.stubGlobal('fetch', fetch);
  vi.spyOn(console, 'warn').mockImplementation(() => undefined);
  const chat = document.createElement('civitai-chat');
  if (noFiles) chat.setAttribute('no-files', '');
  if (signedIn) chat.app = fakeApp();
  else chat.signIn = () => new Promise<never>(() => undefined);
  document.body.append(chat);
  await vi.waitFor(() => expect(chat.shadowRoot?.querySelector('civitai-chat-composer')).not.toBeNull(), { timeout: 10_000 });
  for (let i = 0; i < 3; i++) await flush();
  return { chat, fetch };
}

const root = (chat: CivitaiChat) => chat.shadowRoot!;
const attachButton = (chat: CivitaiChat) => root(chat).querySelector('civitai-chat-composer button[aria-label="Add a photo, video or audio file"]');
const dropzones = (chat: CivitaiChat) => [...root(chat).querySelectorAll<HTMLElement & { disabled: boolean }>('civitai-chat-dropzone')];
const picture = () => new File([new Uint8Array([137, 80, 78, 71])], 'cat.png', { type: 'image/png' });
const exampleTitles = (chat: CivitaiChat) => [...root(chat).querySelectorAll('civitai-chat-welcome .cvt-example strong')].map((el) => el.textContent);

function paste(chat: CivitaiChat, file: File): void {
  const target = root(chat).querySelector('civitai-chat-composer textarea')!;
  const event = new Event('paste', { bubbles: true, composed: true, cancelable: true });
  Object.defineProperty(event, 'clipboardData', { value: { files: [file] } });
  target.dispatchEvent(event);
}

// The first mount pays the cold import of the runtime.
describe('<civitai-chat no-files>', { timeout: 15_000 }, () => {
  it('offers files by default: the add-file button, both drop zones and paste', async () => {
    const { chat } = await mount(false);
    expect(attachButton(chat)).not.toBeNull();
    expect(dropzones(chat).length).toBe(2);
    expect(dropzones(chat).every((zone) => !zone.disabled)).toBe(true);
    paste(chat, picture());
    await chat.updateComplete;
    expect(chat.uploads.length).toBeGreaterThan(0);
  });

  it('hides the add-file button, turns off both drop zones and paste, and ignores addFiles()', async () => {
    const { chat, fetch } = await mount(true);
    expect(chat.noFiles).toBe(true);
    expect(attachButton(chat)).toBeNull();
    expect(dropzones(chat).length).toBe(2);
    expect(dropzones(chat).every((zone) => zone.disabled)).toBe(true);

    paste(chat, picture());
    chat.addFiles([picture()]);
    await chat.updateComplete;
    await flush();
    expect(chat.uploads).toEqual([]);
    expect(fetch.mock.calls.map(([url]) => String(url)).filter((url) => url.includes('/blobs'))).toEqual([]);
  });

  it('leaves out the examples that open the file picker', async () => {
    const { chat } = await mount(true);
    expect(exampleTitles(chat)).not.toContain('Change my photo');
    expect(exampleTitles(chat)).toContain('Make a picture');

    chat.examples = [
      { title: 'Restyle', prompt: 'Restyle my photo', wantsFile: true },
      { title: 'Logo', prompt: 'Make a logo' },
    ];
    await chat.updateComplete;
    await vi.waitFor(() => expect(exampleTitles(chat)).toEqual(['Logo']));
  });

  it('takes no files while signed out either', async () => {
    const { chat } = await mount(true, false);
    expect(attachButton(chat)).toBeNull();
    expect(dropzones(chat).every((zone) => zone.disabled)).toBe(true);
  });

  it('can be switched on after the chat has started', async () => {
    const { chat } = await mount(false);
    chat.noFiles = true;
    await chat.updateComplete;
    await flush();
    expect(attachButton(chat)).toBeNull();
    chat.addFiles([picture()]);
    expect(chat.uploads).toEqual([]);
  });
});
