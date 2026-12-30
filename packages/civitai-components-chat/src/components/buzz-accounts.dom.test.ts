import { html, render } from 'lit';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';

import { configureChat } from '../config.js';
import type { Panel } from '../panels/panel.js';
import type { Paid } from '../ux/buzz-accounts.js';
import { defineElements } from './define.js';
import type { CardJob, CardState } from './lib/civitai-chat-generation-card.js';
import { runButton } from './panel-fields.js';

beforeAll(() => defineElements());
afterEach(() => {
  document.body.replaceChildren();
  configureChat({ buzzAccounts: [] });
});

const CIVITAI_COM = ['blue', 'green'] as const;

class FakeJob extends EventTarget implements CardJob {
  label = 'Making your picture';
  subject = 'Your picture';
  price: { total: number; variable: boolean } | null = { total: 57, variable: false };
  paid: Paid | null = null;
  progress: number | null = null;
  queued: number | null = null;
  results: CardJob['results'] = [];
  cancelable = false;
  confirm = vi.fn(async () => undefined);
  decline = vi.fn();
  cancel = vi.fn(async () => undefined);
  retry = vi.fn(async () => undefined);
  constructor(
    public state: CardState,
    extra: Partial<FakeJob> = {},
  ) {
    super();
    Object.assign(this, extra);
  }
}

async function card(job: FakeJob, buzzAccounts: readonly string[] = []) {
  const el = document.createElement('civitai-chat-generation-card');
  Object.assign(el, { job, buzzAccounts });
  document.body.append(el);
  await el.updateComplete;
  return el;
}

const text = (el: Element | null | undefined) => (el?.shadowRoot?.textContent ?? el?.textContent ?? '').replace(/\s+/g, ' ').trim();
const badge = (el: Element) => (el.shadowRoot!.querySelector('[part~=price]')?.textContent ?? '').replace(/\s+/g, ' ').trim();

describe('the Buzz accounts a price is paid from', () => {
  it('shows prices as before when the page names no accounts', async () => {
    const el = await card(new FakeJob('awaiting_confirmation', { paid: { total: 57, parts: [{ account: 'blue', amount: 57 }] } }));
    expect(text(el)).toContain('Costs about 57 Buzz. Make it?');
    expect(badge(el)).toBe('57 Buzz');
    expect(el.shadowRoot!.querySelector('[part~=buzz-account]')).toBeNull();
  });

  it('names the accounts in order on the price and the confirmation, each name a part of its own', async () => {
    const el = await card(new FakeJob('awaiting_confirmation'), CIVITAI_COM);
    expect(text(el)).toContain('Costs about 57 Buzz from Blue, then Green. Make it?');
    expect(badge(el)).toBe('57 Buzz · Blue, then Green');
    expect([...el.shadowRoot!.querySelectorAll('[part~=buzz-account]')].map((part) => part.getAttribute('part'))).toContain('buzz-account buzz-account-green');
  });

  it('names them when there is not enough Buzz', async () => {
    const el = await card(new FakeJob('rejected'), ['blue', 'yellow']);
    expect(text(el)).toContain("You don't have enough Buzz for this (about 57 from Blue, then Yellow).");
  });

  it('says what paid for a finished run, split by account', async () => {
    const one = await card(new FakeJob('succeeded', { paid: { total: 150, parts: [{ account: 'blue', amount: 150 }] } }), CIVITAI_COM);
    expect(badge(one)).toBe('Paid 150 · Blue');
    const split = await card(new FakeJob('succeeded', { paid: { total: 150, parts: [{ account: 'blue', amount: 100 }, { account: 'green', amount: 50 }] } }), CIVITAI_COM);
    expect(badge(split)).toBe('Paid 150 · 100 Blue + 50 Green');
  });

  it('keeps the price on a finished run whose workflow records no transactions', async () => {
    const el = await card(new FakeJob('succeeded', { price: { total: 150, variable: false } }), CIVITAI_COM);
    expect(badge(el)).toBe('150 Buzz · Blue, then Green');
  });

  it("names them on a panel's Run button", () => {
    const panel = { asks: false, quoting: false, ready: true, price: { total: 57, variable: false }, spec: { button: 'Make it' }, run: vi.fn() } as unknown as Panel;
    const host = document.createElement('div');
    render(html`${runButton(panel)}`, host);
    expect(text(host.querySelector('civitai-button'))).toBe('Make it · ≈ 57 Buzz');
    configureChat({ buzzAccounts: [...CIVITAI_COM] });
    render(html`${runButton(panel)}`, host);
    expect(text(host.querySelector('civitai-button'))).toBe('Make it · ≈ 57 Buzz · Blue, then Green');
  });
});
