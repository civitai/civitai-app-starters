import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { page, userEvent } from 'vitest/browser';

import type { CivitaiChatComposer } from './civitai-chat-composer.js';
import { defineElements } from './define.js';

/**
 * The voice language, in real Chromium at a phone's width (jsdom does no layout).
 *
 * The bug: the language the microphone listens for was its own control in the message box's row (a
 * select, shown as "EN", between the hint and the microphone). On a phone it took room the row's
 * other controls needed and squeezed the model picker beside it. Now it lives in the microphone's
 * own menu: a slim chevron joined to the microphone (or a long press on it) opens it.
 */

beforeAll(() => defineElements());
afterEach(() => {
  document.body.replaceChildren();
  localStorage.clear();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

const VIEWPORT = { width: 375, height: 700 };

async function mountSignedIn(): Promise<{ chat: HTMLElement; root: ShadowRoot }> {
  // The picker shows only with premium models on; whatever else is kept (a language chosen before) stays.
  localStorage.setItem('cvt:settings', JSON.stringify({ ...JSON.parse(localStorage.getItem('cvt:settings') ?? '{}'), premiumModels: true }));
  vi.stubGlobal('fetch', vi.fn(async () => new Response('{}', { status: 503 })));
  vi.spyOn(console, 'warn').mockImplementation(() => undefined);
  const app = {
    getToken: async () => 'token',
    requestGrants: async () => true,
    site: { get: async () => ({ username: 'viewer' }) },
    orchestration: { queryWorkflows: async () => ({ items: [], next: '' }), submitWorkflow: vi.fn() },
  };
  const frame = document.createElement('div');
  frame.style.cssText = `width:${VIEWPORT.width}px;height:600px;`;
  const chat = document.createElement('civitai-chat');
  chat.app = app as never;
  frame.append(chat);
  document.body.append(frame);
  const root = chat.shadowRoot!;
  // Signed in, the row carries the model picker, the microphone and Send.
  await vi.waitFor(() => {
    expect(root.querySelector('civitai-chat-composer .cvt-model-chip')).not.toBeNull();
    expect(root.querySelector('civitai-chat-composer [aria-label="Talk instead of typing"]')).not.toBeNull();
  }, { timeout: 15_000 });
  return { chat, root };
}

const rect = (element: Element) => element.getBoundingClientRect();
const toggleOf = (root: ShadowRoot) => root.querySelector<HTMLButtonElement>('civitai-chat-composer button[aria-haspopup="menu"]')!;
const menuOf = (root: ShadowRoot) => root.querySelector<HTMLElement>('civitai-chat-composer [role="menu"]');
const stored = () => (JSON.parse(localStorage.getItem('cvt:settings') ?? '{}') as { voiceLanguage?: string }).voiceLanguage;

describe('the voice language at a 375px phone viewport', () => {
  it('is no control of its own in the message box row: the microphone carries it', async () => {
    await page.viewport(VIEWPORT.width, VIEWPORT.height);
    const { root } = await mountSignedIn();
    const composer = root.querySelector('civitai-chat-composer')!;
    const actions = composer.querySelector<HTMLElement>('.cvt-composer-actions')!;
    const mic = composer.querySelector<HTMLElement>('[aria-label="Talk instead of typing"]')!;
    const toggle = toggleOf(root);
    const report = JSON.stringify({
      row: [...actions.children].map((el) => [el.tagName.toLowerCase(), el.className, Math.round(rect(el).width)]),
    });

    expect(actions.querySelector('select'), `a language select is in the row: ${report}`).toBeNull();
    expect(actions.querySelector('.cvt-voice-language'), `the language chip is in the row: ${report}`).toBeNull();
    // The language is named on the microphone's chevron, joined to it: one group in the row.
    expect(toggle.getAttribute('aria-label')).toMatch(/^Voice language: /);
    expect(toggle.closest('.cvt-mic')).toBe(mic.closest('.cvt-mic'));
    expect(mic.closest('.cvt-mic')!.parentElement).toBe(actions);
    // Slimmer than the chip and microphone were (32 + 8 gap + 32 = 72), and the chevron is still a
    // 24px target (WCAG 2.2, 2.5.8) beside the microphone, not laid over it.
    expect(rect(mic.closest('.cvt-mic')!).width, report).toBeLessThanOrEqual(56);
    expect(rect(toggle).width, report).toBeGreaterThanOrEqual(24);
    expect(rect(toggle).height, report).toBeGreaterThanOrEqual(24);
    expect(rect(toggle).left, report).toBeGreaterThanOrEqual(rect(mic).right - 0.5);
    // Still one line, nothing past the right edge.
    expect(actions.scrollWidth, report).toBeLessThanOrEqual(actions.clientWidth);
    expect(actions.clientHeight, report).toBeLessThanOrEqual(34);
  });

  it('opens from the chevron, changes the language, keeps it, and closes on Escape', async () => {
    await page.viewport(VIEWPORT.width, VIEWPORT.height);
    const first = await mountSignedIn();
    expect(menuOf(first.root)).toBeNull();

    await userEvent.click(toggleOf(first.root));
    const menu = await vi.waitFor(() => {
      const el = menuOf(first.root);
      expect(el).not.toBeNull();
      return el!;
    });
    expect(toggleOf(first.root).getAttribute('aria-expanded')).toBe('true');
    // On screen, above the message box: not cut off at the phone's edges.
    const box = rect(menu);
    expect(box.left).toBeGreaterThanOrEqual(0);
    expect(box.right).toBeLessThanOrEqual(VIEWPORT.width);
    expect(box.top).toBeGreaterThanOrEqual(0);
    expect(box.bottom).toBeLessThanOrEqual(rect(first.root.querySelector('civitai-chat-composer .cvt-composer-box')!).top);

    const deutsch = [...menu.querySelectorAll<HTMLElement>('[role="menuitemradio"]')].find((item) => item.textContent === 'Deutsch')!;
    await userEvent.click(deutsch);
    await vi.waitFor(() => expect(menuOf(first.root)).toBeNull());
    await vi.waitFor(() => expect(toggleOf(first.root).getAttribute('aria-label')).toBe('Voice language: Deutsch'));
    expect(stored()).toBe('de');

    // Kept: a chat made again on the page listens for German.
    document.body.replaceChildren();
    const again = await mountSignedIn();
    expect(toggleOf(again.root).getAttribute('aria-label')).toBe('Voice language: Deutsch');

    await userEvent.click(toggleOf(again.root));
    const reopened = await vi.waitFor(() => {
      const el = menuOf(again.root);
      expect(el).not.toBeNull();
      return el!;
    });
    expect([...reopened.querySelectorAll('[aria-checked="true"]')].map((item) => item.textContent)).toEqual(['Deutsch']);
    await userEvent.keyboard('{Escape}');
    await vi.waitFor(() => expect(menuOf(again.root)).toBeNull());
    expect(stored()).toBe('de');
  });

  it('opens on a long press of the microphone, and that press records nothing', async () => {
    await page.viewport(VIEWPORT.width, VIEWPORT.height);
    const { root } = await mountSignedIn();
    const mic = root.querySelector<HTMLButtonElement>('civitai-chat-composer [aria-label="Talk instead of typing"]')!;
    const getUserMedia = vi.spyOn(navigator.mediaDevices, 'getUserMedia').mockImplementation(() => new Promise<MediaStream>(() => undefined));

    mic.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, composed: true, pointerType: 'touch', isPrimary: true }));
    await new Promise((resolve) => setTimeout(resolve, 650));
    mic.dispatchEvent(new PointerEvent('pointerup', { bubbles: true, composed: true, pointerType: 'touch', isPrimary: true }));
    mic.click();

    await vi.waitFor(() => expect(menuOf(root)).not.toBeNull());
    expect(getUserMedia).not.toHaveBeenCalled();
    expect(root.querySelector('[aria-label="Recording your voice"]')).toBeNull();

    // The control: a plain tap still records.
    await userEvent.keyboard('{Escape}');
    await vi.waitFor(() => expect(menuOf(root)).toBeNull());
    mic.click();
    await vi.waitFor(() => expect(getUserMedia).toHaveBeenCalled());
  });
});

// ── the composer on its own: the menu's keys, its closing, and the long press left behind ──

async function mountComposer(language = 'en'): Promise<CivitaiChatComposer> {
  const composer = document.createElement('civitai-chat-composer') as CivitaiChatComposer;
  Object.assign(composer, { voice: true, hostVoice: true, voiceLanguage: language });
  const frame = document.createElement('div');
  frame.style.cssText = `width:${VIEWPORT.width}px;position:relative;margin-top:400px;`;
  frame.append(composer);
  document.body.append(frame);
  await composer.updateComplete;
  return composer;
}

const focusedText = () => (document.activeElement as HTMLElement | null)?.textContent;

describe('the microphone language menu on its own', () => {
  it('moves with the arrow keys, Home and End, and wraps', async () => {
    await page.viewport(VIEWPORT.width, VIEWPORT.height);
    const composer = await mountComposer('en');
    await userEvent.click(composer.querySelector<HTMLElement>('.cvt-mic-language')!);
    await vi.waitFor(() => expect(focusedText()).toBe('English'));
    await userEvent.keyboard('{ArrowDown}');
    expect(focusedText()).toBe('Nederlands');
    await userEvent.keyboard('{ArrowUp}{ArrowUp}');
    expect(focusedText()).toBe('Tiếng Việt');
    await userEvent.keyboard('{Home}');
    expect(focusedText()).toBe('English');
    await userEvent.keyboard('{End}');
    expect(focusedText()).toBe('Tiếng Việt');
    await userEvent.keyboard('{Escape}');
    await vi.waitFor(() => expect(composer.querySelector('[role="menu"]')).toBeNull());
    expect(document.activeElement).toBe(composer.querySelector('.cvt-mic-language'));
  });

  it('closes on a press outside it, and stays open for one on its own microphone group', async () => {
    await page.viewport(VIEWPORT.width, VIEWPORT.height);
    const outside = document.createElement('button');
    outside.textContent = 'elsewhere';
    document.body.append(outside);
    const composer = await mountComposer();
    const other = await mountComposer();
    await userEvent.click(composer.querySelector<HTMLElement>('.cvt-mic-language')!);
    await vi.waitFor(() => expect(composer.querySelector('[role="menu"]')).not.toBeNull());
    // Another composer's microphone is outside this one.
    other.querySelector('.cvt-mic')!.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, composed: true }));
    await vi.waitFor(() => expect(composer.querySelector('[role="menu"]')).toBeNull());

    await userEvent.click(composer.querySelector<HTMLElement>('.cvt-mic-language')!);
    await vi.waitFor(() => expect(composer.querySelector('[role="menu"]')).not.toBeNull());
    composer.querySelector('.cvt-voice-menu')!.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, composed: true }));
    await composer.updateComplete;
    expect(composer.querySelector('[role="menu"]')).not.toBeNull();
    await userEvent.click(outside);
    await vi.waitFor(() => expect(composer.querySelector('[role="menu"]')).toBeNull());
  });

  it('closes when a reply starts, and comes back closed after leaving the page', async () => {
    await page.viewport(VIEWPORT.width, VIEWPORT.height);
    const composer = await mountComposer();
    await userEvent.click(composer.querySelector<HTMLElement>('.cvt-mic-language')!);
    await vi.waitFor(() => expect(composer.querySelector('[role="menu"]')).not.toBeNull());
    composer.running = true;
    await composer.updateComplete;
    expect(composer.querySelector('[role="menu"]')).toBeNull();
    composer.running = false;
    await composer.updateComplete;
    expect(composer.querySelector('[role="menu"]')).toBeNull();

    await userEvent.click(composer.querySelector<HTMLElement>('.cvt-mic-language')!);
    await vi.waitFor(() => expect(composer.querySelector('[role="menu"]')).not.toBeNull());
    const parent = composer.parentElement!;
    composer.remove();
    parent.append(composer);
    await composer.updateComplete;
    expect(composer.querySelector('[role="menu"]')).toBeNull();
  });

  it('opens on a right click, and a code it does not list still puts focus in the menu', async () => {
    await page.viewport(VIEWPORT.width, VIEWPORT.height);
    const composer = await mountComposer('xx');
    const mic = composer.querySelector<HTMLElement>('[aria-label="Talk instead of typing"]')!;
    await userEvent.click(mic, { button: 'right' });
    await vi.waitFor(() => expect(composer.querySelector('[role="menu"]')).not.toBeNull());
    await vi.waitFor(() => expect(focusedText()).toBe('English'));
    await userEvent.keyboard('{Escape}');
    await vi.waitFor(() => expect(composer.querySelector('[role="menu"]')).toBeNull());
  });

  it('a long press that no click followed does not swallow the next press of the microphone', async () => {
    await page.viewport(VIEWPORT.width, VIEWPORT.height);
    const composer = await mountComposer();
    const mic = composer.querySelector<HTMLButtonElement>('[aria-label="Talk instead of typing"]')!;
    const getUserMedia = vi.spyOn(navigator.mediaDevices, 'getUserMedia').mockImplementation(() => new Promise<MediaStream>(() => undefined));
    mic.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, composed: true, pointerType: 'touch', isPrimary: true }));
    await new Promise((resolve) => setTimeout(resolve, 650));
    mic.dispatchEvent(new PointerEvent('pointercancel', { bubbles: true, composed: true, pointerType: 'touch', isPrimary: true }));
    await vi.waitFor(() => expect(composer.querySelector('[role="menu"]')).not.toBeNull());
    await userEvent.keyboard('{Escape}');
    await vi.waitFor(() => expect(composer.querySelector('[role="menu"]')).toBeNull());
    // Then the mouse: it records.
    await userEvent.click(mic);
    await vi.waitFor(() => expect(getUserMedia).toHaveBeenCalledTimes(1));
  });
});
