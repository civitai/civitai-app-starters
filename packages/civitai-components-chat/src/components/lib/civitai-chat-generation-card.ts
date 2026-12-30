import { CivitaiElement, defineElement, hostBaseline } from '@civitai/components/internals';
import '@civitai/components/civitai-alert/define';
import '@civitai/components/civitai-badge/define';
import '@civitai/components/civitai-button/define';
import type { CivitaiConfirmDialog } from '@civitai/components/civitai-confirm-dialog';
import '@civitai/components/civitai-confirm-dialog/define';
import '@civitai/components/civitai-loader/define';
import '@civitai/components/civitai-menu/define';
import '@civitai/components/civitai-menu-item/define';
import '@civitai/components/civitai-progress/define';
import { css, html, nothing, type PropertyDeclarations, type PropertyValues, type TemplateResult } from 'lit';

import { DEFAULT_ACTIONS, type CardAction } from './actions.js';
import { media, mediaSizes, type MediaKind } from './media.js';
import { accountName, paidText, type Paid } from '../../ux/buzz-accounts.js';

export { DEFAULT_ACTIONS, type CardAction };

const TAG = 'civitai-chat-generation-card';

export type CardState =
  | 'pricing'
  | 'awaiting_confirmation'
  | 'submitting'
  | 'running'
  | 'succeeded'
  | 'failed'
  | 'canceled'
  | 'expired'
  | 'rejected'
  | 'declined';

export interface CardResult {
  id: string;
  kind: MediaKind;
  url?: string;
  blocked?: boolean;
  width?: number;
  height?: number;
}

/** What the card needs from a generation; it re-renders on the job's `change` events. */
export interface CardJob extends EventTarget {
  readonly label: string;
  /** What it makes, named before it starts (e.g. "Your picture"); `label` says what it is doing once it runs. */
  readonly subject?: string;
  /** What it was asked to make, shown before it runs so "Make it?" says what. */
  readonly request?: string;
  readonly state: CardState;
  readonly price: { total: number; variable: boolean } | null;
  /** What paid for it, by account, once its workflow says; shown only with `buzzAccounts` set on the card. */
  readonly paid?: Paid | null;
  readonly progress: number | null;
  readonly queued: number | null;
  readonly error?: { message: string; detail?: string };
  readonly results: CardResult[];
  readonly cancelable: boolean;
  readonly workflowId?: string;
  /** Its mature results are shown blurred until it is paid for with Buzz that covers them. */
  readonly locked?: boolean;
  readonly unlocking?: boolean;
  readonly unlockError?: { message: string };
  unlock?(): Promise<void>;
  confirm(): Promise<void>;
  decline(): void;
  cancel(): Promise<void>;
  retry(): Promise<void>;
}



/** One generation in plain words: its price, the wait, the result, and what can be done next. */
export class CivitaiChatGenerationCard extends CivitaiElement {
  static override styles = [
    hostBaseline,
    mediaSizes,
    css`
      :host {
        position: relative;
        display: block;
        max-width: 640px;
        border: 1px solid var(--civitai-color-border);
        border-radius: var(--civitai-radius, 8px);
        background: var(--civitai-color-surface);
        padding: 12px 14px;
      }
      header {
        display: flex;
        align-items: center;
        gap: 8px;
        justify-content: space-between;
      }
      h3 {
        margin: 0;
        font-size: 14px;
        font-weight: 600;
      }
      .request {
        margin: 8px 0 0;
        font-size: 14px;
        display: -webkit-box;
        -webkit-line-clamp: 3;
        -webkit-box-orient: vertical;
        overflow: hidden;
        overflow-wrap: anywhere;
      }
      .status {
        display: flex;
        align-items: center;
        gap: 8px;
        margin-top: 8px;
        font-size: 14px;
        color: var(--civitai-color-text-dimmed);
      }
      .row {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        gap: 8px;
        margin-top: 10px;
      }
      civitai-progress {
        margin-top: 10px;
      }
      .visually-hidden {
        position: absolute;
        width: 1px;
        height: 1px;
        overflow: hidden;
        clip-path: inset(50%);
        white-space: nowrap;
      }
      .gallery {
        display: grid;
        grid-template-columns: repeat(auto-fill, minmax(min(100%, 240px), 1fr));
        gap: 10px;
        margin-top: 10px;
      }
      :host([single]) .gallery {
        grid-template-columns: 1fr;
      }
      figure {
        position: relative;
        margin: 0;
        display: grid;
        gap: 6px;
      }
      .actions {
        position: absolute;
        top: 8px;
        right: 8px;
        opacity: 0;
        transition: opacity 0.15s;
      }
      figure:hover .actions,
      .actions:focus-within,
      .actions:has(civitai-menu[open]) {
        opacity: 1;
      }
      @media (hover: none) {
        .actions {
          opacity: 1;
        }
      }
      figure[data-kind='audio'] .actions {
        position: static;
        justify-self: end;
        opacity: 1;
      }
      .more {
        display: grid;
        place-items: center;
        width: 32px;
        height: 32px;
        padding: 0;
        border: none;
        border-radius: 50%;
        background: rgb(0 0 0 / 0.55);
        color: #fff;
        font-size: 18px;
        line-height: 1;
        cursor: pointer;
      }
      .more:hover {
        background: rgb(0 0 0 / 0.75);
      }
      .more:focus-visible {
        outline: 2px solid var(--civitai-color-primary);
        outline-offset: 2px;
      }
      figure[data-kind='audio'] .more {
        background: transparent;
        color: var(--civitai-color-text-dimmed);
      }
      civitai-alert {
        margin-top: 10px;
      }
      .buy {
        display: inline-block;
        padding: 6px 14px;
        border-radius: var(--civitai-radius, 8px);
        background: var(--civitai-color-primary);
        color: var(--civitai-color-primary-fg, #fff);
        font-size: 14px;
        font-weight: 600;
        text-decoration: none;
      }
      .buy:hover {
        background: var(--civitai-color-primary-hover, var(--civitai-color-primary));
      }
      details {
        margin-top: 10px;
        font-size: 12px;
        color: var(--civitai-color-text-dimmed);
      }
      summary {
        cursor: pointer;
      }
      code {
        font-family: var(--civitai-font-mono, ui-monospace, monospace);
        overflow-wrap: anywhere;
      }
    `,
  ];

  static override properties: PropertyDeclarations = {
    job: { attribute: false },
    buyBuzzUrl: { attribute: 'buy-buzz-url' },
    actions: { attribute: false },
    single: { type: Boolean, reflect: true },
    adjustable: { type: Boolean },
    raiseSteps: { attribute: false },
    buzzAccounts: { attribute: false },
  };

  declare job?: CardJob;
  declare buyBuzzUrl: string;
  /**
   * The Buzz accounts the page's runs are paid from, in the order they are drained. Set, a price
   * names them ("57 Buzz · Blue, then Green") and a finished run says which paid. Each name is its
   * own part (`buzz-account buzz-account-blue`) for the page to colour; the name carries the meaning.
   */
  declare buzzAccounts: readonly string[];
  /** Which actions each result offers; each emits `media-action` with its id. */
  declare actions: Record<MediaKind, CardAction[]>;
  declare single: boolean;
  /** Offers Adjust, which emits `job-adjust`: the page turns the request into controls to change and rerun. */
  declare adjustable: boolean;
  /**
   * Limits a confirmation may also raise the viewer's to: the smallest that covers a fixed price is offered
   * beside Go ahead, and picking it emits `job-raise-limit` with `{ limit }` before running the job.
   */
  declare raiseSteps: number[];

  #watched?: CardJob;
  #retried = new Set<string>();
  #onChange = (): void => this.requestUpdate();

  constructor() {
    super();
    this.buyBuzzUrl = 'https://civitai.com/purchase/buzz';
    this.actions = DEFAULT_ACTIONS;
    this.single = false;
    this.adjustable = false;
    this.raiseSteps = [];
    this.buzzAccounts = [];
  }

  override disconnectedCallback(): void {
    super.disconnectedCallback();
    this.#watch(undefined);
  }

  override connectedCallback(): void {
    super.connectedCallback();
    this.#watch(this.job);
  }

  protected override willUpdate(changed: PropertyValues): void {
    if (changed.has('job')) this.#watch(this.job);
    this.single = (this.job?.results.length ?? 0) <= 1;
    // A player has no width of its own, so a card of sounds takes the thread's width rather than shrinking to it.
    const results = this.job?.results ?? [];
    this.toggleAttribute('audio', results.length > 0 && results.every((result) => result.kind === 'audio'));
  }

  #watch(job: CardJob | undefined): void {
    if (this.#watched === job) return;
    this.#watched?.removeEventListener('change', this.#onChange);
    this.#watched = job;
    job?.addEventListener('change', this.#onChange);
  }

  // Signed URLs expire; the owner gets one chance per result to hand over a fresh one.
  #retry(id: string): void {
    if (this.#retried.has(id)) return;
    this.#retried.add(id);
    this.#emit('media-retry', { id });
  }

  #emit(type: string, detail: unknown): void {
    this.dispatchEvent(new CustomEvent(type, { bubbles: true, composed: true, detail }));
  }

  async #cancel(): Promise<void> {
    const dialog = this.renderRoot.querySelector<CivitaiConfirmDialog>('civitai-confirm-dialog');
    if (dialog && !(await dialog.ask())) return;
    await this.job?.cancel();
  }

  #price(): TemplateResult | typeof nothing {
    const paid = this.buzzAccounts.length > 0 ? this.job?.paid : null;
    if (paid) return html`<civitai-badge part="price paid" size="sm" variant="light">${paidText(paid)}</civitai-badge>`;
    const price = this.job?.price;
    if (!price || price.total === 0) return nothing;
    return html`<civitai-badge part="price" size="sm" variant="light">${price.variable ? 'up to ' : ''}${price.total} Buzz${this.#from(' · ')}</civitai-badge>`;
  }

  /** The accounts in order after `lead` ("Blue, then Green"), each name a part; nothing when none are set. */
  #from(lead: string): TemplateResult | typeof nothing {
    if (this.buzzAccounts.length === 0) return nothing;
    return html`${lead}${this.buzzAccounts.map(
      (account, index) => html`${index > 0 ? ', then ' : ''}<span part="buzz-account buzz-account-${account}">${accountName(account)}</span>`,
    )}`;
  }

  #body(job: CardJob): TemplateResult {
    switch (job.state) {
      case 'pricing':
        return html`<div class="status" role="status"><civitai-loader size="sm"></civitai-loader>Checking the price…</div>`;
      case 'awaiting_confirmation':
        return html`${this.#request(job)}<div class="status" role="status">
            <span>${job.price ? html`Costs about <strong>${job.price.total} Buzz</strong>${this.#from(' from ')}. Make it?` : 'Make it?'}</span>
          </div>
          <div class="row">
            <civitai-button part="confirm" size="sm" @click=${() => void job.confirm()}>Go ahead</civitai-button>
            ${this.#raise(job)}
            <civitai-button part="decline" size="sm" variant="subtle" @click=${() => job.decline()}>Not now</civitai-button>
            ${this.#adjust()} ${this.#info()}
          </div>`;
      case 'submitting':
        return html`<div class="status" role="status"><civitai-loader size="sm"></civitai-loader>Starting…</div>`;
      case 'running':
        return this.#running(job);
      case 'succeeded':
        return html`${this.#gallery(job)}${this.#unlock(job)}${this.adjustable ? html`<div class="row">${this.#adjust()}</div>` : nothing}`;
      case 'rejected':
        return html`<civitai-alert color="warning" part="error">
          You don't have enough Buzz for this${job.price ? html` (about ${job.price.total}${this.#from(' from ')})` : nothing}.
          <div class="row"><a class="buy" part="buy" href=${this.buyBuzzUrl} target="_blank" rel="noopener">Get Buzz</a>${this.#adjust()}</div>
        </civitai-alert>`;
      case 'declined':
        return html`${this.#request(job)}<div class="status">Not started.</div>
          <div class="row"><civitai-button size="sm" variant="light" @click=${() => void job.confirm()}>Run it</civitai-button></div>`;
      case 'canceled':
        return html`<div class="status">Stopped. Only work already done is billed.</div>`;
      case 'failed':
      case 'expired':
        return html`<civitai-alert color="error" part="error">
          ${job.state === 'expired' ? 'This one did not finish.' : (job.error?.message ?? 'Something went wrong.')}
          <div class="row"><civitai-button size="sm" variant="light" @click=${() => void job.retry()}>Try again</civitai-button></div>
        </civitai-alert>`;
    }
  }

  #unlock(job: CardJob): TemplateResult | typeof nothing {
    if (!job.locked || !job.unlock) return nothing;
    return html`<div class="status">Blurred: the Buzz it was paid with doesn't cover mature content.</div>
      <div class="row">
        <civitai-button part="unlock" size="sm" ?loading=${job.unlocking === true} ?disabled=${job.unlocking === true} @click=${() => void job.unlock!()}>Unlock</civitai-button>
      </div>
      ${job.unlockError
        ? html`<civitai-alert color="warning" part="unlock-error">
            ${job.unlockError.message}
            <div class="row"><a class="buy" part="buy" href=${this.buyBuzzUrl} target="_blank" rel="noopener">Get Buzz</a></div>
          </civitai-alert>`
        : nothing}`;
  }

  #request(job: CardJob): TemplateResult | typeof nothing {
    return job.request ? html`<p class="request" part="request" title=${job.request}>“${job.request}”</p>` : nothing;
  }

  #raise(job: CardJob): TemplateResult | typeof nothing {
    const price = job.price;
    const limit = price && !price.variable ? this.raiseSteps.find((step) => step >= price.total) : undefined;
    if (limit === undefined) return nothing;
    return html`<civitai-button
      part="confirm-raise"
      size="sm"
      variant="light"
      @click=${() => {
        this.#emit('job-raise-limit', { limit });
        void job.confirm();
      }}
      >Yes, don't ask up to ${limit} Buzz</civitai-button
    >`;
  }

  /** Asks the page to show what this job is making, before there is anything to open. */
  #adjust(): TemplateResult | typeof nothing {
    return this.adjustable ? html`<civitai-button part="adjust" size="sm" variant="subtle" @click=${() => this.#emit('job-adjust', {})}>Adjust</civitai-button>` : nothing;
  }

  #info(): TemplateResult {
    return html`<civitai-button part="info" size="sm" variant="subtle" @click=${() => this.#emit('job-info', {})}>Info</civitai-button>`;
  }

  #running(job: CardJob): TemplateResult {
    const text =
      job.queued !== null && job.queued > 0
        ? `Waiting in line… ${job.queued} ahead`
        : job.queued === 0
          ? 'Waiting in line… next up'
          : job.progress !== null
            ? `${job.label}… ${Math.round(job.progress * 100)}%`
            : `${job.label}…`;
    return html`<civitai-progress
        part="progress"
        size="sm"
        .label=${text}
        ?indeterminate=${job.progress === null}
        .value=${Math.round((job.progress ?? 0) * 100)}
      ></civitai-progress>
      <div class="visually-hidden" role="status">${text}</div>
      <div class="row">
        ${this.#info()}
        ${job.cancelable
          ? html`<civitai-button part="cancel" size="sm" variant="subtle" @click=${() => void this.#cancel()}>Stop</civitai-button>`
          : nothing}
      </div>`;
  }

  #gallery(job: CardJob): TemplateResult {
    if (job.results.length === 0) return html`<div class="status">Finished, but nothing came back.</div>`;
    return html`<div class="gallery" part="gallery">
      ${job.results.map(
        (result, index) => html`<figure data-kind=${result.kind}>
          ${media({
            kind: result.kind,
            mode: 'inline',
            src: result.url,
            pending: !result.url && !result.blocked,
            blocked: result.blocked === true,
            width: result.width,
            height: result.height,
            onOpen: () => this.#emit('open', { id: result.id }),
            onError: () => this.#retry(result.id),
          })}
          ${result.url && this.actions[result.kind]?.length
            ? html`<div class="actions" part="actions">
                <civitai-menu
                  placement="bottom-end"
                  label=${`Actions for ${job.results.length > 1 ? `result ${index + 1}` : 'this result'}`}
                  @select=${(e: CustomEvent<{ value: string }>) => this.#emit('media-action', { id: result.id, action: e.detail.value })}
                >
                  <button slot="trigger" type="button" class="more" aria-label=${`More for ${job.results.length > 1 ? `result ${index + 1}` : 'this result'}`}>⋯</button>
                  ${this.actions[result.kind]!.map((action) => html`<civitai-menu-item value=${action.id}>${action.label}</civitai-menu-item>`)}
                </civitai-menu>
              </div>`
            : nothing}
        </figure>`,
      )}
    </div>`;
  }

  override render(): TemplateResult {
    const job = this.job;
    if (!job) return html``;
    return html`<header>
        <h3 part="label">${job.state === 'submitting' || job.state === 'running' ? job.label : (job.subject ?? job.label)}</h3>
        ${this.#price()}
      </header>
      ${this.#body(job)}
      ${job.workflowId || job.error?.detail
        ? html`<details part="details">
            <summary>Details</summary>
            ${job.workflowId ? html`<div>Reference: <code>${job.workflowId}</code></div>` : nothing}
            ${job.error?.detail ? html`<div>Service said: ${job.error.detail}</div>` : nothing}
          </details>`
        : nothing}
      <civitai-confirm-dialog
        heading="Stop this?"
        message="Work already done may still be billed."
        confirm-label="Stop it"
        cancel-label="Keep going"
        destructive
      ></civitai-confirm-dialog>`;
  }
}

export function defineCivitaiChatGenerationCard(): void {
  defineElement(TAG, CivitaiChatGenerationCard);
}

declare global {
  interface HTMLElementTagNameMap {
    'civitai-chat-generation-card': CivitaiChatGenerationCard;
  }
}
