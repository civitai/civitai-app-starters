import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';

import type { Panel } from '../panels/panel.js';
import { defineElements } from './define.js';

beforeAll(() => defineElements());
afterEach(() => {
  document.body.replaceChildren();
  localStorage.clear();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  delete (navigator as { clipboard?: unknown }).clipboard;
});

const BASE = 'https://example.test/board';

function fakeApp() {
  return {
    getToken: async () => 'token',
    requestGrants: async () => true,
    site: { get: async () => ({ username: 'viewer' }) },
    orchestration: { queryWorkflows: async () => ({ items: [], next: '' }), submitWorkflow: vi.fn() },
  } as never;
}

const panel = {
  toSaved: () => ({ id: 'P1', versions: [{ title: 'Lo-fi beat', inputs: {} }], values: {} }),
} as unknown as Panel;

function clipboard(writeText: (text: string) => Promise<void>) {
  const fn = vi.fn(writeText);
  Object.defineProperty(navigator, 'clipboard', { value: { writeText: fn }, configurable: true });
  return fn;
}

async function startedChat() {
  vi.stubGlobal('fetch', vi.fn(async () => new Response('{}', { status: 503 })));
  vi.spyOn(console, 'warn').mockImplementation(() => undefined);
  const chat = document.createElement('civitai-chat');
  chat.app = fakeApp();
  chat.panelLinkBase = BASE;
  document.body.append(chat);
  const root = chat.shadowRoot!;
  await vi.waitFor(() => expect(root.querySelector('.cvt-composer-top')).not.toBeNull(), { timeout: 10_000 });
  return { chat, root };
}

describe('civitai-chat sharing a panel when the clipboard refuses', () => {
  it('shows the link in a field with Copy, and never calls window.prompt (a block frame has no modals)', async () => {
    const prompt = vi.spyOn(window, 'prompt').mockImplementation(() => null);
    clipboard(async () => {
      throw new DOMException('Write permission denied.', 'NotAllowedError');
    });
    const { chat, root } = await startedChat();

    expect(await chat.sharePanel(panel)).toBe(false);
    await chat.updateComplete;

    expect(prompt).not.toHaveBeenCalled();
    const field = root.querySelector<HTMLInputElement>('.cvt-share-link .cvt-share-link-field');
    expect(field).not.toBeNull();
    expect(field!.readOnly).toBe(true);
    expect(field!.value.startsWith(`${BASE}#panel=`)).toBe(true);
    // A live region, so a screen reader hears it: the Share button that was pressed does not change.
    expect(root.querySelector('.cvt-share-link')?.getAttribute('role')).toBe('status');
    expect(root.querySelector('.cvt-share-link-text')?.textContent).toBe('Copy this link to share the panel:');
    const buttons = [...root.querySelectorAll<HTMLElement>('.cvt-share-link civitai-button')].map((b) => b.textContent?.trim());
    expect(buttons).toEqual(['Copy', 'Dismiss']);
  });

  it('copies the shown link from Copy, then takes the field away', async () => {
    let refuse = true;
    const writeText = clipboard(async () => {
      if (refuse) throw new DOMException('Write permission denied.', 'NotAllowedError');
    });
    const { chat, root } = await startedChat();
    await chat.sharePanel(panel);
    await chat.updateComplete;
    const link = root.querySelector<HTMLInputElement>('.cvt-share-link-field')!.value;

    refuse = false;
    root.querySelector<HTMLElement>('.cvt-share-link civitai-button')!.click();
    await vi.waitFor(() => expect(root.querySelector('.cvt-share-link')).toBeNull());
    expect(writeText).toHaveBeenLastCalledWith(link);
  });

  it('selects the link to copy by hand when Copy is refused too', async () => {
    clipboard(async () => {
      throw new DOMException('Write permission denied.', 'NotAllowedError');
    });
    const { chat, root } = await startedChat();
    await chat.sharePanel(panel);
    await chat.updateComplete;

    root.querySelector<HTMLElement>('.cvt-share-link civitai-button')!.click();
    await vi.waitFor(() => expect(root.querySelector('.cvt-share-link-text')?.textContent).toContain('press Ctrl+C'));
    const field = root.querySelector<HTMLInputElement>('.cvt-share-link-field')!;
    expect(root.activeElement).toBe(field);
    expect([field.selectionStart, field.selectionEnd]).toEqual([0, field.value.length]);
  });

  it('goes away when a later Share reaches the clipboard', async () => {
    let refuse = true;
    clipboard(async () => {
      if (refuse) throw new DOMException('Write permission denied.', 'NotAllowedError');
    });
    const { chat, root } = await startedChat();
    await chat.sharePanel(panel);
    await chat.updateComplete;
    expect(root.querySelector('.cvt-share-link')).not.toBeNull();

    refuse = false;
    expect(await chat.sharePanel(panel)).toBe(true);
    await chat.updateComplete;
    expect(root.querySelector('.cvt-share-link')).toBeNull();
  });

  it('goes away on Dismiss', async () => {
    clipboard(async () => {
      throw new DOMException('Write permission denied.', 'NotAllowedError');
    });
    const { chat, root } = await startedChat();
    await chat.sharePanel(panel);
    await chat.updateComplete;

    [...root.querySelectorAll<HTMLElement>('.cvt-share-link civitai-button')].find((b) => b.textContent?.trim() === 'Dismiss')!.click();
    await chat.updateComplete;
    expect(root.querySelector('.cvt-share-link')).toBeNull();
  });
});
