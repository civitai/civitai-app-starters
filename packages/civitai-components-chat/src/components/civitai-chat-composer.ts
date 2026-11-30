import { html, nothing, type PropertyDeclarations, type TemplateResult } from 'lit';

import type { PendingUpload } from '../session.js';
import type { Attachment } from '../types.js';
import { ACCEPT_ATTRIBUTE, MAX_UPLOAD_BYTES } from '../uploads/upload.js';
import { suggestCommands, type ChatCommands } from '../ux/commands.js';
import type { ConversationView } from '../voice/conversation/index.js';
import { VOICE_LANGUAGES } from '../voice/languages.js';
import { canStreamPcm, PcmRecorder } from '../voice/pcm-recorder.js';
import { canRecord, VoiceRecorder } from '../voice/recorder.js';
import type { CivitaiChatDropzone } from './lib/civitai-chat-dropzone.js';
import type { StripItem } from './lib/civitai-chat-attachment-strip.js';
import { LightElement, emit } from './light.js';

const LEVEL_BARS = 48;
/** How long a press on the microphone is held to open its language menu instead of recording. */
const LONG_PRESS_MS = 500;

const CONVERSATION_LABELS = {
  starting: 'Connecting…',
  listening: 'Listening',
  thinking: 'Thinking…',
  speaking: 'Speaking…',
} as const;

/** The message box's hint when the page sets none. */
export const DEFAULT_PLACEHOLDER = 'Ask for a picture, a video, a song… or anything about Civitai';

export class CivitaiChatComposer extends LightElement {
  static override properties: PropertyDeclarations = {
    running: { type: Boolean },
    disabled: { type: Boolean },
    holdReason: { attribute: false },
    uploads: { attribute: false },
    refs: { attribute: false },
    placeholder: {},
    commands: { attribute: false },
    voice: { type: Boolean },
    hostVoice: { type: Boolean, attribute: 'host-voice' },
    noFiles: { type: Boolean, attribute: 'no-files' },
    transcribing: { type: Boolean },
    heard: {},
    voiceLanguage: { attribute: 'voice-language' },
    talk: { type: Boolean },
    conversation: { attribute: false },
    modelPicker: { attribute: false },
    text: { state: true },
    recording: { state: true },
    levels: { state: true },
    languagesOpen: { state: true },
  };

  declare running: boolean;
  declare disabled: boolean;
  /** While set, Send is off and this shows above the box; typing, files and Stop still work. */
  declare holdReason?: string;
  declare uploads: PendingUpload[];
  declare refs: Attachment[];
  declare placeholder: string;
  /** The slash commands on offer, by name. */
  declare commands: ChatCommands;
  /** Offers the microphone; the chat transcribes each `cvt-voice-phrase` and shows the text in `heard`. */
  declare voice: boolean;
  /**
   * The host transcribes `voice`: the recording is always cut into phrases (`cvt-voice-phrase`), never
   * streamed live, and no Buzz price is shown.
   */
  declare hostVoice: boolean;
  /** Takes no files: no add-file button, and nothing can be dropped or pasted in. */
  declare noFiles: boolean;
  declare transcribing: boolean;
  declare heard: string;
  declare voiceLanguage: string;
  /** Offers a spoken conversation: the chat starts it on `cvt-conversation-start`. */
  declare talk: boolean;
  /** The conversation under way, shown in place of the message box. */
  declare conversation?: ConversationView;
  /** Shown beside the add-file button, e.g. the chat's model picker; nothing while signed out. */
  declare modelPicker: unknown;
  declare text: string;
  declare recording: boolean;
  declare levels: number[];
  /** The microphone's language menu is open. */
  declare languagesOpen: boolean;

  #recorder?: VoiceRecorder | PcmRecorder;
  #barAt = 0;

  constructor() {
    super();
    this.running = false;
    this.disabled = false;
    this.uploads = [];
    this.refs = [];
    this.commands = {};
    this.placeholder = DEFAULT_PLACEHOLDER;
    this.text = '';
    this.voice = false;
    this.hostVoice = false;
    this.noFiles = false;
    this.transcribing = false;
    this.heard = '';
    this.voiceLanguage = 'en';
    this.talk = false;
    this.recording = false;
    this.levels = [];
    this.languagesOpen = false;
  }

  override disconnectedCallback(): void {
    super.disconnectedCallback();
    this.#recorder?.cancel();
    clearTimeout(this.#pressTimer);
    this.#longPressed = false;
    // Put back on the page later, it comes back closed rather than open with no outside press to close it.
    this.languagesOpen = false;
    document.removeEventListener('pointerdown', this.#onOutsideLanguages, true);
  }

  protected override updated(changed: Map<PropertyKey, unknown>): void {
    if (!changed.has('languagesOpen')) return;
    if (this.languagesOpen) document.addEventListener('pointerdown', this.#onOutsideLanguages, true);
    else document.removeEventListener('pointerdown', this.#onOutsideLanguages, true);
  }

  get draft(): string {
    return this.text;
  }

  set draft(value: string) {
    this.text = value;
    void this.updateComplete.then(() => this.#autosize());
  }

  override focus(): void {
    this.querySelector('textarea')?.focus();
  }

  browse(): void {
    this.querySelector<CivitaiChatDropzone>('civitai-chat-dropzone')?.browse();
  }

  get #uploading(): boolean {
    return this.uploads.some((upload) => !upload.attachment && !upload.error);
  }

  /** Whether the microphone can be offered: `voice`, and a browser that can record the way it is transcribed. */
  get #canDictate(): boolean {
    if (!this.voice) return false;
    return this.hostVoice ? canRecord() : canStreamPcm() || canRecord();
  }

  get #canSend(): boolean {
    const hasContent = this.text.trim() !== '' || this.uploads.some((u) => u.attachment) || this.refs.length > 0;
    return hasContent && !this.running && !this.disabled && !this.holdReason && !this.#uploading && !this.transcribing;
  }

  override willUpdate(changed: Map<PropertyKey, unknown>): void {
    const level = this.conversation?.level;
    if (changed.has('conversation') && level !== undefined) this.#pushLevel(level);
    // The menu goes with the microphone: not left open behind a recording, a reply or a held box.
    if (this.languagesOpen && (this.running || this.disabled || this.recording || this.transcribing || this.conversation)) this.languagesOpen = false;
  }

  // A bar about every 70 ms keeps the meter moving at reading speed.
  #pushLevel(level: number): void {
    const now = performance.now();
    if (now - this.#barAt < 70) return;
    this.#barAt = now;
    this.levels = [...this.levels.slice(-(LEVEL_BARS - 1)), level];
  }

  async #record(): Promise<void> {
    if (this.recording) return;
    this.levels = [];
    const onLevel = (level: number) => this.#pushLevel(level);
    const onLimit = () => void this.#finish(false);
    try {
      let live = false;
      // Live streaming goes to Civitai's transcription; a host's takes recorded phrases only.
      if (!this.hostVoice && canStreamPcm()) {
        try {
          this.#recorder = await PcmRecorder.start({ onLevel, onAudio: (pcm) => emit(this, 'cvt-voice-audio', { pcm }), onLimit });
          live = true;
        } catch (error) {
          // A refused microphone is the viewer's answer; anything else (no worklet allowed) falls back to phrases.
          if ((error as { name?: unknown } | null)?.name === 'NotAllowedError') throw error;
        }
      }
      this.#recorder ??= await VoiceRecorder.start({ onLevel, onPhrase: (recording) => emit(this, 'cvt-voice-phrase', { recording }), onLimit });
      emit(this, 'cvt-voice-start', { live });
      this.recording = true;
    } catch (error) {
      emit(this, 'cvt-voice-error', { error });
    }
  }

  /** Ends a recording the chat can no longer use, e.g. when transcription stopped listening; its text goes in the box. */
  stopListening(): void {
    void this.#finish(false);
  }

  async #finish(send: boolean): Promise<void> {
    const recorder = this.#recorder;
    if (!recorder) return;
    this.#recorder = undefined;
    this.recording = false;
    await recorder.stop();
    emit(this, 'cvt-voice-done', { send });
  }

  #cancelRecording(): void {
    this.#recorder?.cancel();
    this.#recorder = undefined;
    this.recording = false;
    emit(this, 'cvt-voice-cancel');
  }

  #send(): void {
    if (!this.#canSend) return;
    emit(this, 'cvt-send', { text: this.text.trim() });
    this.text = '';
    void this.updateComplete.then(() => this.#autosize());
  }

  #complete(name: string): void {
    this.text = `/${name} `;
    void this.updateComplete.then(() => {
      const area = this.querySelector('textarea');
      area?.focus();
      area?.setSelectionRange(this.text.length, this.text.length);
    });
  }

  #onKeyDown = (event: KeyboardEvent): void => {
    const suggestions = suggestCommands(this.text, this.commands);
    if (event.key === 'Tab' && suggestions.length === 1) {
      event.preventDefault();
      this.#complete(suggestions[0]!.name);
      return;
    }
    if (event.key === 'Escape' && this.recording) {
      event.preventDefault();
      this.#cancelRecording();
      return;
    }
    if (event.key === 'Escape' && this.running) {
      event.preventDefault();
      emit(this, 'cvt-stop');
      return;
    }
    if (event.key !== 'Enter' || event.shiftKey || event.isComposing) return;
    event.preventDefault();
    this.#send();
  };

  #onInput = (event: Event): void => {
    this.text = (event.target as HTMLTextAreaElement).value;
    this.#autosize();
  };

  // Browsers without `field-sizing: content` still grow the box as the message does.
  #autosize(): void {
    const area = this.querySelector('textarea');
    if (!area || (typeof CSS !== 'undefined' && CSS.supports?.('field-sizing', 'content'))) return;
    area.style.height = 'auto';
    area.style.height = `${Math.min(area.scrollHeight, 240)}px`;
  }

  #items(): StripItem[] {
    return [
      ...this.uploads.map((upload) => ({
        key: upload.key,
        kind: upload.attachment?.kind ?? (upload.file.type.split('/')[0] as StripItem['kind']),
        src: upload.attachment?.url,
        label: upload.file.name,
        progress: upload.attachment || upload.error ? undefined : upload.progress,
        error: upload.error,
      })),
      ...this.refs.map((ref) => ({ key: ref.id, kind: ref.kind, src: ref.url, label: 'Earlier result' })),
    ];
  }

  #onRemove = (event: CustomEvent<{ key: string }>): void => {
    event.stopPropagation();
    emit(this, 'cvt-remove-file', { key: event.detail.key });
  };

  #suggestions(): TemplateResult | typeof nothing {
    const suggestions = suggestCommands(this.text, this.commands);
    if (suggestions.length === 0) return nothing;
    return html`<ul class="cvt-commands" aria-label="Commands">
      ${suggestions.map(
        ({ name, command }) => html`<li>
          <button type="button" @click=${() => this.#complete(name)}><code>${command.usage}</code><span>${command.help}</span></button>
        </li>`,
      )}
    </ul>`;
  }

  #levelBars(): TemplateResult {
    const bars = [...Array.from({ length: LEVEL_BARS - this.levels.length }, () => 0), ...this.levels];
    return html`<div class="cvt-levels" aria-hidden="true">${bars.map((level) => html`<span style="height:${Math.max(2, Math.round(level * 24))}px"></span>`)}</div>`;
  }

  #conversationBar(conversation: ConversationView): TemplateResult {
    const busy = conversation.state === 'starting' || conversation.state === 'thinking';
    return html`${conversation.heard ? html`<p class="cvt-heard" aria-live="polite">${conversation.heard}</p>` : nothing}
      <div class="cvt-recording" role="group" aria-label="Talking with the assistant">
        <span class=${busy ? 'cvt-transcribing-label' : 'cvt-conversation-state'} role="status">${CONVERSATION_LABELS[conversation.state]}</span>
        ${this.#levelBars()}
        <button class="cvt-send" type="button" aria-label="End the conversation" @click=${() => emit(this, 'cvt-conversation-end')}>
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18" /></svg>
        </button>
      </div>`;
  }

  #recordingBar(): TemplateResult {
    return html`${this.#heard()}<div class="cvt-recording" role="group" aria-label="Recording your voice" @keydown=${this.#onKeyDown}>
      <button class="cvt-icon-button" type="button" aria-label="Cancel recording" @click=${() => this.#cancelRecording()}>
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18" /></svg>
      </button>
      ${this.#levelBars()}
      <button class="cvt-icon-button" type="button" aria-label="Stop and edit the text" @click=${() => void this.#finish(false)}>
        <svg viewBox="0 0 24 24" aria-hidden="true"><rect x="7" y="7" width="10" height="10" rx="2" /></svg>
      </button>
      <button class="cvt-send" type="button" aria-label="Send what you said" ?disabled=${this.running || this.disabled} @click=${() => void this.#finish(true)}>
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 19V5m0 0-6 6m6-6 6 6" /></svg>
      </button>
    </div>`;
  }

  #heard(): TemplateResult | typeof nothing {
    return this.heard ? html`<p class="cvt-heard" aria-live="polite">${this.heard}</p>` : nothing;
  }

  #transcribingBar(): TemplateResult {
    return html`${this.#heard()}<div class="cvt-transcribing" role="status">
      <span class="cvt-spinner" aria-hidden="true"></span>
      <span class="cvt-transcribing-label">${this.heard ? 'Catching your last words…' : 'Turning what you said into text…'}</span>
      <button class="cvt-icon-button" type="button" aria-label="Stop transcribing" @click=${() => emit(this, 'cvt-voice-cancel')}>
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18" /></svg>
      </button>
    </div>`;
  }

  #languageName(): string {
    return VOICE_LANGUAGES.find((language) => language.code === this.voiceLanguage)?.name ?? this.voiceLanguage.toUpperCase();
  }

  #openLanguages(): void {
    this.languagesOpen = true;
    // The chosen language, else the first (a code the list does not have checks none).
    void this.updateComplete.then(() => (this.querySelector<HTMLElement>('.cvt-voice-menu [aria-checked="true"]') ?? this.querySelector<HTMLElement>('.cvt-voice-menu [role="menuitemradio"]'))?.focus());
  }

  #closeLanguages(focusToggle = true): void {
    this.languagesOpen = false;
    if (focusToggle) void this.updateComplete.then(() => this.querySelector<HTMLElement>('.cvt-mic-language')?.focus());
  }

  #pickLanguage(code: string): void {
    this.#closeLanguages();
    if (code !== this.voiceLanguage) emit(this, 'cvt-voice-language', { language: code });
  }

  #onOutsideLanguages = (event: PointerEvent): void => {
    // This composer's own microphone group only: another chat's on the same page is outside.
    const mic = this.querySelector('.cvt-mic');
    if (!mic || !event.composedPath().includes(mic)) this.#closeLanguages(false);
  };

  #onLanguagesKey = (event: KeyboardEvent): void => {
    const items = [...this.querySelectorAll<HTMLElement>('.cvt-voice-menu [role="menuitemradio"]')];
    const at = items.indexOf(event.composedPath()[0] as HTMLElement);
    const step = event.key === 'ArrowDown' ? 1 : event.key === 'ArrowUp' ? -1 : 0;
    if (event.key === 'Escape') {
      event.preventDefault();
      event.stopPropagation();
      this.#closeLanguages();
    } else if (step) {
      event.preventDefault();
      items[(at + step + items.length) % items.length]?.focus();
    } else if (event.key === 'Home' || event.key === 'End') {
      event.preventDefault();
      (event.key === 'Home' ? items[0] : items.at(-1))?.focus();
    } else if (event.key === 'Tab') {
      this.#closeLanguages(false);
    }
  };

  // A long press on the microphone opens its language menu too, and that press then records nothing.
  #pressTimer?: ReturnType<typeof setTimeout>;
  #longPressed = false;
  /** A touch or pen press on the microphone is held, not yet long. */
  #pressing = false;

  #onMicDown = (event: PointerEvent): void => {
    this.#longPressed = false;
    if (event.pointerType === 'mouse' || this.disabled) return;
    clearTimeout(this.#pressTimer);
    this.#pressing = true;
    this.#pressTimer = setTimeout(() => {
      this.#pressing = false;
      this.#longPressed = true;
      this.#openLanguages();
    }, LONG_PRESS_MS);
  };

  #endPress(): void {
    clearTimeout(this.#pressTimer);
    this.#pressing = false;
  }

  #onMicUp = (): void => this.#endPress();

  #onMicClick = (): void => {
    // Only the click that ends that press: any new press or key on the microphone clears it first.
    if (this.#longPressed) {
      this.#longPressed = false;
      return;
    }
    void this.#record();
  };

  /**
   * The microphone, and beside it a small chevron opening the language it listens for (also on a long
   * press, or a right click, on the microphone). The language is not its own control in the row: on a
   * phone that took room the message box's controls need.
   */
  #microphone(): TemplateResult {
    const name = this.#languageName();
    return html`<span class="cvt-mic">
      <button
        class="cvt-icon-button"
        type="button"
        aria-label="Talk instead of typing"
        title=${this.hostVoice ? 'Talk instead of typing' : 'Talk instead of typing (about 2 Buzz)'}
        ?disabled=${this.disabled}
        @click=${this.#onMicClick}
        @pointerdown=${this.#onMicDown}
        @pointerup=${this.#onMicUp}
        @pointercancel=${this.#onMicUp}
        @pointerleave=${this.#onMicUp}
        @keydown=${() => (this.#longPressed = false)}
        @contextmenu=${(event: Event) => {
          event.preventDefault();
          if (this.disabled) return;
          // A long press fires this too: one menu, not a second open from the timer, and the click
          // that may still follow that press records nothing.
          if (this.#pressing) this.#longPressed = true;
          this.#endPress();
          this.#openLanguages();
        }}
      >
        <svg viewBox="0 0 24 24" aria-hidden="true"><rect x="9" y="3" width="6" height="11" rx="3" /><path d="M5 11a7 7 0 0 0 14 0M12 18v3" /></svg>
      </button>
      <button
        class="cvt-mic-language"
        type="button"
        aria-label=${`Voice language: ${name}`}
        title=${`The language you speak: ${name}`}
        aria-haspopup="menu"
        aria-expanded=${String(this.languagesOpen)}
        ?disabled=${this.disabled}
        @click=${() => (this.languagesOpen ? this.#closeLanguages() : this.#openLanguages())}
      >
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m6 9 6 6 6-6" /></svg>
      </button>
      ${this.languagesOpen
        ? html`<ul class="cvt-voice-menu" role="menu" aria-label="The language you speak" @keydown=${this.#onLanguagesKey}>
            ${VOICE_LANGUAGES.map(
              (language) => html`<li role="none">
                <button type="button" role="menuitemradio" lang=${language.code} aria-checked=${String(language.code === this.voiceLanguage)} @click=${() => this.#pickLanguage(language.code)}>${language.name}</button>
              </li>`,
            )}
          </ul>`
        : nothing}
    </span>`;
  }

  #typing(): TemplateResult {
    return html`<textarea
          rows="1"
          .value=${this.text}
          placeholder=${this.placeholder}
          aria-label="Message"
          aria-describedby="cvt-composer-hint"
          ?disabled=${this.disabled}
          @input=${this.#onInput}
          @keydown=${this.#onKeyDown}
        ></textarea>
        <div class="cvt-composer-actions">
          ${this.noFiles
            ? nothing
            : html`<button class="cvt-icon-button" type="button" aria-label="Add a photo, video or audio file" ?disabled=${this.disabled} @click=${() => this.browse()}>
                <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14" /></svg>
              </button>`}
          ${this.modelPicker ?? nothing}
          <span id="cvt-composer-hint" class="cvt-hint">Enter to send, Shift+Enter for a new line</span>
          ${this.#canDictate && !this.running ? this.#microphone() : nothing}
          ${this.talk && canStreamPcm()
            ? html`<button class="cvt-icon-button" type="button" aria-label="Talk with the assistant" title="Talk with the assistant, hands free (Buzz per minute of speech and per reply read aloud)" ?disabled=${this.disabled} @click=${() => emit(this, 'cvt-conversation-start')}>
                <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 10v4M8 7v10M12 4v16M16 7v10M20 10v4" /></svg>
              </button>`
            : nothing}
          ${this.running
            ? html`<button class="cvt-send" type="button" aria-label="Stop" aria-keyshortcuts="Escape" @click=${() => emit(this, 'cvt-stop')}>
                <svg viewBox="0 0 24 24" aria-hidden="true"><rect x="7" y="7" width="10" height="10" rx="2" /></svg>
              </button>`
            : html`<button class="cvt-send" type="button" aria-label="Send" ?disabled=${!this.#canSend} @click=${() => this.#send()}>
                <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 19V5m0 0-6 6m6-6 6 6" /></svg>
              </button>`}
        </div>`;
  }

  override render(): TemplateResult {
    const items = this.#items();
    return html`<civitai-chat-dropzone
      no-drop
      accept=${ACCEPT_ATTRIBUTE}
      max-size=${MAX_UPLOAD_BYTES}
      multiple
      ?disabled=${this.disabled || this.noFiles}
      @files=${(event: CustomEvent<{ files: File[] }>) => emit(this, 'cvt-files', { files: event.detail.files })}
      @rejected=${(event: CustomEvent<{ reason: string }>) => emit(this, 'cvt-files-rejected', event.detail)}
    >
      ${this.holdReason ? html`<div class="cvt-composer-hold" role="status">${this.holdReason}</div>` : nothing}
      <div class="cvt-composer-box">
        ${this.#suggestions()}
        ${items.length ? html`<civitai-chat-attachment-strip removable size="sm" .items=${items} @remove=${this.#onRemove}></civitai-chat-attachment-strip>` : nothing}
        ${this.conversation
          ? this.#conversationBar(this.conversation)
          : this.recording
            ? this.#recordingBar()
            : this.transcribing
              ? this.#transcribingBar()
              : this.#typing()}
      </div>
    </civitai-chat-dropzone>`;
  }
}
