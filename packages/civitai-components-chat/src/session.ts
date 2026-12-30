import type { AppClient, OrchestrationClient } from '@civitai/sdk';
import type { LanguageModel, ToolSet } from 'ai';

import { Agent } from './agent/agent.js';
import type { ChatAgent } from './agent/chat-agent.js';
import { absoluteUrl, backendModels, hasGatewayUrl, hasTranscribe, namesGateway, newChatModelOf, transcribeOnHost, unavailableApp, type ChatBackend, type ChatStoreBackend } from './backend.js';
import { partsFromMessages } from './agent/parts.js';
import { FreeTier, freeTierFetch } from './agent/free-tier.js';
import { chargeFetch } from './agent/charge.js';
import { ChatFund } from './agent/fund.js';
import { viewerId } from './auth/viewer.js';
import { buildModelList, ModelCatalog, type ChatModelEntry } from './agent/model-list.js';
import { authedFetch, createAssistantModel } from './agent/provider.js';
import { chatConfig, ORCH_URL, orchestrationUrl, outputTokenCap, siteUrl } from './config.js';
import { createMcpConnection, signedInOrAnonymous, type McpConnection } from './mcp/clients.js';
import { McpServerPool, type ChatMcpOptions, type ChatMcpServer } from './mcp/servers.js';
import { createOrchestrationApi, type OrchestrationApi } from './orchestration/api.js';
import { generationDetails, type GenerationDetails } from './orchestration/details.js';
import { toolInfo, type GenerationJob, type JobState, type JobToolInfo } from './orchestration/job.js';
import { JobManager } from './orchestration/jobs.js';
import { PanelManager } from './panels/panel.js';
import { adjustPanel } from './panels/adjust.js';
import type { SharedPanel } from './panels/share.js';
import type { PanelSpec, PanelValues } from './panels/spec.js';
import { OPEN_PANEL } from './panels/tools.js';
import { sitePoster } from './posting/site.js';
import { POST_TOOL, PostManager, type PostHost } from './posting/post.js';
import { resolveAttachmentArgs, uploadId } from './store/attachments.js';
import type { ConversationStore, OpenOptions } from './store/conversation-store.js';
import { HostThreadStore } from './store/host-store.js';
import { ThreadStore, type OpenedConversation } from './store/thread-store.js';
import { buildToolSet } from './tools/build.js';
import type { McpTool } from './mcp/clients.js';
import { isJobTool, loadOrchestrationTools, loadSiteTools, type ToolCatalog } from './tools/catalog.js';
import type { Attachment, Conversation, Settings, Turn } from './types.js';
import { uploadAttachment, uploadFile, probeMedia } from './uploads/upload.js';
import { humanizeHost } from './ux/humanize.js';
import { decide } from './ux/spending.js';
import { loadSettings, saveSettings, settingsKey } from './settings.js';
import { extraToolSet } from './tools/extra.js';
import { gateToolSet, nextReply, type ChatToolGate, type ChatToolResult, type GateDeps } from './tools/gate.js';
import { DISPATCH_AGENT, dispatchAgentTool, offersDispatch, resolveSubagents, SubagentTracker, type ChatSubagents } from './agent/subagents.js';
import { hostToolSet, type ChatTool, type ChatToolView } from './tools/host.js';
import { StreamingTranscript } from './voice/streaming-transcript.js';
import { RemoteAgent } from './remote/remote-agent.js';
import { REQUEST_TIMEOUT_MS, RunnerClient, RunnerHttpError, type ChatRemoteRunner } from './remote/runner-client.js';
import { voiceLanguage } from './voice/languages.js';
import { transcribe } from './voice/transcribe.js';

/** How often a stopped run is looked up again before its chat is deleted, until it has ended. */
export const STOP_POLL_MS = 250;

/**
 * Why `stopRunBeforeDelete` refused (its error's `code`): the runner could not be reached, it refused
 * the stop, or the run had not ended in time. In every case nothing should be deleted.
 */
export type DeleteBlockedCode = 'runner-unreachable' | 'stop-refused' | 'still-stopping';

function deleteBlocked(code: DeleteBlockedCode, message: string, cause?: unknown): Error {
  return Object.assign(new Error(message), { code, ...(cause === undefined ? {} : { cause }) });
}

/** Jobs still waiting for a click are offered again only in the most recent turns. */
const REOFFER_TURNS = 3;

export interface PendingUpload {
  key: string;
  file: File;
  progress: number;
  attachment?: Attachment;
  error?: string;
}

/**
 * Experimental: where a reply's loop runs. `'browser'` (the default) runs it on the page, as every
 * chat always has. `'remote'` runs it on a server runner (`remote`), which keeps a reply going when the
 * page sleeps or closes; the page follows it (`RemoteAgent`).
 */
export type ChatRunner = 'browser' | 'remote';

export interface SessionOptions {
  /**
   * Experimental; see {@link ChatRunner}. `'browser'` unless set; `'remote'` needs `remote`, and takes
   * either no `backend` (conversations on the orchestrator, with a signed-in app) or a store-only one
   * ({@link ChatStoreBackend}: conversations in the host's store).
   */
  runner?: ChatRunner;
  /** The server runner `runner: 'remote'` uses. */
  remote?: ChatRemoteRunner;
  /** Keeps an embedding app's conversations and preferences apart from the rest. */
  scope?: string;
  /** Tools the embedding page offers; read at the start of every reply. */
  hostTools?(): Record<string, ChatTool>;
  hostInstructions?(): string | undefined;
  /**
   * Which MCP servers the assistant may use: the built-in two are on unless switched off, and
   * `mcpServers` adds more. Read at every reply; `syncMcpServers()` applies a change at once.
   */
  mcp?(): ChatMcpOptions;
  /** Replaces the built-in persona and rules, or edits them. */
  systemPrompt?(): string | ((defaults: string) => string) | undefined;
  /** The viewer's time zone (IANA name): the prompt's date is that zone's day. UTC's unless set; read at every reply. */
  timeZone?(): string | undefined;
  /** Asked before every tool call; read at the start of every reply. Each result is reported as a `tool-result` event. */
  beforeToolCall?(): ChatToolGate | undefined;
  /** Subagents (`dispatch_agent`): read ones, and write ones with `write`; off unless set. Read at the start of every reply. */
  subagents?(): ChatSubagents | undefined;
  /** How an ask panel's button reaches the assistant: sent as the viewer, or put in the message box. */
  ask?(message: string, refs: string[]): void;
  compose?(message: string, refs: string[]): void;
  /**
   * The host's own model gateway and storage. The session then needs no `app`, keeps conversations
   * in the host's store, and never calls Civitai: no built-in MCP, generations, uploads, voice
   * conversations, posting or free tier; dictation only through the backend's own `transcribe`. With `runner: 'remote'`, a {@link ChatStoreBackend}: the host keeps the
   * conversations and the runner runs the replies, so it names no gateway.
   */
  backend?: ChatBackend | ChatStoreBackend;
}

/** A runner the options cannot run is refused before anything is wired: whether it is the remote one. */
function assertRunner(options: SessionOptions): boolean {
  const { runner, backend } = options;
  if (runner === undefined || runner === 'browser') {
    // A store-only backend has no gateway for a page-run reply to go to (`hasGatewayUrl`: a missing or blank `url`).
    if (backend && !hasGatewayUrl(backend)) throw new Error("A backend without url needs runner 'remote': in the browser, replies go to backend.url.");
    return false;
  }
  if (runner !== 'remote') throw new Error(`Unknown chat runner ${JSON.stringify(runner)}: use 'browser' or 'remote'.`);
  if (typeof options.remote?.url !== 'string' || !options.remote.url.trim()) throw new Error("The 'remote' chat runner needs remote.url: the server runner's base URL.");
  // Remote with a backend: the host keeps the conversations, the runner runs the replies, so the page has no gateway to call.
  if (backend && namesGateway(backend)) throw new Error("The 'remote' chat runner takes a backend's store and models only: leave out backend.url and backend.fetch, since replies run on the runner.");
  return true;
}

/** The page waking, for a remote reply's connection: shown again, back online, or restored from the back-forward cache. */
function pageWake(listener: () => void): () => void {
  if (typeof document === 'undefined' || typeof window === 'undefined') return () => undefined;
  const visible = () => document.visibilityState === 'visible' && listener();
  document.addEventListener('visibilitychange', visible);
  window.addEventListener('online', listener);
  window.addEventListener('pageshow', listener);
  return () => {
    document.removeEventListener('visibilitychange', visible);
    window.removeEventListener('online', listener);
    window.removeEventListener('pageshow', listener);
  };
}

/** Everything one signed-in viewer's chat needs, wired once. */
export interface LiveSession {
  workflowId: string;
  socketUrl: string;
}

export class ChatSession extends EventTarget {
  /** The viewer's Civitai client; with a `backend`, a stand-in that refuses every call. */
  readonly app: AppClient;
  /** With `runner: 'remote'`, a store-only one. */
  readonly backend: ChatBackend | ChatStoreBackend | undefined;
  readonly api: OrchestrationApi;
  /** Submits, lists and cancels workflows on the orchestrator `configureChat({ orchestrationUrl })` names. */
  readonly workflows: Pick<OrchestrationClient, 'submitWorkflow' | 'queryWorkflows' | 'cancelWorkflow'>;
  /** The viewer's free allowance for chat replies. */
  readonly freeTier: FreeTier;
  /** The viewer's prepaid Buzz for replies once the free ones run out; none with a `backend` or a remote runner. */
  readonly fund: ChatFund | undefined;
  readonly orchestrationMcp: McpConnection;
  readonly siteMcp: McpConnection;
  /** The servers added through `mcp().mcpServers`. */
  readonly mcpServers: McpServerPool;
  readonly jobs: JobManager;
  readonly posts: PostManager;
  readonly panels: PanelManager;
  readonly store: ConversationStore;
  /** The page's own `Agent`, or with `runner: 'remote'` a `RemoteAgent` following the server's runs. */
  readonly agent: ChatAgent;
  /** The subagents running now, for their cards' live progress. */
  readonly subagents = new SubagentTracker();
  /** The models the picker offers, loaded once when it is first opened. */
  readonly modelCatalog: Pick<ModelCatalog, 'load'>;
  settings: Settings;
  /** On while a spoken conversation runs: replies are written to be read aloud. */
  spokenReplies = false;

  #orchestrationTools: Promise<McpTool[]> | null = null;
  #siteTools: Promise<McpTool[] | null> | null = null;
  #options: SessionOptions;
  #hostToolNames = new Set<string>();
  #viewer: Promise<number | undefined> | undefined;
  #models = new Map<string, LanguageModel>();
  /** What the run tools can do, from the latest catalog; panels run through them. */
  #runTools = new Map<string, JobToolInfo>();
  /** With `runner: 'remote'`: the agent following the server's runs. */
  #remote: RemoteAgent | undefined;
  /** With `runner: 'remote'`: the runner's calls. */
  #runner: RunnerClient | undefined;

  /** `app` may be `null` only with `options.backend`. */
  constructor(signedIn: AppClient | null, options: SessionOptions = {}) {
    super();
    const backend = options.backend;
    const remote = assertRunner(options) ? new RunnerClient(options.remote!) : undefined;
    this.#runner = remote;
    if (!signedIn && !backend) throw new Error('A chat session needs a signed-in app or a backend.');
    const app = backend ? unavailableApp() : signedIn!;
    this.app = app;
    this.backend = backend;
    this.#options = options;
    this.settings = loadSettings(settingsKey(options.scope));
    this.api = createOrchestrationApi(app);
    // `app.orchestration` goes where the page's initialize() pointed it, which the chat cannot read:
    // with a base of the page's own, the chat sends these through its own client instead.
    this.workflows = backend || orchestrationUrl() === ORCH_URL ? app.orchestration : this.api;
    this.freeTier = new FreeTier(() => (backend ? Promise.resolve({ enabled: false, models: [] }) : this.api.getFreeTier()));
    const viewer = () =>
      (this.#viewer ??= viewerId(app).catch((error: unknown) => {
        this.#viewer = undefined;
        throw error;
      }));
    // Only a reply run in the page draws on the chat balance (`freeTierFetch` below). A server runner's
    // paid steps are billed to the viewer's Civitai account, so on it there is no balance to show or top up.
    this.fund = backend || remote ? undefined : new ChatFund({ api: this.api, viewer, autoTopUp: () => this.settings.autoTopUp === true, ...(options.scope ? { scope: options.scope } : {}) });
    this.orchestrationMcp = createMcpConnection({ url: chatConfig.orchestrationMcpUrl, token: () => app.getToken() });
    const anonymousSite = createMcpConnection({ url: chatConfig.siteMcpUrl });
    // As the viewer, so what it finds can follow their own preferences; a host's backend has no Civitai token.
    this.siteMcp = backend ? anonymousSite : signedInOrAnonymous(createMcpConnection({ url: chatConfig.siteMcpUrl, token: () => app.getToken() }), anonymousSite);
    this.mcpServers = new McpServerPool({
      onError: (server, error) => this.dispatchEvent(new CustomEvent<McpServerErrorDetail>('mcp-server-error', { detail: { server, error } })),
      onListed: () => this.dispatchEvent(new Event('mcp-servers-change')),
    });
    const poster = sitePoster(this.siteMcp, () => siteUrl(this.settings.allowMature));
    this.posts = new PostManager({
      host: backend ? null : postHostOf(app),
      site: () => (backend || this.#options.mcp?.().site === false ? null : poster),
      authorize: () => app.requestGrants(['posts:write:self']),
      saved: (post) => {
        const saved = post.toSaved();
        if (saved) void this.store.savePost(post.id, saved).catch((error: unknown) => console.warn('[chat-cvt] could not record the post', error));
      },
    });
    this.jobs = new JobManager({
      api: this.api,
      cancelWorkflow: (id) => this.workflows.cancelWorkflow(id),
      mcp: this.orchestrationMcp,
      resolveArgs: (args) => this.resolveArgs(args),
      decide: (price) => decide(price, this.settings.autoRunLimit),
      hideMatureContent: () => !this.settings.allowMature,
      findWorkflows: async (tags) =>
        (await this.workflows.queryWorkflows({ tags, take: 10 })).items,
    });
    this.panels = new PanelManager({
      jobs: this.jobs,
      toolInfo: (name) => this.#runTools.get(name),
      save: (panel) => void this.store.savePanel(panel).catch((error: unknown) => console.warn('[chat-cvt] could not save the panel', error)),
      ...(options.ask ? { ask: options.ask } : {}),
      ...(options.compose ? { compose: options.compose } : {}),
    });
    this.store = backend
      ? new HostThreadStore({
          store: backend.store,
          scope: options.scope,
          // Remote: the runner is the only writer of each conversation in the host's store.
          ...(remote ? { remote: { patch: (id, patch) => remote.patch(id, patch) } } : {}),
        })
      : new ThreadStore({
          orchestration: this.workflows,
          api: this.api,
          hideMatureContent: () => !this.settings.allowMature,
          scope: options.scope,
          // Remote: the runner is the only writer of the chat's head.
          ...(remote ? { remote: { patch: (id, patch) => remote.patch(id, patch) } } : {}),
        });
    // A backend's models are the ones it names: nothing is asked of Civitai or OpenRouter.
    // So are a page's that offers only its own (`modelsOnly`, read as the list opens).
    const catalog = backend ? null : new ModelCatalog({ orchestrationFetch: authedFetch(app) });
    this.modelCatalog = { load: async () => (catalog && !chatConfig.modelsOnly ? catalog.load() : this.modelChoices()) };
    if (remote) {
      this.agent = this.#remote = new RemoteAgent({
        client: remote,
        store: this.store,
        ...(options.scope ? { scope: options.scope } : {}),
        model: () => this.assistantModel(),
        settings: () => ({
          ...(this.settings.customInstructions ? { customInstructions: this.settings.customInstructions } : {}),
          ...(this.#options.hostInstructions?.() ? { hostInstructions: this.#options.hostInstructions()! } : {}),
          maxOutputTokens: outputTokenCap(this.settings.maxOutputTokens),
          tier: 'auto',
          allowMature: this.settings.allowMature,
          autoRunLimit: this.settings.autoRunLimit,
          spokenReplies: this.spokenReplies,
        }),
        pageState: () => options.remote!.pageState?.(),
        // Read while the agent still counts as running (so nothing sent meanwhile lands on the chat being replaced), and never followed by a lookup: the run just ended.
        reread: (id) => this.#reread(id),
        progress: this.subagents,
        onToolResult: (result) => this.dispatchEvent(new CustomEvent<ChatToolResult>('tool-result', { detail: result })),
        wake: pageWake,
      });
      return;
    }
    this.agent = new Agent({
      model: () => this.#model(this.assistantModel()),
      titleModel: () => this.#model(this.defaultModel()),
      maxOutputTokens: () => outputTokenCap(this.settings.maxOutputTokens),
      store: this.store,
      jobs: this.jobs,
      posts: this.posts,
      toolSet: (turn) => this.toolSet(turn),
      attachments: () => this.attachments(),
      customInstructions: () => this.settings.customInstructions,
      hostInstructions: () => this.#options.hostInstructions?.(),
      spokenReplies: () => this.spokenReplies,
      isHostTool: (name) => this.#hostToolNames.has(name),
      panels: () => this.panels.context(),
      systemPrompt: () => this.#options.systemPrompt?.(),
      timeZone: () => this.#options.timeZone?.(),
      ...(backend ? { describeError: humanizeHost } : {}),
    });
  }

  /** The page's default model: the backend's, else `configureChat`'s. */
  defaultModel(): string {
    return this.backend?.model ?? chatConfig.model;
  }

  /** What the model picker offers before any list loads; with a backend, all it ever offers. */
  modelChoices(): ChatModelEntry[] {
    const backend = this.backend;
    return backend
      ? buildModelList({ openRouter: null, orchestration: null, defaultModel: backend.model, listed: backendModels(backend) })
      : buildModelList({ openRouter: null, orchestration: null });
  }

  /**
   * Opens the added servers the options now list and closes the ones they no longer do, without
   * touching the conversation, then starts listing the new ones' tools. A list equal in value to the
   * current one changes nothing.
   */
  syncMcpServers(): void {
    // Remote: the runner holds the tools; the page opens no server.
    if (this.#remote) return;
    this.mcpServers.sync(this.#options.mcp?.().mcpServers);
    void this.mcpServers.tools();
  }

  /** How the added servers' tools show while they run: under the server's label. */
  mcpServerViews(): Record<string, ChatToolView> {
    return Object.fromEntries(
      this.mcpServers.loaded().flatMap(({ server, tools }) => tools.map(({ name, tool }) => [name, { activity: `${server.label?.trim() || server.id}: ${tool.name}…` }])),
    );
  }

  /** Read at every turn, so switching a server on or off applies from the next reply. */
  async catalog(): Promise<ToolCatalog> {
    // A host's backend has no Civitai sign-in, and a remote runner holds the tools: neither built-in server is asked anything.
    if (this.backend || this.#remote) {
      this.#runTools = new Map();
      return { orchestration: [], site: [] };
    }
    const { orchestration = true, site = true } = this.#options.mcp?.() ?? {};
    const excluded = new Set(typeof orchestration === 'object' && orchestration !== null ? (orchestration.exclude ?? []) : []);
    const [allOrchestration, siteTools] = await Promise.all([
      orchestration ? this.#loadOrchestration() : [],
      site ? (this.#siteTools ??= loadSiteTools(this.siteMcp)) : [],
    ]);
    // Left out before anything is built from the list: the tools, the panels that run through run_step, and the rules about them.
    const orchestrationTools = allOrchestration.filter((tool) => !excluded.has(tool.name));
    this.#runTools = new Map(orchestrationTools.filter((tool) => isJobTool(tool.name)).map((tool) => [tool.name, toolInfo(tool.name, tool.inputSchema)]));
    return { orchestration: orchestrationTools, site: siteTools };
  }

  #loadOrchestration(): Promise<McpTool[]> {
    this.#orchestrationTools ??= loadOrchestrationTools(this.orchestrationMcp).catch((error: unknown) => {
      this.#orchestrationTools = null;
      throw error;
    });
    return this.#orchestrationTools;
  }

  #model(id: string): LanguageModel {
    let model = this.#models.get(id);
    // Only a page-run reply asks for a model, and in the browser a backend always names its gateway (`assertRunner`).
    const backend = this.backend as ChatBackend | undefined;
    if (!model && backend) {
      this.#models.set(id, (model = createAssistantModel(null, { baseUrl: absoluteUrl(backend.url), model: id, ...(backend.fetch ? { fetch: backend.fetch } : {}) })));
    }
    if (!model) {
      const wrap = (inner: typeof fetch) =>
        freeTierFetch(chargeFetch(inner, (buzz) => (this.agent as Partial<Agent>).charged?.(buzz)), id, this.freeTier, () => ({ useFree: true, payWhenOut: true }), this.fund);
      this.#models.set(id, (model = createAssistantModel(this.app, { model: id, wrap, recoverWorkflows: true })));
    }
    return model;
  }

  /** The model the open chat's next reply uses: its own, else the page's. */
  assistantModel(): string {
    const backend = this.backend;
    if (backend) {
      // Only a model the backend names: a chat saved with another one, or a typed id, gets the default.
      const own = this.store.current?.model?.trim();
      return own && backendModels(backend).some((model) => model.id === own) ? own : backend.model;
    }
    if (chatConfig.modelsOnly) {
      // Only a model the page lists: a chat saved with another one gets the default.
      const own = this.store.current?.model?.trim();
      return own && chatConfig.models.some((model) => model.id === own) ? own : chatConfig.model;
    }
    if (!this.settings.premiumModels) return chatConfig.model;
    return this.store.current?.model?.trim() || chatConfig.model;
  }

  /** Switches the open chat's model from its next reply; `undefined` makes it follow the viewer's default. */
  async setChatModel(model: string | undefined): Promise<void> {
    if (!this.store.current) this.#startNew();
    await this.store.setModel(model);
  }

  /** Starts a new chat in the store: on the backend's `newChatModel`, when it names one of its models. */
  #startNew(): Conversation {
    const conversation = this.store.startNew();
    const model = this.backend ? newChatModelOf(this.backend) : undefined;
    // Kept with the chat from its first save; nothing is saved now.
    if (model) conversation.model = model;
    return conversation;
  }

  updateSettings(patch: Partial<Settings>): void {
    this.settings = { ...this.settings, ...patch };
    saveSettings(this.settings, settingsKey(this.#options.scope));
    this.dispatchEvent(new Event('settings-change'));
  }

  /** Uploads of every turn, then everything each job made, in conversation order. */
  attachments(): Attachment[] {
    const conversation = this.store.current;
    if (!conversation) return [];
    const byJob = new Map<number, GenerationJob[]>();
    for (const job of this.jobs.all()) byJob.set(job.seq, [...(byJob.get(job.seq) ?? []), job]);
    return conversation.turns.flatMap((turn) => [
      ...turn.user.attachments,
      ...(byJob.get(turn.seq) ?? []).sort((a, b) => a.id.localeCompare(b.id, undefined, { numeric: true })).flatMap((job) => job.results),
    ]);
  }

  findAttachment(id: string): Attachment | undefined {
    return this.attachments().find((attachment) => attachment.id === id);
  }

  /** How a result was made; `null` for uploads. */
  detailsFor(attachment: Attachment): GenerationDetails | null {
    if (attachment.source.type !== 'result') return null;
    const job = this.jobs.get(attachment.source.job);
    if (!job) return null;
    const { path } = attachment.source;
    const media = job.media.find((item) => item.path === path);
    return this.jobDetails(job, media?.stepName, { width: attachment.width, height: attachment.height });
  }

  /** What a job is making, from the step that makes it: the last one of a chain. */
  jobDetails(job: GenerationJob, stepName = job.workflow?.steps.at(-1)?.name ?? undefined, size?: { width?: number; height?: number }): GenerationDetails {
    const steps = job.args.steps as { $type?: string; input?: Record<string, unknown> }[] | undefined;
    const last = Array.isArray(steps) ? steps.at(-1) : undefined;
    const input = (job.args.input as Record<string, unknown> | undefined) ?? last?.input;
    const requested = input ? { ...input, stepType: job.args.stepType ?? last?.$type } : undefined;
    return generationDetails(job.workflow, stepName, requested, size);
  }

  resolveArgs(args: Record<string, unknown>): Promise<Record<string, unknown>> {
    return resolveAttachmentArgs(args, (id) => this.findAttachment(id), (attachment) => this.refreshUrl(attachment));
  }

  async refreshUrl(attachment: Attachment): Promise<string | undefined> {
    if (attachment.source.type === 'upload') {
      attachment.url = await this.api.refreshBlobUrl(attachment.source.blobId);
      return attachment.url;
    }
    const job = this.jobs.get(attachment.source.job);
    if (!job?.workflowId) return undefined;
    job.apply(await this.api.getWorkflow(job.workflowId, { hideMatureContent: !this.settings.allowMature }));
    return job.results.find((result) => result.id === attachment.id)?.url;
  }

  /**
   * Opens a saved chat. With `existing`, one with nothing saved under `id` rejects instead of opening
   * empty, and the chat is read before anything is left: one that cannot be opened (not found, or a
   * read that fails) leaves the open chat, and a reply running in it, as they are.
   */
  async openConversation(id: string, options: Pick<OpenOptions, 'existing'> = {}): Promise<void> {
    // A remote reply carries on on the server, and is followed again when its chat is opened.
    const leave = (): void => {
      this.agent.leave();
      this.jobs.clear();
      this.posts.clear();
      this.panels.clear();
    };
    if (!options.existing) leave();
    const opening = this.store.open(id, options.existing ? { existing: true, ready: leave } : {});
    const [opened, catalog] = await Promise.all([opening, this.#restoreCatalog()]);
    this.#restore(opened, catalog);
    this.updateSettings({ lastConversationId: id });
    void this.#remote?.reattach(id);
  }

  /**
   * Reads the open chat again from its store, e.g. while its latest reply may still be running in
   * another tab or window. Read first: a read that fails (or that a later open or new chat supersedes)
   * changes nothing. Nothing while a reply runs here.
   */
  async reloadConversation(id: string): Promise<void> {
    if (this.agent.running || this.store.current?.id !== id) return;
    const [opened, catalog] = await Promise.all([this.store.open(id), this.#restoreCatalog()]);
    this.jobs.clear();
    this.posts.clear();
    this.panels.clear();
    this.#restore(opened, catalog);
    // A run that started meanwhile (another tab or device) is followed here too.
    void this.#remote?.reattach(id);
  }

  /** The tool schemas a reopened chat's jobs are rebuilt with; none in remote mode, where the runner holds the tools and the page asks no tool server. */
  #restoreCatalog(): Promise<ToolCatalog | null> {
    return this.#remote ? Promise.resolve(null) : this.catalog().catch(() => null);
  }

  /** The open chat read again after its remote run ended, whatever the agent says. */
  async #reread(id: string): Promise<void> {
    if (this.store.current?.id !== id) return;
    const [opened, catalog] = await Promise.all([this.store.open(id), this.#restoreCatalog()]);
    this.jobs.clear();
    this.posts.clear();
    this.panels.clear();
    this.#restore(opened, catalog);
  }

  #restore(opened: OpenedConversation, catalog: ToolCatalog | null): void {
    this.#rebuildJobs(opened, catalog);
    // Panels first: their runs make pictures a post may show.
    this.panels.restore(opened.conversation.id, opened.conversation.panels, new Map(opened.jobs.filter(({ metadata }) => metadata.panel).map(({ metadata, workflow }) => [metadata.job, workflow])));
    this.#rebuildPosts(opened);
  }

  /** Remote mode on a host's store, where `stopRunBeforeDelete` has something to do. */
  get stopsRunBeforeDelete(): boolean {
    return Boolean(this.#runner && this.backend);
  }

  /**
   * Before a chat is deleted from a host's store in remote mode: stops its live run, if it has one, and
   * waits until the runner no longer lists a live run for it. A run saves its final state before it
   * ends, so once none is live that save has landed and a delete after it stays deleted. A stop answered
   * 404 (the run ended meanwhile) counts as stopped. Rejects, with a {@link DeleteBlockedCode} as its
   * `code`, when the runner could not be reached, refused the stop, or still listed the run after
   * `timeoutMs` (the runner's `timeoutMs`, else {@link REQUEST_TIMEOUT_MS}); then nothing should be
   * deleted. Does nothing in any other mode.
   */
  async stopRunBeforeDelete(conversationId: string, { pollMs = STOP_POLL_MS }: { pollMs?: number } = {}): Promise<void> {
    if (!this.stopsRunBeforeDelete) return;
    const runner = this.#runner!;
    const lookup = async () => {
      try {
        return await runner.lookup(conversationId);
      } catch (error) {
        throw deleteBlocked('runner-unreachable', 'The chat runner could not be reached.', error);
      }
    };
    const run = await lookup();
    if (!run) return;
    try {
      await runner.stop(run.runId);
    } catch (error) {
      if (!(error instanceof RunnerHttpError && error.status === 404)) throw deleteBlocked('stop-refused', 'The chat runner did not stop the reply.', error);
    }
    const deadline = Date.now() + (runner.options.timeoutMs ?? REQUEST_TIMEOUT_MS);
    while (await lookup()) {
      if (Date.now() >= deadline) throw deleteBlocked('still-stopping', 'The reply is still stopping.');
      await new Promise((resolve) => setTimeout(resolve, pollMs));
    }
  }

  newConversation(): void {
    this.agent.leave();
    this.jobs.clear();
    this.posts.clear();
    this.panels.clear();
    this.#startNew();
  }

  async upload(pending: PendingUpload, onChange: () => void): Promise<void> {
    try {
      const [blob, info] = await Promise.all([
        uploadFile({ api: this.api }, pending.file, {
          onProgress: (fraction) => {
            pending.progress = fraction;
            onChange();
          },
        }),
        probeMedia(pending.file),
      ]);
      pending.attachment = uploadAttachment('', pending.file, blob, info);
    } catch (error) {
      pending.error = (error as Error).message;
    }
    onChange();
  }

  /** Billed per second of audio sent, unlike `transcribe`, which bills per call. */
  liveTranscript(onChange: () => void): StreamingTranscript {
    const language = voiceLanguage(this.settings.voiceLanguage);
    return new StreamingTranscript(
      {
        open: async (input) => {
          const workflow = await this.workflows.submitWorkflow({ steps: [{ $type: 'liveTranscription', input }] } as never);
          const output = (workflow.steps?.[0] as { output?: { inputUrl?: string; transcriptUrl?: string } } | undefined)?.output;
          if (!workflow.id || !output?.inputUrl || !output.transcriptUrl) throw new Error('Live transcription did not start.');
          return { workflowId: workflow.id, inputUrl: output.inputUrl, transcriptUrl: output.transcriptUrl };
        },
        cancel: (id) => this.workflows.cancelWorkflow(id),
        language,
      },
      onChange,
    );
  }

  /** A spoken conversation's ears: billed per second of speech sent, with end-of-turn events. */
  openLiveTranscription(): Promise<LiveSession> {
    return this.#openLive({
      $type: 'liveTranscription',
      input: { language: voiceLanguage(this.settings.voiceLanguage), maxDurationSeconds: 600, idleTimeoutSeconds: 60 },
    });
  }

  /** A spoken conversation's voice: billed per character spoken; an idle session costs nothing. */
  openLiveSpeech(): Promise<LiveSession> {
    const { speaker, instruct } = chatConfig.conversationVoice;
    return this.#openLive({
      $type: 'liveTextToSpeech',
      input: { engine: 'vllm-omni', ecosystem: 'qwen3', operation: 'customVoice', speaker, instruct, format: 'pcm', maxCharacters: 5000, idleTimeoutSeconds: 300 },
    });
  }

  async #openLive(step: { $type: string; input: object }): Promise<LiveSession> {
    const workflow = await this.workflows.submitWorkflow({ steps: [step] } as never);
    const socketUrl = (workflow.steps?.[0] as { output?: { socketUrl?: string } } | undefined)?.output?.socketUrl;
    if (!workflow.id || !socketUrl) throw new Error(`${step.$type} did not start.`);
    return { workflowId: workflow.id, socketUrl };
  }

  cancelWorkflow(workflowId: string): void {
    void this.workflows.cancelWorkflow(workflowId).catch(() => undefined);
  }

  /**
   * Who turns the viewer's dictation into text: `'civitai'` (the orchestrator, signed in as the
   * viewer), `'host'` (a backend's own `transcribe`), or `null` (a backend without one: no
   * microphone). Only `'civitai'` streams live and offers a spoken conversation.
   */
  get dictation(): 'civitai' | 'host' | null {
    const backend = this.backend;
    if (!backend) return 'civitai';
    return hasTranscribe(backend) ? 'host' : null;
  }

  /** One recorded phrase as text: through a backend's `transcribe`, else Civitai's (about 1 Buzz per call, whatever the length). */
  transcribe(recording: Blob, signal?: AbortSignal): Promise<string> {
    const language = voiceLanguage(this.settings.voiceLanguage);
    const backend = this.backend;
    if (backend) return transcribeOnHost(backend, recording, { language, ...(signal ? { signal } : {}) });
    return transcribe({ api: this.api, mcp: this.orchestrationMcp }, recording, signal, language);
  }

  async send(text: string, uploads: PendingUpload[] = [], refs: string[] = []): Promise<void> {
    const conversation = this.store.current ?? this.#startNew();
    const seq = (conversation.turns.at(-1)?.seq ?? 0) + 1;
    const attachments = uploads
      .filter((pending) => pending.attachment)
      .map((pending, index) => ({ ...pending.attachment!, id: uploadId(seq, index + 1) }));
    if (conversation.turns.length === 0) this.updateSettings({ lastConversationId: conversation.id });
    await this.agent.send(text, attachments, refs);
  }

  /**
   * Starts a conversation with a panel someone shared, as if the assistant had just built it, so the
   * viewer can run it and ask for changes. Free: no assistant reply runs until they write.
   */
  async openShared(shared: SharedPanel): Promise<void> {
    // Remote: the page writes no head, so a chat it made would be the page's alone, and the runner would refuse its next turn.
    if (this.#remote) throw new Error('A shared panel cannot be opened while replies run on a server runner.');
    this.newConversation();
    const turn = this.store.appendUserTurn(`Opened a shared panel: ${shared.spec.title}`, []);
    const conversation = this.store.current!;
    conversation.title = shared.spec.title;
    conversation.titleSource = 'llm';
    this.#placePanel(turn, `shared-${conversation.id}`, shared.spec, shared.values, { id: shared.id, version: shared.version });
    this.updateSettings({ lastConversationId: conversation.id });
    await this.store.completeTurn(turn);
  }

  /**
   * Turns a generation into a panel to tweak and rerun: its prompt, and its model beside similar ones,
   * each priced as it is picked. Made by the app, not the assistant, so it costs nothing and always works.
   */
  async adjust(job: GenerationJob): Promise<boolean> {
    // Remote: the page writes no head, so a turn it made would be the page's alone.
    if (this.backend || this.#remote || this.agent.running || !this.store.current) return false;
    const built = await adjustPanel(job.tool.name, job.args, { mcp: this.orchestrationMcp, resolveArgs: (args) => this.resolveArgs(args) }, job.subject);
    if (!built) return false;
    const turn = this.store.appendUserTurn(`Adjust ${job.subject.toLowerCase()}`, []);
    this.#placePanel(turn, `adjust-${job.id}-${turn.seq}`, built.spec, built.values);
    // The panel replaces a request still waiting for the viewer's OK.
    job.decline();
    await this.store.completeTurn(turn);
    return true;
  }

  // Recorded as an assistant open_panel call so the thread, saving and the assistant need no special case.
  #placePanel(turn: Turn, toolCallId: string, spec: PanelSpec, values: PanelValues, forkedFrom?: { id: string; version: number }): void {
    const panel = this.panels.open({ conversationId: this.store.current!.id, seq: turn.seq, toolCallId, spec, values, ...(forkedFrom ? { forkedFrom } : {}) });
    turn.assistant.messages = [
      { role: 'assistant', content: [{ type: 'tool-call', toolCallId, toolName: OPEN_PANEL, input: { ...spec, values: panel.values } }] },
      { role: 'tool', content: [{ type: 'tool-result', toolCallId, toolName: OPEN_PANEL, output: { type: 'json', value: panel.summary() as never } }] },
    ];
    turn.assistant.status = 'done';
  }

  /**
   * The assistant's tools for one reply: built-in, then the added servers', then the page's, each behind
   * the page's `beforeToolCall` and reported once as a `tool-result` event when it finishes.
   */
  /** The reply's tools; `turn.reply` numbers the reply for the page's gate (a new number when unset). */
  async toolSet(turn: { conversationId: string; seq: number; reply?: number }): Promise<ToolSet> {
    this.mcpServers.sync(this.#options.mcp?.().mcpServers);
    const [civitai, servers] = await Promise.all([this.#builtInTools(turn), this.mcpServers.tools()]);
    const builtIn = { ...civitai, ...extraToolSet(servers, { taken: civitai }) };
    const subagents = resolveSubagents(this.#options.subagents?.());
    // With subagents on, `dispatch_agent` is the chat's: a page tool of that name is skipped like any other clash.
    const host = hostToolSet(this.#options.hostTools?.() ?? {}, subagents ? { ...builtIn, [DISPATCH_AGENT]: {} as ToolSet[string] } : builtIn, {
      conversationId: turn.conversationId,
      findAttachment: (id) => this.findAttachment(id),
      resolveArgs: (args) => this.resolveArgs(args),
    });
    this.#hostToolNames = new Set(Object.keys(host));
    const tools: ToolSet = { ...builtIn, ...host };
    // Aborts when the page ends the reply on one of its own calls: its subagents stop with it.
    const replyEnded = new AbortController();
    // One reply number for the reply's calls and its subagents' calls alike.
    const gate: GateDeps = {
      conversationId: turn.conversationId,
      gate: this.#options.beforeToolCall?.(),
      onResult: (result) => this.dispatchEvent(new CustomEvent<ChatToolResult>('tool-result', { detail: result })),
      reply: turn.reply ?? nextReply(),
      onEnded: () => replyEnded.abort(),
    };
    // Offered only when the page opted in and a tool it allowed is here; otherwise the reply's tools are as before.
    if (subagents && offersDispatch(subagents, tools)) {
      tools[DISPATCH_AGENT] = dispatchAgentTool({
        options: subagents,
        tools: { ...tools },
        // Its own gate, so a page's stop on a subagent's call ends only that subagent.
        gate: (childTools, subagent) => gateToolSet(childTools, { ...gate, subagent, onEnded: undefined }),
        ended: replyEnded.signal,
        model: () => this.#model(subagents.model ?? this.assistantModel()),
        maxOutputTokens: () => outputTokenCap(this.settings.maxOutputTokens),
        timeZone: () => this.#options.timeZone?.(),
        progress: this.subagents,
        // A write subagent's progress rides on the reply's own saves, so Continue after a closed page gets its `changed`.
        checkpoint: (id, progress) => {
          const conversation = this.store.current;
          const running = conversation?.id === turn.conversationId ? conversation.turns.find((t) => t.seq === turn.seq) : undefined;
          if (running) this.store.checkpointSubagent?.(running, id, progress).catch((error: unknown) => console.warn('[chat-cvt] could not save the subagent so far', error));
        },
        ...(this.backend ? { describeError: humanizeHost } : {}),
      });
    }
    return gateToolSet(tools, gate);
  }

  async #builtInTools(turn: { conversationId: string; seq: number }): Promise<ToolSet> {
    return buildToolSet(await this.catalog(), {
      ...turn,
      jobs: this.jobs,
      orchestration: this.orchestrationMcp,
      site: this.siteMcp,
      siteApi: this.app.site,
      posts: this.posts,
      panels: this.panels,
      findAttachment: (id) => this.findAttachment(id),
      resolveArgs: (args) => this.resolveArgs(args),
    });
  }

  #rebuildPosts({ conversation }: OpenedConversation): void {
    for (const turn of conversation.turns) {
      for (const part of partsFromMessages(turn.assistant.messages)) {
        if (part.kind !== 'tool' || part.toolName !== POST_TOOL || part.state !== 'done') continue;
        const input = (part.input ?? {}) as { files?: string[]; title?: string; description?: string; tags?: string[] };
        const items = (input.files ?? []).flatMap((id) => this.findAttachment(id) ?? []);
        if (items.length === 0) continue;
        this.posts.create({
          id: part.toolCallId,
          items,
          title: input.title,
          detail: input.description,
          tags: input.tags,
          saved: conversation.posts?.[part.toolCallId],
        });
      }
    }
  }

  #rebuildJobs(opened: OpenedConversation, catalog: ToolCatalog | null): void {
    const { conversation, jobs } = opened;
    const workflows = new Map(jobs.map(({ metadata, workflow }) => [metadata.job, workflow]));
    const lastSeq = conversation.turns.at(-1)?.seq ?? 0;
    for (const turn of conversation.turns) {
      for (const part of partsFromMessages(turn.assistant.messages)) {
        if (part.kind !== 'tool' || !isJobTool(part.toolName)) continue;
        const output = part.output as { job?: unknown; status?: unknown; estimatedBuzz?: unknown } | undefined;
        if (typeof output?.job !== 'string') continue;
        const schema = catalog?.orchestration.find((tool) => tool.name === part.toolName)?.inputSchema ?? {};
        const job = this.jobs.create({
          id: output.job,
          conversationId: conversation.id,
          seq: turn.seq,
          toolCallId: part.toolCallId,
          tool: toolInfo(part.toolName, schema),
          args: (part.input ?? {}) as Record<string, unknown>,
        });
        const workflow = workflows.get(output.job);
        if (workflow) {
          job.resume(workflow);
          continue;
        }
        const price = typeof output.estimatedBuzz === 'number' ? { total: output.estimatedBuzz, variable: false } : null;
        job.restore(restoredState(output.status, lastSeq - turn.seq < REOFFER_TURNS), price);
      }
    }
  }
}

export interface McpServerErrorDetail {
  server: ChatMcpServer;
  error: unknown;
}

function restoredState(status: unknown, recent: boolean): JobState {
  switch (status) {
    case 'awaiting_confirmation':
    case 'pricing':
      return recent ? 'awaiting_confirmation' : 'declined';
    case 'rejected':
    case 'declined':
      return status;
    default:
      // It ran, but its workflow was never found: an interrupted submit or an expired one.
      return 'expired';
  }
}

/** Only a block framed in civitai.com has a host, and only an SDK with `createPost` can post through it. */
function postHostOf(app: AppClient): PostHost | null {
  const host = (app as { host?: Partial<PostHost> }).host;
  return typeof host?.createPost === 'function' ? (host as PostHost) : null;
}
