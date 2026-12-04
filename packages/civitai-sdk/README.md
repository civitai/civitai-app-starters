# `@civitai/sdk`

The Civitai SDK: one client for the public API, the orchestrator and, inside a
civitai.com page, the host. The same code serves a block app and an app of your
own. New block apps start here. `@civitai/app-sdk/blocks` remains the contract
underneath (the workflow body types, the manifest types, the host message
shapes) and `@civitai/blocks-react` the React hook binding over it; both are
still supported and release from this repo as separate codebases.

```ts
import { initialize } from '@civitai/sdk';

const app = await initialize();

const picked = await app.host.openResourcePicker({ resourceType: 'Checkpoint' });
if (picked && (await app.requestGrants(['ai:write:budgeted']))) {
  const { air } = await app.site.get<{ air: string }>(`model-versions/mini/${picked.versionId}`);

  const submitted = await app.orchestration.submitWorkflow({
    steps: [
      {
        $type: 'textToImage',
        input: { model: air, prompt: 'A lighthouse at dusk', cfgScale: 7, seed: 1234 },
      },
    ],
  });
  const workflow = await app.orchestration.waitForWorkflow(submitted.id!);
  render(workflow);
}
```

> 🔴 **If you are a BLOCK, do not copy the `app.orchestration` call above.** That
> reaches the orchestrator directly and carries none of the controls the block
> path applies — the per-call Buzz budget, the per-viewer and per-app daily caps,
> the maturity clamp, and the `app-block:<appId>` attribution tag. Generate with
> **`app.workflows`** instead: `estimate`, `submit` and `wait` go through the
> host's `/api/v1/blocks/workflows/*` routes, which apply all of them — see
> [Multi-step workflows](#multi-step-workflows). The substitution type-checks and
> passes tests, which is why it is worth saying here: the snippet above is written
> for an app that is its own principal, not for a block. `BREAKING.md` §*What a
> direct orchestrator call loses* has the detail.

An app calls the Civitai API and the orchestrator as the viewer, with a token.
Reading images, creating posts, running a workflow — all of it is an API call.
A block additionally asks its host page to show the host's own UI.

## `initialize()`

| Call | Where | Resolves |
|---|---|---|
| `initialize()` | A block on civitai.com | Once the host hands over the viewer, the slot and a token. Rejects with `BridgeError` `unavailable` if no host answers within `timeoutMs` (10s) |
| `initialize({ token, refresh?, requestGrants? })` | Anywhere else, typically your server | At once, with the OAuth access token you hold |
| `initialize(await createSignIn(...))` | A web app outside civitai.com | At once, as the viewer who signed in; see below |

Both give you:

| Member | What it is |
|---|---|
| `app.site` | The public REST API at `/api/v1`: `get`, `post`, `request` |
| `app.workflows` | Generation for a **block**, through the host's `blocks/workflows/*` routes: `estimate`, `submit`, `get`, `watch`, `wait`, `cancel`, `list`. Needs the block token: an OAuth access token is answered `401`, and a block holding one generates through `app.orchestration`. See [Multi-step workflows](#multi-step-workflows) |
| `app.orchestration` | The orchestrator itself, for an app holding an OAuth access token: `submitWorkflow`, `estimateWorkflow`, `getWorkflow`, `watchWorkflow`, `waitForWorkflow`, `cancelWorkflow`, `queryWorkflows` |
| `app.storage` | Document storage: `collection(name)` and `info()` over the collections the manifest declares. Needs the block token. See [Document storage](#document-storage). The legacy `get`/`set`/`delete`/`list`/`getQuota` were removed in 0.33 |
| `app.moderation` | `report({ collection, key, from? })`: report one shared document to civitai.com's moderators. Needs the block token and a signed-in viewer. See [Reporting a document](#reporting-a-document) |
| `app.subListings` | The viewer's own App Store items for this app: `upsert`, `withdraw`, `mine`. Needs the block token and `apps:store:items:write`. See [Store sub-listings](#store-sub-listings) |
| `app.requestGrants(scopes)` | Asks for more scopes; resolves `false` when they cannot be granted |
| `app.getToken()` | For a call this client does not make |

The `AppClient` interface in `src/app/index.ts` (and the published types) is the
authority for this list.

A block's `app` also has `host`, `viewer`, `context`, `settings`, `theme` and
`onChange(listener)`. Outside a block they do not exist, and the types say so.

`context` and `theme` are LIVE, not mount-time snapshots: the host pushes
`THEME_CHANGE` when the viewer toggles dark mode and `ROUTE_CHANGED` when a page
block's sub-path moves, and both are folded into the same snapshot — so
`app.context.subPath` tracks `app.host.navigate(path)` (and the viewer's own back
button) and `onChange` tells you when. Read them on each render rather than
copying them once; there is deliberately no `onRouteChange`, because one value
observed two ways is two values that can disagree.

A block opts in by declaring `auth: "oauth"` in its `block.manifest.json`. The
host then hands it a real OAuth access token that `/api/v1`, the orchestrator
and the MCP accept, and consent — including `requestGrants` — goes through the
host's consent dialog. The manifest must also declare `user:read:self`, which
every OAuth token carries: on civitai.com the host never mints one without it
and hands back the block token. The dev tunnel mints one regardless, so a
missing `user:read:self` only shows up after approval. And `auth: "oauth"` cannot be declared alongside any
`apps:storage:*` scope: such a manifest is refused at submit.

### When the token is the block-scoped one

`initialize()` starts either way. A block-scoped token for a signed-in viewer is
**not** an error in itself: the host's OAuth mint is flag-gated, so an opted-in
block can legitimately receive the block token, and that token serves the
`/api/v1/blocks/*` routes it was minted for, `GET /api/v1/models/{id}`, and
`app.storage` — which an OAuth token cannot reach at all.
What it does not reach is the rest of `/api/v1`, the orchestrator or the MCP. So
the refusal sits at the surface, not at startup:

| You call | Holding a block token, signed in |
|---|---|
| `app.storage.*` | Works (`app.storage.collection(name)`, `app.storage.info()`). This is the token app storage requires |
| `app.subListings.*` | Works for a signed-in viewer when the token carries `apps:store:items:write` — never in a dev-token, dev-tunnel or review session |
| `app.site` on `blocks/…` | Works. These are the routes the token was minted for |
| `app.site.get('me')` and the rest of `/api/v1` | The API's own 401/403, with `auth: "oauth"` named in the message. `status` and `body` are untouched, so a caller can still branch on them |
| `app.workflows.*` | Works. Generation for a block goes here, with the `ai:write:budgeted` scope |
| `app.orchestration.*` | Rejects **before** the request with a `CivitaiError` naming `auth: "oauth"` — the orchestrator accepts no block token on any route, so there is nothing to learn from making the call |
| `app.requestGrants(...)` | Works. Goes to the host's consent dialog, so a `consent_required` fallback can still prompt |

Anonymous viewers are untouched: no OAuth token is minted for one whatever the
manifest says, so the manifest is not their fix — `host.requestSignIn()` is. A
host that predates the `kind` field sends none, and behaves as it always did.

> ⚠ Two limits on that middle row, and neither is a bug to be tuned away.
>
> **The SDK does not know which `/api/v1` routes accept the token**, so its
> message does not say. The route is a string this client never interprets, and
> which routes are dual-auth is the server's to change without a release here —
> so the message names `blocks/*` (the token's own mint namespace) and states
> plainly that the rest is not known from here, leaving the advice conditional:
> *if* this path needs an OAuth token, declare it. `GET /api/v1/models/{id}` is
> in fact accepted — it is the one dual-auth route today — so a refusal there
> gets the same conditional annotation; `BREAKING.md` records the route map as it
> stood when this version was published, and the `models:read:self` binding that
> route applies.
>
> **"Does not reach" is not always "refuses."** A *public* route such as
> `/api/v1/images` ignores an unusable token and answers **anonymously** instead
> of erroring. Nothing at the client seam tells that apart from a successful
> authenticated read, so prefer the `blocks/*` twin.

## Signing in outside civitai.com

A browser app signs the viewer in with Civitai itself: PKCE against
`auth.civitai.com`, no server and no client secret. Register the app as a
public OAuth client with its origins and redirect URL.

```ts
import { createSignIn, initialize } from '@civitai/sdk';

const auth = await createSignIn({ clientId, scopes: ['user:read:self', 'ai:write:budgeted'] });
if (!auth.signedIn) {
  button.onclick = () => auth.signIn();
  if (auth.returning) auth.signIn();
} else {
  const app = await initialize(auth);
}
```

`createSignIn` finishes the return from Civitai when the page has just come
back from it, and takes `code` and `state` out of the address bar. Tokens live
in memory only and refresh themselves; storage holds only the sign-in in flight
and a flag that the viewer signed in before (`returning`). Signing in again is
a quick round trip, since Civitai remembers the consent. `requestGrants` goes
back to Civitai for anything not yet granted.

### Without leaving the page

A page that must not be navigated away from, such as one with a chat or an
editor embedded in it, signs in in a popup instead:

```ts
import { createSignIn, initialize } from '@civitai/sdk';

const auth = await createSignIn({ clientId, scopes: ['ai:write:budgeted'] });
button.onclick = async () => {
  await auth.signInWithPopup(); // from the click itself: browsers only open a popup there
  const app = await initialize(auth);
};
```

Civitai returns the popup to `redirectUri`, the same page by default. That page
calls `createSignIn()` as on any visit; in the popup it hands the result back to
the page that opened it and closes. The result travels over a same-origin
`BroadcastChannel`, not `window.opener`, because signing in through Google cuts
the opener. A blocked popup rejects with `SignInError` `code: 'popup-blocked'`;
pass a `signal` to give up, which rejects with `code: 'canceled'`.
`requestGrants` still leaves the page.

Only scopes with an OAuth equivalent can be asked for: `user:read:self`,
`models:read:self`, `ai:write:budgeted`, `buzz:read:self`, `posts:write:self`
and `social:tip:self`. The storage and collection scopes belong to blocks.
`/api/v1` and the orchestrator both accept these tokens from any origin.

## The API

Routes are addressed by path, so a route `/api/v1` gains needs no release here:

```ts
const images = await app.site.get('images', { query: { limit: 20, username: 'civitai' } });
```

A `401` is retried once with a fresh token — except one whose body's `code` is
`sign_in_required`, which is about the viewer, not the token. Any failure the server answered is an
`ApiError` carrying `status`, the parsed `body`, and the server's own message —
while a request the browser never delivered (CORS, DNS, offline) surfaces as a
fetch `TypeError` with no `status`, so test `error instanceof ApiError` before
reading one.

## Document storage

An app declares its **collections** in its manifest, and `app.storage.collection(name)`
reads and writes their JSON documents. `private` collections hold one key space per
viewer; `shared` ones one key space every viewer reads, written under the policy the
collection declares (`own`: viewers create, only the author edits or deletes). A vote,
a like or any per-viewer entry is the viewer's own document in a
[viewer-keyed](#viewer-keyed-documents-one-per-viewer) collection, counted by listing.

```json
"scopes": ["apps:storage", "apps:storage:publish"],
"storage": { "collections": {
  "prefs":    { "visibility": "private" },
  "requests": { "visibility": "shared", "write": "own",
                "indexes": { "status": "string" }, "showAuthor": true },
  "votes":    { "visibility": "shared", "write": "own", "keyedBy": "parent+viewer" }
}}
```

```ts
interface Request {
  title: string;
  status: 'open' | 'done';
}

const requests = app.storage.collection<Request>('requests');
const votes = app.storage.collection<{ value: 1 }>('votes');

const created = await requests.create({ title: 'More lighting presets', status: 'open' });
const doc = await requests.get(created.key); // null when there is none
await requests.put(created.key, { title: 'More lighting presets', status: 'done' }, { ifVersion: doc?.version });
await votes.putMine({ value: 1 }, { parent: created.key }); // the viewer's vote on it

const page = await requests.list({ where: { status: 'open' }, sort: '-createdAt', limit: 20 });
for (const item of page.items) {
  const onIt = await votes.list({ keyPrefix: `${item.key}:`, limit: 100 }); // count by listing
  console.log(item.data.title, onIt.items.length, item.author);
}
const mine = await requests.list({ author: 'me' });
const { limits, usage } = await app.storage.info();
```

- **Documents** are `{ key, data, version, createdAt, updatedAt, author }`.
  `createdAt`/`updatedAt` are `Date`s. `author` is `{ kind: 'user', isViewer,
  username? }` (the username only in a `showAuthor` collection), `{ kind: 'counter' }`
  for an old document a removed counter created, or `{ kind: 'app' }` — never a numeric
  user id. Any other field the server sends is not read (civitai.com sent an empty
  `counters`, `marks` and `viewer` until civitai/civitai#11001; it sends none now).
- **No counters, marks or server-side publish** (removed in 0.33, as civitai.com removed
  them): keep each viewer's vote, like or entry in a viewer-keyed collection
  (`getMine`/`putMine`/`deleteMine`) and count by listing with `keyPrefix`; there is no
  sort by count. Report a document with [`app.moderation.report`](#reporting-a-document).
  Copy a private document into a shared collection by reading it and `put`ting it. A
  manifest may still declare `marks`, `counters` or `write: "none"`; nothing serves them,
  and a `write: "none"` collection is read-only (`write_policy` on every write).
- **Conditional writes:** `put(key, data, { ifVersion })` and
  `delete(key, { ifVersion })` write only at that version (`0` = only if absent);
  a mismatch rejects `version_conflict` with `details.currentVersion`.
- **Lists** take ONE equality on a declared index (`where`), one `sort`
  (`[-]key|createdAt|updatedAt|<index>`), `author: 'me'`, `keyPrefix`, `limit` and
  `cursor`. `nextCursor` is `null` exactly on the last page; pass it back with the same
  query.
- **A refusal in the storage envelope is a `StorageError`** (an `ApiError`) with
  the server's `code`, `status` and `details`; `retryAfter` is set when the server
  named a wait. So is a name or key the client refuses before sending (an invalid
  collection name is `collection_not_declared`; a key of `''`, `.` or `..` is
  `invalid_request`). Anything else arrives as it would from any route: a response
  without the envelope (a proxy error page, a site without these routes) is a plain
  `ApiError` with its `status`, a request that never got an answer (offline, CORS,
  DNS) is the `fetch` `TypeError`, and a 2xx the client cannot read is a
  `CivitaiError`. `get` reads only `not_found` as "no document". Branch on `code`:

```ts
import { StorageError } from '@civitai/sdk';

try {
  await requests.put('r1', { title: 'Renamed', status: 'open' }, { ifVersion: 3 });
} catch (error) {
  if (error instanceof StorageError && error.code === 'version_conflict') reloadAndRetry();
  else if (error instanceof StorageError && error.code === 'consent_required') askForPublishConsent();
  else throw error;
}
```

Anonymous viewers may read `shared` collections and nothing else
(`sign_in_required`). Creating or editing a document in a viewer-written shared
collection needs the consent-gated `apps:storage:publish`; deleting your own needs
only `apps:storage`. Shared writes pass a minimum-trust gate and
moderation. A shared `write: "own"` collection whose manifest declares
`ownedModelVersions` (pointers such as `/workflow/modelVersionId`) refuses a create
or `put` whose `data` holds, at one of those fields, anything but a model version
the viewer owns: `resource_not_owned` (403), `details.pointer` naming the field,
before moderation and before any write budget. An absent field is allowed;
ownership is checked only when the document is written. Only phase-one operations exist: no batch writes, change feed, TTL or
owner-written documents yet.

### Viewer-keyed documents: one per viewer

A shared `write: "own"` collection that declares **`keyedBy`** holds at most one document
per viewer (`"viewer"`) or one per viewer per parent key (`"parent+viewer"`) — a vote on
a record, a rating of a model, a profile. The server derives each key from the signed-in
viewer, so the app never names one and no viewer can write another's (civitai/civitai#10216).

```json
"storage": { "collections": {
  "records": { "visibility": "shared", "write": "own" },
  "votes":   { "visibility": "shared", "write": "own", "keyedBy": "parent+viewer",
               "schema": { "type": "object", "properties": { "value": { "type": "integer", "minimum": -1, "maximum": 1 } } } }
}}
```

> 🔴 **`keyedBy` needs the civitai.com release that enables it.** Until the release that
> turns viewer-keyed documents on for submit (civitai/civitai#10246) is live, `civitai app
> submit` refuses a manifest declaring `keyedBy`. `createFakeStorage` and the dev-tunnel
> local preview already accept it, so you can build and test against it now; they match
> production once that release ships.

```ts
import { storageViewerKeyedRefusal } from '@civitai/sdk';

const votes = app.storage.collection<{ value: number }>('votes');

const mine = await votes.getMine('r1'); // null: not voted on record r1 yet
await votes.putMine({ value: 1 }, { parent: 'r1', ifVersion: mine?.version ?? 0 });
await votes.deleteMine({ parent: 'r1' }); // { deleted }

// Every viewer's vote on r1, and the record each of my votes is on:
const onR1 = await votes.list({ keyPrefix: 'r1:' });
const myVotes = await votes.list({ author: 'me' });
for (const doc of myVotes.items) console.log(votes.parentOf(doc.key), doc.data.value, onR1.items.length);

try {
  await votes.putMine({ value: 1 }, { parent: 'r1' });
} catch (error) {
  const refusal = storageViewerKeyedRefusal(error);
  if (refusal?.reason === 'viewer_keyed_closed') showMessage('Voting reopens shortly.');
  else if (refusal?.reason === 'sign_in_required') app.host.requestSignIn();
  else throw error;
}
```

- **`getMine(parent?)`, `putMine(data, { parent?, ifVersion? })`, `deleteMine({ parent?,
  ifVersion? })`** send `GET`/`PUT`/`DELETE …/:collection/@me[/:parent]`, with `?from=`
  through an import. `parent` is required on a `parent+viewer` collection and refused on a
  `viewer` one. Otherwise each is exactly a `get`, `put` or `delete`: `ifVersion: 0` writes
  only if the viewer has none yet, a put needs `apps:storage:publish` and passes the
  trust gate, the shared-write budget, the `schema` and moderation (which scans `data` and
  the parent, never the derived key); a delete needs only `apps:storage`.
- **Keys are the server's.** A key is an opaque digest (`viewer`) or `<parent>:<digest>`
  (`parent+viewer`); `parentOf(key)` reads the parent back (`null` for any other key).
  Never build a key by hand. Reads by key and lists are unchanged and open to anonymous
  viewers; `list({ keyPrefix: `${parent}:` })` lists exactly one parent's documents, since a
  parent never contains `:`. There is no count route: count by listing.
- **The parent grammar** is the server's: 1 to 96 characters of `[A-Za-z0-9._-]`, not
  only dots. The server refuses anything else `invalid_request` with `details.reason:
  'invalid_parent'`, after it has checked the collection's mode (so a `parent` on a
  `viewer` collection is `parent_not_allowed` whatever it is). The client sends every
  parent, encoded, except `''`, `.` and `..`, which no URL can carry as one segment: those
  are refused before sending with the same code and reason.
- **Refusals** — `storageViewerKeyedRefusal(error)` returns `{ reason, collection? }` or
  `null`. `viewer_keyed` (400: a `create`, or a `put`/`delete` by key, on a viewer-keyed
  collection), `not_viewer_keyed`, `parent_required`, `parent_not_allowed`,
  `invalid_parent` (all 400 `invalid_request`), `viewer_keyed_closed` (403 `write_policy`:
  the collection's switch is closed while it is migrated; reads still work),
  `viewer_keys_unconfigured` (503 `service_unavailable`: the host cannot derive keys) and
  `sign_in_required` (401: every `…Mine` call, reads included, needs a signed-in viewer).
- **`info()`** reports `keyedBy` and `open` on each viewer-keyed collection; `open: false`
  means a `putMine`/`deleteMine` would be refused right now.
- `keyedBy` is immutable once a version declaring it is approved: declare a new
  collection to change it.

### Reporting a document

`app.moderation.report({ collection, key, from? })` reports one document of a SHARED
collection to civitai.com's moderators (`POST /api/v1/blocks/moderation/reports`,
civitai/civitai#10215) and resolves `{ reported: true }` — the same whether or not the
viewer had reported it already. A report cannot be withdrawn and is never counted in any
answer, so show "reported" from your own state.

```ts
import { StorageError } from '@civitai/sdk';

try {
  await app.moderation.report({ collection: 'records', key: 'r1' });
  markReported('r1');
} catch (error) {
  if (error instanceof StorageError && error.code === 'report_unavailable') hideReportButton();
  else if (error instanceof StorageError && error.code === 'rate_limited') console.log('retry in', error.retryAfter, 's');
  else throw error;
}
```

- Signed-in viewers only (`sign_in_required`), with `apps:storage`; a report spends the
  daily report budget (about 20 per viewer per app: `rate_limited`, `details.bucket:
  'report'`) and passes the trust gate (`not_eligible`). A private collection is refused
  `invalid_request`; a document that is not there, or not visible, `not_found`. A `key`
  outside the server's key grammar (1 to 128 characters of `[A-Za-z0-9._:-]`, not only
  dots) is refused before sending, `invalid_request`, so it spends no report budget.
- **`from`** reports a document in another app's collection through a declared import,
  with that import's refusals (`storageImportRefusal`); `{ from: undefined }` is refused
  before sending rather than reporting in this app's own collection.
- **Older hosts.** civitai.com serves the report API behind a per-app flag. A host that
  does not serve it rejects with the LOCAL code `report_unavailable` (404): the flag off
  (the route's exact `404 not_found` "no such route") or no such page (a 404 without the
  storage envelope). Any other 404 surfaces as it is.
- **This is the only way to report.** `collection().mark` was removed in 0.33 with the
  other marks, `report` included. (civitai.com still answers `PUT …/:key/marks/report`, but
  only for apps already built on SDKs before 0.30.)

### Another app's collections: imports

An app can reach a viewer's data in ANOTHER app — a fork reading and writing its
parent's — by declaring the import in its manifest and passing `from` (the source
app's blockId). This needs civitai.com to serve imports (civitai/civitai#7494); until it
does, every call with a `from` is refused 400 `invalid_request` (`unknown query parameter
from`).

```json
"scopes": ["apps:storage", "apps:storage:import"],
"scopeJustifications": { "apps:storage:import": "Reads and edits your notes from the app this one was forked from." },
"storage": {
  "imports": [{ "from": "parent-app", "collections": ["notes", "board"], "access": "readwrite" }]
}
```

```ts
import { storageImportRefusal } from '@civitai/sdk';

const parentNotes = app.storage.collection<{ text: string }>('notes', { from: 'parent-app' });

try {
  const page = await parentNotes.list({ limit: 20 });
  await parentNotes.put('n1', { text: 'edited from the fork' });
} catch (error) {
  const refusal = storageImportRefusal(error);
  if (refusal?.kind === 'import_consent') {
    // Re-mint first: a token that already carries the scope may not cover this version's import.
    await app.getToken({ fresh: true });
    if (await app.requestGrants(['apps:storage:import'])) {
      await parentNotes.put('n1', { text: 'edited from the fork' }); // retry once
    }
  } else if (refusal?.kind === 'source_publish_consent') {
    // The client already asked the host for it and the viewer did not allow it (or this
    // host cannot ask). Ask again only on the viewer's own action, never in a loop.
    showMessage(`Publishing in ${refusal.from} needs your permission there.`);
  } else {
    throw error;
  }
}
```

- **Every call carries `?from=<blockId>`**: `get`, `getMany`, `put`, `create`,
  `delete`, `list` and the `…Mine` calls, with the same
  path, body and reply as without it. `collection(name)` without `from` is this app's
  own collection, even when it has the same name. `info()` takes no `from` — a source
  app's limits and usage cannot be read through an import — and a `from` passed to it
  (or a `from` key that is not a string, such as `{ from: undefined }`) is refused
  before sending, `invalid_request`, rather than quietly reaching this app's own data.
- **The call runs in the source app, as the viewer.** A private collection holds the
  viewer's own documents there; a shared one reads as the source shows it; writes follow
  the source collection's write policy and `schema`; usage counts against the source's
  ceilings. Each call is also charged to THIS app's read rate limit first.
- **Consent is per viewer, per source.** The viewer grants `apps:storage:import` through
  the host's prompt (which lists what this app reads, and changes, in each source app)
  and can remove it under Apps → Permissions; a new version that imports more is prompted
  for again.
- **Publishing in the source is the source's permission, and the client asks for it.**
  A create, put or report in one of the source's SHARED collections also
  needs the viewer's `apps:storage:publish` grant IN THE SOURCE APP (the import grant is
  not it, and neither is this app's own `apps:storage:publish`). When the source refuses
  for want of it, `app.storage` asks the host by itself —
  `REQUEST_CONSENT { scopes: ['apps:storage:publish'], from }`, which opens "<this app>
  needs permission in <source>" — and on the next token refresh the host PUSHES
  (`TOKEN_REFRESH`) sends the same call ONCE more. The token's scopes do not change (the
  grant is recorded for the source, which can then publish as the viewer too, and the
  viewer revokes it from the source's card under Apps → Permissions), so that push is
  the only signal — and it is not proof: the host also pushes its routine re-mint, and
  "Not now" sends nothing, so a re-mint while the prompt is open costs one retry that the
  source refuses again. The retried write's result is the authority. "Not now" (no push
  within 60 s) and a `CONSENT_UNAVAILABLE` surface the first `source_publish_consent`
  refusal; a refused retry surfaces ITS refusal, and nothing is asked or retried again.
  A `TOKEN_REFRESH_RESPONSE` to a `getToken({ fresh: true })` never counts. Only the app
  page (`/apps/run/<slug>`) prompts; every other host refuses at once. A delete, and any
  write to a private source collection, never needs it. To ask yourself:
  `app.requestGrants(['apps:storage:publish'], { from })` — it resolves `true` on that
  push (the same caveat: check the write you retry), `false` on `CONSENT_UNAVAILABLE` or
  after 60 s.
- **Refusals** — `storageImportRefusal(error)` reads each one, typed: `import_consent`
  (403 `consent_required`, `details: { scope: 'apps:storage:import', from }`),
  `source_publish_consent` (403 `consent_required`,
  `details: { scope: 'apps:storage:publish', from }`), `read_only` (403 `write_policy`,
  `reason: 'import_read_only'`: the import's `access` is `read`), `not_declared` (403
  `import_not_declared`, `details: { from, collection }`), `not_exportable` (403, the
  source set `exportable: false` on it), `source_collection_not_declared` (404
  `collection_not_declared` with a `from`), and `not_eligible` (403 with
  `details.reason` `import_dev_token`, `import_hub_token`, `import_in_review`,
  `import_namespace`, `source_not_approved` or `import_source_rating` — every reason the
  server's import check gives today). The reason type is open-ended: a reason a newer
  server adds, on a call through an import, is returned as it is, so keep a `default`
  branch. It returns `null` for every other error, including the same codes on this
  app's own collections and the `not_eligible` reasons about this app or viewer
  themselves (`app_not_approved`, `account_too_new`, …).
- **Only an ordinary block token imports.** A dev token, a hub OAuth bearer and a review
  reach no other app. So in a [dev-tunnel preview](#in-a-dev-tunnel-preview-local-to-the-tab)
  an import is refused locally with the server's own answer to a dev token,
  `not_eligible` / `import_dev_token` (403, nothing sent), while this app's own
  collections keep working in the tab. To exercise a fork reading its parent, use
  [the fake](#a-fake-document-store) with `sources`.

### Extending another app's records: `extended()`

An EXTENSION adds this app's fields to another app's records without writing that app's
collection. It is a private collection of this app whose manifest entry declares
`extends: { from, collection }`, covered by a `read` import of that collection. The
document under key `k` here extends the base app's document under key `k`, read as the same
viewer. `app.storage.extended()` reads the two together. The merge runs in this client; the
server stores each half where it always has.

```ts
import { storageImportRefusal } from '@civitai/sdk';

type Entry = { title: string };
type Notes = { rating: number };
const notes = app.storage.extended<Entry, Notes>('notes');

const one = await notes.get('k1'); // null when the BASE has no k1
// one.data = { ...one.extension?.data, ...one.base.data }; one.extension is null when there is none

await notes.putExtension('k1', { rating: 4 }); // writes this app's `notes` only

const page = await notes.list({ limit: 25 }); // the base drives: its query, sort and cursor
const rated = await notes.list({ drive: 'extension', where: { rating: 4 } }); // this app's indexes drive

try {
  await notes.list();
} catch (error) {
  const refusal = storageImportRefusal(error); // consent withdrawn, base app unapproved, …
}
```

- **Precedence:** the base wins a field both carry. The platform refuses such a collision
  at submit, but the base app can add the field later, and its data is never masked by
  another app's. `base` and `extension` are always the two raw documents.
- **Paging:** a base-driven page is the base's own page; a missing extension is
  `extension: null` and never shifts a page. An extension-driven page drops documents
  whose base is gone or unreadable, so it can be short, or empty, while `nextCursor` still
  leads on: follow it until it is `null`.
- **Orphans:** an extension whose base is gone or unreadable is hidden from every merged
  read, still counts against this app's quota, and stays until this app deletes it; a delete
  in the base app never writes here. `notes.orphans({ limit, cursor })` lists them (pages can
  be short), and `notes.deleteExtension(key)` removes one. "Unreadable" includes a base
  document a moderator has hidden: it reads as missing, exactly as a deleted one does, and
  may come back. So never bulk-delete what `orphans()` lists; delete one only on the
  viewer's own action. A refused import rejects `orphans()`, rather than listing every
  document as an orphan.
- **Refusals:** every base read goes through the import, so it gets an import's refusals,
  which `storageImportRefusal` types. `collection('notes')` still reads this app's own
  documents.
- **The info gate:** the first call on a handle reads `app.storage.info()` once. It rejects
  `collection_not_declared` (404) when `info` does not list the collection,
  `extensions_not_supported` (404, never retried) when it lists it without `extends`
  (a civitai.com that serves no extensions, or has switched them off), and
  `sign_in_required` (401, `details.reason: 'extension_sign_in_required'`) for a signed-out
  viewer, who has no extension documents. A failed `info` is asked again on the next call.
- A filter on both sides at once is not supported: one side drives.

### In a dev-tunnel preview: local to the tab

A dev-tunnel preview (`civitai app dev-tunnel`, the App Assistant's live
preview) has **no server-side storage**: an app that is not approved has no storage
namespace, and unreviewed code must not write into a published app's data. So when
the host marks the frame `storageMode: 'local-preview'` in `BLOCK_INIT`,
`initialize()` serves `app.storage.collection(name)` and `app.storage.info()` from an
**in-memory store in this tab** — [`createFakeStorage`](#a-fake-document-store), the
real client over a seam that enforces the server's rules — and sends **no request**
to `blocks/storage/*`. Your code does not change; show a badge so nobody mistakes the
data for real:

```ts
if (app.storage.mode === 'local-preview') {
  showBadge('Preview data is local to this tab');
}
```

- **Your LOCAL manifest decides the collections**, not the server's copy:
  `blockManifestPlugin()` from `@civitai/app-sdk/vite` hands its `scopes` and
  `storage` to the page on the dev server (never in a build); that is the only way
  the manifest reaches the SDK. It does so from the `@civitai/app-sdk` release that
  includes this change (the one whose CHANGELOG entry reads "`blockManifestPlugin()`
  exposes the manifest's `scopes` and `storage` to `@civitai/sdk` on the dev server
  only"); a `^0.x` range never moves to a newer minor, so raise that pin by hand.
  Not every scaffold registers the plugin (the CLI's `page-money` template does
  not); add it there. Without it, every document-store call rejects
  `local_preview_no_manifest` (a `StorageError`, status 404, sent nowhere); a
  declaration the local store cannot serve rejects `local_preview_invalid_manifest`
  (also 404), and a local store that failed to load rejects
  `local_preview_unavailable` (also 404; reload the preview). None is a status this
  SDK treats as retryable, and none falls back to the real routes.
- **Model-version ownership is not checked locally.** A collection's
  `ownedModelVersions` fields accept any well-formed model version id in a preview;
  the server checks that the writer owns it. A malformed value is still refused.
- **One viewer, one tab, gone on reload.** It cannot show other people's entries,
  other viewers' votes, the minimum-trust gate on shared writes, or moderation of real
  content.
- **Viewer-keyed collections and reports work in the tab.** `getMine`/`putMine`/
  `deleteMine` keep one document per (parent and) viewer, every switch is open (as in any
  development namespace), and `app.moderation.report` files against the tab's documents.
- **No imports.** `collection(name, { from })` (and a report with `from`) is refused locally with the server's own
  answer to a dev token, 403 `not_eligible` (`import_dev_token`); nothing is sent. Test
  a fork reading its parent with [the fake's `sources`](#a-fake-document-store).
- **Only on the host's signal.** `app.storage.mode` is latched when `initialize()`
  resolves, and never inferred from the token: a published app whose manifest forgot
  `apps:storage` holds a token that looks the same, and keeps getting the real
  route's `insufficient_scope`. That refusal's message says what to do —
  declare `apps:storage` under `scopes`; it is granted once the app is approved — and
  that in a preview this SDK would have kept the data locally had the host marked the
  frame.

### The legacy key/value stores

`app.storage.get`/`set`/`delete`/`list`/`getQuota` and `app.sharedStorage` were removed in
0.33. civitai.com shut both stores down on 2026-11-10 (their routes answer `410`
`legacy_store_removed`), and nothing is copied from them into collections. Moving an app
off them: https://developer.civitai.com/apps/guide/storage#moving-from-the-legacy-stores.

## Store sub-listings

`app.subListings` publishes an item a viewer made in your app — a document they
authored in a `shared` [document-storage](#document-storage) collection whose
`write` is `own` or `anyone` — as its **own App Store card**,
under the viewer's name, badged "in ‹your app›". Three methods over
`/api/v1/blocks/sub-listings/*`: `upsert`, `withdraw`, `mine`.

```ts
import { SubListingError } from '@civitai/sdk';

try {
  const { id, status, pendingEdit } = await app.subListings.upsert({
    itemKey: 'preset-7f3a',   // the key of a document the viewer authored
    title: 'Moody film portraits',
    subPath: 'p/preset-7f3a', // opens /apps/run/<your-app-slug>/p/preset-7f3a
    tagline: null,            // a left-out optional is CLEARED: re-send what you want to keep
  });
} catch (error) {
  if (error instanceof SubListingError && error.code === 'insufficient_scope') {
    // dev-token, dev-tunnel and review sessions never carry the scope: hide the control
  } else throw error;
}

const { withdrawn } = await app.subListings.withdraw('preset-7f3a');
const { items } = await app.subListings.mine(); // oldest first, with review status
```

- **`itemKey` is the document's key, not its collection**, at most 64
  characters. The server looks it up in every `shared` `own`/`anyone` collection
  your approved manifest declares, in the production namespace only (a dev or
  review document never resolves), so the key must be unique across those
  collections: one held by two of them reads as not found (`item_not_found`), as
  does a hidden or missing document, and a document someone else authored is
  `not_your_item`. Deleting the document withdraws its card; a moderator hiding
  it hides the card. An app whose approved manifest declares no such collection
  is still on the removed [legacy shared storage](#the-legacy-keyvalue-stores): its
  keys resolve old shared-storage rows, which can no longer be created.
- **`upsert` replaces the whole item, it does not patch it.** An optional that is
  `null` or `undefined` is left out of the request, and the server stores a
  left-out optional as empty — so an edit that sends only `title` clears the
  item's tagline and image and resets its rating to the app's. Re-send every
  field you want to keep.
- **The server body is strict** — an unknown key is `400 invalid_body` — so the
  client sends only `itemKey`, `title`, `subPath`, `tagline`, `imageId` and
  `contentRating`, whatever else the object you pass carries. Every other rule (lengths, the `subPath` shape, the rating floor, the image
  checks) is the server's and comes back as a refusal.
- **A refusal is a `SubListingError`** — an `ApiError` with a typed `code`
  (`not_enabled`, `untrusted`, `item_not_found`, `not_your_item`, `text_rejected`,
  `image_not_public`, `image_not_yours`, `rating_too_loose`, `rate_limited`,
  `author_cap`, `conflict`, `unavailable`, …). Branch on `code`; the message is a
  server sentence, not UI copy. A refusal with no `code` stays a plain `ApiError`.
  A `429`'s `Retry-After` header is not exposed.
- **Every item waits for a moderator.** `status` is `pending`, `approved`,
  `hidden` or `withdrawn`; an `upsert` answered `hidden` changed nothing, and the
  app cannot lift it. Editing an approved item stages the edit
  (`pendingEdit: true`) while the card keeps serving the approved version.
- `withdraw` answering `withdrawn: false` is a success: nothing of the viewer's was
  active under that key, or a moderator has hidden it.

🔴 It needs the scope `apps:store:items:write` in the manifest (with a
`scopeJustifications` entry), and that scope is consent-exempt, refused to an
anonymous viewer, and **never minted for dev-token, dev-tunnel or review
sessions** — so these calls only succeed from an approved version of your app,
and Civitai must also enable your app for sub-listings (`not_enabled` until then).
Build the publish path to degrade quietly.

## Multi-step workflows

`app.workflows` is how a **block** generates. It goes through the host's
`/api/v1/blocks/workflows/*` routes, so the host prices the work, holds it to
the viewer's and the app's budgets, tags it as this app's and submits it — the
block never calls the orchestrator. It needs the block token the host mints and
the `ai:write:budgeted` scope in the manifest.

> **These routes take the block token only.** A block that declares
> `auth: "oauth"` and is handed an OAuth access token is answered `401` on every
> call here, and the `ApiError` message says so. Such a block generates through
> [`app.orchestration`](#the-orchestrator) instead, as its own principal and
> without the controls above; a block that wants `app.workflows` does not
> declare `auth: "oauth"`. `initialize({ token })` is given no token kind, so
> there the `401` arrives unexplained.

A `kind: 'workflow'` body runs several steps as **one** workflow, and a later
step can consume an earlier step's result through a `{ $ref, path }` reference:

```ts
import { estimatedCost, initialize, type WorkflowBody } from '@civitai/sdk';

const app = await initialize();

const body: WorkflowBody = {
  kind: 'workflow',
  arguments: { prompt: 'a lighthouse at dusk' },
  steps: [
    {
      name: 'draw',
      $type: 'imageGen',
      input: {
        engine: 'google',
        model: 'nano-banana-2',
        prompt: { $ref: '$arguments', path: 'prompt' },
      },
      suppressOutput: true, // an intermediate: its output is not surfaced
    },
    {
      name: 'cutout',
      $type: 'imageBackgroundRemoval',
      input: { image: { $ref: 'draw', path: 'output.images[0].url' } },
    },
  ],
};

// 1. Price it. Nothing is charged or reserved.
const estimate = await app.workflows.estimate(body);
// A priced estimate is not 'succeeded' ('pending' in practice): read the price, not the status.
const price = estimatedCost(estimate);
if (price === null) {
  // A refusal RESOLVES — see below.
  throw new Error(estimate.error ?? 'This workflow could not be priced.');
}
if (!(await confirmSpend(price))) throw new Error('Not confirmed.');

// 2. Run it. One key per press of the button, reused on every retry.
const idempotencyKey = crypto.randomUUID();
const submitted = await app.workflows.submit(body, { idempotencyKey });
if (submitted.status === 'failed') {
  throw new Error(submitted.error ?? 'This workflow failed.');
}

// 3. Follow it to a final status.
const done = await app.workflows.wait(submitted.workflowId);
if (done.status === 'succeeded') render(done.imageUrls);

// The viewer approves the spend in the app's own UI: an inline row with the
// price and two buttons, resolved by their press. Never window.confirm (below).
// Keep Generate disabled while it is open, or a second press opens a second
// row and can submit twice.
function confirmSpend(price: number): Promise<boolean> {
  const row = document.createElement('div');
  const spend = document.createElement('button');
  spend.textContent = `Spend ${price} Buzz`;
  const cancel = document.createElement('button');
  cancel.textContent = 'Cancel';
  row.append(spend, cancel);
  document.body.append(row); // in practice, next to your Generate button
  return new Promise((resolve) => {
    const answer = (ok: boolean) => () => {
      row.remove();
      resolve(ok);
    };
    spend.addEventListener('click', answer(true), { once: true });
    cancel.addEventListener('click', answer(false), { once: true });
  });
}
```

> **Native dialogs don't work in a block frame.** A block frame gets only the
> sandbox tokens its manifest declares and review allows, and the unverified
> tier allows only `allow-scripts allow-forms`. Without `allow-modals`,
> `window.confirm`, `alert` and `prompt` (and `print`) return at once without
> showing anything: `confirm` returns `false` and `prompt` returns `null`. A spend confirmed with `window.confirm` reads
> every answer as "no" and never runs. Confirm in the app's own UI, as
> `confirmSpend` above does, and show notices as text next to the action.

Every body kind the host accepts goes through the same seven calls — a single
`textToImage` generation is `{ kind: 'textToImage', … }` in place of the body
above. The body and reply types (`WorkflowBody`, `WorkflowBodyWorkflow`,
`WorkflowStepRef`, `WithWorkflowStepRefs`, `BlockWorkflowSnapshot`, …) are
exported from `@civitai/sdk`; no other package is needed to write one.

A `kind: 'training'` body, and a step body carrying a `quoteId`, also need a
quote the viewer has confirmed in the host's own dialog before they are
submitted. `app.workflows` has no call for that confirmation step.

| Call | Does |
|---|---|
| `estimate(body)` | Prices the body. `estimatedCost(snapshot)` is the price in whole Buzz, or `null` when there is none |
| `submit(body, { idempotencyKey })` | Runs it, spending the viewer's Buzz |
| `get(workflowId)` | The workflow as it stands now. A read the host could not serve (rate-limited) comes back as `{ workflowId, status: 'processing', throttled: true }`: check `throttled` before rendering it |
| `watch(workflowId)` | An async iterator: the workflow now, then each time it changes, until a final status. A `throttled: true` reply is not an update: it is never yielded and does not end the watch, which reads again |
| `wait(workflowId)` | The last value of `watch` — the final snapshot, whichever status it is (never a throttled reply) |
| `cancel(workflowId)` | Stops it on the orchestrator and resolves the workflow as it now stands |
| `list({ cursor?, limit? })` | A page of the workflows this app ran for this viewer, as `{ workflows, cursor }` |

**Restricted outputs.** A snapshot's `outputs` (and each `list` row's) has every
available output in order. An entry is `{ url, nsfwLevel? }`,
`{ restricted: true, reason: 'pool' | 'ceiling' | 'unrated' }`, `{ pending: true }`
(not rated yet; the snapshot carries `ratingPending: true`) or `{ blocked: true }`,
and only the first has a url. Show a locked state for the others and do not try to
fetch them. They are not in `imageUrls` or a row's `images`, which are therefore not
for indexing: `imageIndexes` are positions in `outputs`, and naming a restricted one
is refused with `output N is restricted`. `watch` / `wait` keep reading for up to two
minutes after a final status while `ratingPending` is set. The types are
`BlockWorkflowOutput`, `BlockWorkflowAvailableOutput`, `BlockWorkflowRestrictedOutput`,
`BlockWorkflowPendingOutput` and `BlockWorkflowBlockedOutput`.

### A refusal is an answer, not a throw

When the host declines to price or run a body it answers **`200` with a
snapshot whose `status` is `'failed'`**. Every call above *resolves* with it, so
branch on the snapshot rather than wrapping the call in `try`:

```ts
const estimate = await app.workflows.estimate(body);
if (estimatedCost(estimate) === null) {
  estimate.error; // a sentence for the viewer, e.g. which step is at fault
  estimate.errorCode; // a stable code to branch on, when the refusal defines one
}
```

`estimatedCost` is the check to use: the price when the estimate has one, else
`null`. An estimate is priced when its `status` is not `'failed'` and it carries
a numeric `cost.total`. 🔴 **Do not require `'succeeded'`**: nothing runs on an
estimate, so a priced one comes back with a status that has not finished
(`'pending'` in practice), and a check for `'succeeded'` treats every price as
missing. `0` is a price.

Three things follow from that shape:

- **A refused estimate has no `cost`.** An estimate the host could not price
  does not predict a refused submit: the same body can still be submitted, and
  is then reserved at the app's per-generation budget for each step.
- **A `failed` snapshot from `submit` is one of two things, told apart by
  `workflowId`.** The placeholder id `'failed'` means the host refused *this
  request* before submitting it; a budget or spending-cap refusal carries the
  `cost.total` it would not charge. On the first attempt for a press, that
  means nothing was charged. It says nothing about an earlier attempt for the
  same press that ended unknown (below). A real id means a run was created and
  came back failed, and Buzz may have been spent.
- **A `failed` workflow from `wait` can still have `cost` and `imageUrls`.**
  Steps that finished before the failing one stay charged and keep their output.

The estimate is an estimate, not a ceiling: when a step's input references an
earlier step, the orchestrator re-prices it once that value is known.

What *does* reject is an `ApiError` with the HTTP `status`, a `CivitaiError`
when a `2xx` carried no snapshot, or whatever `fetch` threw when no answer
arrived. A `400` is a body or key the host cannot parse; a `403` on `get` or
`cancel` is a workflow that is not this viewer's or not this app's.

🔴 **For `submit`, a rejection does not mean "not started".** Read the next two
sections before writing its `catch`.

### When a submit rejects: the outcome is unknown

A rejected `submit` has **not** told you the run does not exist. The host
checks the request (its shape, the token, the scope, the budget on the token)
before it submits anything, and a rejection from one of those checks is a plain
refusal — but the same status codes can also come back after the orchestrator
was called, and nothing in the reply says which it was. So treat every rejected
`submit` as unknown. Three cases are worth knowing by name:

- **A `5xx`.** The host answers with a server error both when nothing was
  started and when its call to the orchestrator failed after the orchestrator
  may already have created the run. On that second path the host undoes its
  own budget reservations and forgets the key, so nothing on the host side
  records the run — but a workflow may exist.
- **A `409`.** The host answers `409` while an earlier submit with the same key
  is still in flight (or its record was lost). The earlier attempt may yet
  succeed.
- **No answer at all** — a dropped connection, a timeout, an aborted request.

Do **one of two things, and never mint a new key for that press**:

1. **Retry `submit` with the same `idempotencyKey`.** Except for the two body
   kinds named below, the host derives the run's identity on the orchestrator
   from the key, so that a repeat can be matched to a run the first attempt
   created. A new key cannot be matched to anything. After a `409`, wait before
   retrying: the first attempt is still running. A request the host cannot
   parse simply answers `400` again.
2. **Or look for the run** with `app.workflows.list()` before treating the
   press as failed.

🔴 **For a `kind: 'training'` body and a step body carrying a `quoteId`, the
key is not the run's identity.** The host does not use the client key on those
two; the run is identified by the confirmed quote (a step) or by the training
run itself. So after an unknown outcome on one of these, check
`app.workflows.list()` **before** asking the viewer to confirm another quote.

What this client can promise stops there. Matching a repeated key to an
existing run is done by the host and the orchestrator, not here; it is not
guaranteed to match, and the host remembers a key only for a limited time.
`list()` does not settle it either: a listed workflow carries no idempotency
key, so it cannot be tied to a press for certain, and a run missing from it is
not proof that nothing ran.

```ts
import { ApiError, SubmissionUnconfirmedError } from '@civitai/sdk';

// One key for this press. It outlives the call: a retry reuses it.
const idempotencyKey = crypto.randomUUID();
// Has any attempt for this press ended without a known outcome?
let outcomeUnknown = false;

async function submitOnce() {
  try {
    const submitted = await app.workflows.submit(body, { idempotencyKey });
    if (submitted.status !== 'failed') {
      track(submitted.workflowId); // started: follow it with wait()
    } else if (submitted.workflowId !== 'failed') {
      showMessage('This run failed. Check your history before trying again.');
    } else if (outcomeUnknown) {
      // THIS attempt was refused, but an earlier one may have started a run.
      const { workflows } = await app.workflows.list(); // look for it first
      showMessage('We could not confirm this started. Check your history.');
    } else {
      showMessage('This could not start. Nothing was charged.'); // first attempt only
    }
  } catch (error) {
    outcomeUnknown = true;
    if (error instanceof SubmissionUnconfirmedError) {
      // The run MAY be running and MAY have been charged. Do not resubmit.
      showMessage('We could not confirm this run. It may still be running.');
      const { workflows } = await app.workflows.list(); // look for it
    } else {
      // An ApiError (a 5xx, a 409, …) or no answer: UNKNOWN. Keep
      // `idempotencyKey`; the retry button calls submitOnce() again with the
      // SAME key. Never a fresh key, and never "failed, nothing charged".
      console.error(error instanceof ApiError ? error.status : error);
      showRetry('We could not confirm this started.', submitOnce);
    }
  }
}
```

### When a submit could not be confirmed

One reply is neither a refusal nor a failed request. For a run the viewer
confirmed a quote for — a `kind: 'training'` body, or a step body carrying a
`quoteId` — the host can end up not knowing whether the run was created. It
then answers with a refusal-shaped snapshot and a `submissionUnconfirmed` flag
beside it, and `submit` **rejects** with `SubmissionUnconfirmedError` rather
than hand back a snapshot that reads as "not started". The example above
handles it.

Here the host has **kept** the budget it reserved for the run, so this is not
one to retry as a reflex: a second submit reserves that budget again and may
start a second run. Do not tell the viewer nothing was spent. Look for the run
with `app.workflows.list()` first. `error.snapshot`, when
the host sent one, carries the `cost.total` that was reserved; its `workflowId`
is a placeholder, not something to poll. `snapshot.error` on any reply is
server text — log it and show your own copy.

### Paid jobs: price, finishing, retries

- **Price.** Show the estimate's `cost.total` (`estimatedCost(estimate)`) as the
  price; it is a quote, not a guaranteed maximum. `maxBuzz` on a
  `kind: 'step'` body is the least the host reserves, not a maximum: the host
  reserves `max(maxBuzz, quote)`, so a job can be charged well above it. Never
  show it as "up to N Buzz" or rely on it to cap spend. Because `cost.total` is
  that reservation, a pass-through, registered-`step` or `workflow` estimate also
  carries `cost.quoted`: the orchestrator's quote without the app fee (`null`
  when unquoted, absent from an older host). When it is a number, show
  `quoted + (authorFee ?? 0)` as the price. The limit is the app's
  per-generation budget (`page.buzzBudgetPerGen`): an estimate over it carries
  `overBudget: true` and its submit comes back `failed` — unless the estimate
  carries a `stepQuote`, a fixed price the viewer can confirm to run one job
  above the budget. A missing `overBudget` is not a promise the job fits.
- **Finishing.** A finished job whose output waits for its rating can read
  `'processing'` for a few minutes, with `ratingPending: true` on its
  snapshot. Until the status is final, show "Finishing…" — not an error, not a
  retry — keep the button that started it disabled, and never submit it again.
  Once it is final, show any output still `{ pending: true }` as being checked
  and enable the button again.
- **Retries.** One `idempotencyKey` per thing the viewer asked for, reused on
  every retry of it ([below](#the-idempotency-key)). When the app loads, look
  for a job still running or just finished with `app.workflows.list()` before
  offering to submit again.

### The idempotency key

`submit` spends Buzz, so it requires an `idempotencyKey` and refuses to send
without one. The key is what lets the host recognise a submit that was sent
twice — a retry after a dropped connection, a double press — as one request
(for a `kind: 'training'` body or a step with a `quoteId`, see the note above:
there the key is not the run's identity).

- Mint it **once per thing the viewer asked for**, keep it until that press has
  a known outcome, and reuse it on every retry. A key minted inside the retry
  loop, or a fresh key for "try again" after an error, protects nothing: to the
  host that is a new generation.
- Letters, digits, `_` and `-`, 1 to 64 characters, **no colons**.
  `crypto.randomUUID()` fits. The host answers `400` for anything else, and this
  client sends the key exactly as given.
- `submit` does not retry a failed request. (Like every call here it re-sends
  once after refreshing an expired token, which the host had refused unread.)
  After a `5xx`, a `409` or no answer the workflow may or may not exist: see
  [When a submit rejects](#when-a-submit-rejects-the-outcome-is-unknown).

Step limits, the reference rules and every `errorCode` are in the
[workflows guide](https://developer.civitai.com/apps/guide/workflows).

`app.orchestration`, next, is a different client for a different caller: it
reaches the orchestrator directly with an OAuth access token and applies none of
the controls above, which is why it refuses a block token outright.

## The orchestrator

Steps are typed by `$type`: `input` is checked against that step's own input,
and narrowing a returned step on `$type` types its `output`. A step input field
fed by an earlier step takes a `{ $ref, path }` reference. The unions are
`@civitai/orchestration-client`'s own, so a step type the orchestrator gains
arrives with a client update and no code here.

An output is listed before it exists — check `available` before showing it.

```ts
for await (const workflow of app.orchestration.watchWorkflow(id)) {
  render(workflow); // now, then each time it changes, until a final status
}
```

`watchWorkflow` reads the workflow, then holds each further read open on the
orchestrator until something changes (`?until=change`), and yields only when
it did. `waitForWorkflow` is its last value — a failed workflow resolves, it
does not throw. Both wait out a brief outage and give up on a refusal; break out
of the loop or pass a `signal` to stop.

> An orchestrator without `until=change` holds each read until the workflow
> finishes or 20s pass, so mid-run progress arrives up to 20s late.

[`examples/generate.ts`](./examples/generate.ts) runs all of it from a server:
`pnpm build && CIVITAI_TOKEN=… node examples/generate.ts [modelVersionId] [prompt]`,
with `ORCHESTRATION_URL` / `CIVITAI_SITE_URL` to point it at a local stack.

## Grants

Scopes are typed (`Scope`, and the list as `SCOPES`), so a misspelt scope fails
to compile rather than being quietly refused.

In a block, `requestGrants` opens the host's consent dialog and resolves once
the re-minted token carries the scopes. A viewer who closes the dialog sends
nothing, so pass a `signal` to bound the wait. Given a token, `requestGrants`
is yours to supply — typically re-running your OAuth authorize flow with the
wider scope — and refuses without one.

## The host

| Call | What the host does |
|---|---|
| `resize(height)` | Resizes the frame, clamped to the manifest |
| `autoResize(element?)` | Keeps the frame as tall as the body (or `element`); returns a stop function |
| `reportError(message, { fatal })` | `fatal` swaps the block for the host's fallback |
| `navigate(path, { scope, target })` | Deep-links within this app's own sub-paths; `scope: 'site'` asks to leave the app for a civitai.com page instead. `scope` defaults to `'app'` |
| `onVisibilityChange(handler)` | Reports the page hiding and returning |
| `requestSignIn({ returnUrl })` | Starts sign-in; the block re-initialises signed in |
| `track(eventName, properties)` | Sends a custom event to your app's analytics, fire-and-forget. Only events and properties declared under `analytics.events` in the manifest are recorded — see *Custom events* below |
| `download({ url, filename })` | Saves to the viewer's device — a sandboxed frame cannot |
| `openResourcePicker({ resourceType })` | civitai's own picker; resolves the one pick, or `null` |
| `openBuzzPurchase({ suggestedAmount })` | The purchase flow; resolves `{ purchased }` |
| `openImageUpload()` | The upload modal; resolves a `PendingImage`, or `null` |
| `openImageUpload({ purpose: 'generationSource' })` | The same modal for a private img2img source; resolves `{ url, width, height }` |
| `publishGenerationOutputs({ workflowId, imageIndexes })` | Publishes your own workflow's outputs, behind the host's confirmation; resolves the new image ids |

Host failures reject with a `BridgeError` carrying a `code` (`forbidden`,
`unauthenticated`, `rate-limited`, …). `unauthenticated` includes a viewer whose
session ended (signed out in another tab) — offer `requestSignIn()`. A session
that now belongs to a different account is `forbidden`; its `message` asks the
viewer to reload the page. Timeouts are the host's to set; pass a
`signal` to cancel. `ApiError` and `BridgeError` both extend `CivitaiError`, so
one `catch` can tell a refusal from a bug.

A call refused under a rate limit is `rate-limited`, and its `rateLimit` holds
the host's retry metadata when the host sent it (`RateLimitMeta`: which limit
refused it as `id` and `kind`, when to retry as `retryAfterSeconds` and
`retryAt`, and, for a limit that publishes them, `limit`, `used`, `remaining`
and `resetAt`). Render the wait from it, never from the message:

```ts
try {
  await app.host.publishGenerationOutputs({ workflowId });
} catch (err) {
  if (err instanceof BridgeError && err.rateLimit) showRetryAt(err.rateLimit.retryAt);
  else throw err;
}
```

### Uploading an image

The host owns the upload: it opens its own modal, takes the file through the
viewer's session and hands back what it stored. The frame never sees the bytes.

A **public** image is moderated *after* it is stored, so `openImageUpload()`
resolves as soon as the image exists and the verdict comes from `scan()`:

```ts
const app = await initialize();

const image = await app.host.openImageUpload();
if (image) {
  showTheAuthorTheirOwnPreview(image.url);

  const verdict = await image.scan({ signal: AbortSignal.timeout(600_000) });
  if (verdict.status === 'scanned') publish(verdict.image);
  else if (verdict.status === 'blocked') tellThemWhy(verdict.reason);
  else offerToTryAgain(verdict.message);
}
```

🔴 `scanned` is the only verdict that clears the image for anyone but its
author. `blocked` is the host refusing it; `error` is the host not answering —
neither is a pass, so branch on `scanned`, never on "not blocked". `scan()`
waits as long as the host takes and this package imposes no deadline of its
own, which is why the snippet passes a signal.

A **generation source** is private and unscanned here — the orchestrator scans
it when the workflow runs — so it needs no verdict, and comes back as a url and
the image's real dimensions. A step takes the two separately: `sourceImage` is
the url, and the dimensions are the step's own:

```ts
const app = await initialize();

const source = await app.host.openImageUpload({ purpose: 'generationSource' });
if (source) {
  await app.orchestration.submitWorkflow({
    steps: [
      {
        $type: 'textToImage',
        input: {
          model: 'urn:air:sdxl:checkpoint:civitai:101055@128078',
          prompt: 'the same lighthouse, at dawn',
          cfgScale: 7,
          seed: 1234,
          sourceImage: source.url,
          width: source.width,
          height: source.height,
        },
      },
    ],
  });
}
```

### Publishing a generation

Outputs of a workflow your app ran can become public images, and the host asks
the viewer first. Needs `ai:write:budgeted` — an app trusted to spend their
Buzz on a generation is trusted to publish what it produced.

```ts
const app = await initialize();

const imageIds = await app.host.publishGenerationOutputs(
  { workflowId, imageIndexes: [0, 2] },
  { signal: AbortSignal.timeout(600_000) },
);
```

🔴 **Outputs are named by index, never by url.** The host re-derives that this
viewer and this app own the workflow and resolves the urls itself — a frame
naming its own blob to publish would be a different feature
entirely. Omit `imageIndexes` to publish every output; an unusable list is
refused here rather than sent, because the host reads one it cannot parse as
*publish everything*.

The host holds its confirmation in front of a person, so this waits as long as
they take and nothing here cuts it short — pass a `signal`, as above, for the
bound your app wants. A viewer who declines rejects the call.

⚠ Publishing is best-effort per image: an output that fails is skipped rather
than failing the call, so `imageIds` can be **shorter** than what you selected
and nothing says which index dropped. Compare lengths; do not pair ids to
indexes.

### Custom events

```ts
app.host.track('generate_clicked', { mode: 'txt2img', batch: 4 });
```

🔴 **Only what the manifest declares is recorded.** Declare each event, and each
property it carries, under `analytics.events` in `block.manifest.json`; events
are accepted against the approved manifest:

```json
"analytics": {
  "events": {
    "generate_clicked": {
      "properties": {
        "mode": { "type": "enum", "values": ["txt2img", "img2img"] },
        "batch": { "type": "number" }
      }
    }
  }
}
```

- An undeclared event is counted as dropped; its name and properties are not stored.
- A declared event keeps only its declared properties, each only when the value
  has the declared type. Types are `enum`, `number` and `boolean`; there is no
  free-text string, so a string is kept only when it is one of the enum's values.
- Each mount may send 10 events a second and 500 in all, in bodies of at most
  32 KiB. An event over a limit is dropped in the browser and counted nowhere.
- Fire-and-forget: there is no reply. Owners see aggregates in the app's
  analytics panel, never individual events.

### Errors in a dev or review preview

In a dev session or a moderator's review preview only, `initialize()` forwards
what would otherwise vanish inside the frame: an uncaught error (`window`
`error`), an unhandled promise rejection, and every `console.error` call. Each
goes to the host as a `BLOCK_ERROR` with `fatal: false`, `source` (`'error'`,
`'unhandledrejection'` or `'console'`), `stack` when there is one, and `at`
(epoch ms), so the person or the assistant building the app, or the moderator
reviewing it, can see it.

- A dev session is one the host mounted as a dev-tunnel preview, App Assistant's
  live preview included: the same `BLOCK_INIT` `storageMode: 'local-preview'`
  that switches the document store.
- A review preview is one whose host lists `blockErrors:v1` in
  `BLOCK_INIT.capabilities`. It does not switch the document store.
- A published app's frame carries neither and sends nothing new.
- `console.error` still reaches the console, first and unchanged. Nothing is
  swallowed and no listener cancels the browser's default.
- Before anything leaves the frame, JWT-shaped strings, `Bearer …` credentials
  and the token this frame holds are redacted. Then `message` is cut to 2,000
  characters and `stack` to 4,000.
- At most 20 reports a minute; the same `message` again within 10 s of its last
  report is dropped.
- An error thrown before `initialize()` resolves is not forwarded.

`host.reportError()` is unchanged: it sends `{ message, fatal }` and nothing else.

## Parent origins

Messages are accepted only from an allowlisted parent origin. The allowlist is
read from `VITE_` / `NEXT_PUBLIC_` / `PUBLIC_BLOCK_ALLOWED_PARENT_ORIGINS` at
build time, falling back to the canonical civitai.com origins when there is no
build step. To override at runtime, call `getTransport({ allowedParentOrigins })`
before `initialize()`; options apply on first use only.

Wildcards take the form `https://*.example.com` and match subdomains on a dot
boundary. A port never matches a wildcard — list a ported parent as an exact
entry.

## Testing

`@civitai/sdk/testing` has `createFakeTransport()`: pass it as
`initialize({ transport })` and script the host's answers.

### A fake document store

`createFakeStorage({ manifest })` is an in-memory document store behind the same
`Http` seam the client uses, enforcing the server's rules: scopes and consent, write
policies, the minimum-trust gate, anonymous readers, keys, limits and quotas,
moderation, error codes and statuses. This package runs the platform's own storage
contract against it, so where the contract speaks the fake and the server agree.

```ts
import { createFakeStorage } from '@civitai/sdk/testing';

const fake = createFakeStorage({ manifest, viewer: { username: 'alice' } });
const prefs = fake.storage.collection('prefs'); // the real client, against the fake
await prefs.put('theme', { mode: 'dark' });

const bob = fake.as({ viewer: { username: 'bob', trusted: false } }).storage;
const anon = fake.as({ viewer: null }).storage;
```

**Rate limits are OFF by default**, so your own tests are never throttled. Pass
`enforceRateLimits: true` to apply the server's — the per-minute and per-day windows
for reads, private writes and deletes, and reports, plus the shared write budget —
when you want to test how the app handles `rate_limited` (drive the clock with `now`).

The removed routes answer as civitai.com answers them: the tally `PATCH` is `405`,
`…/counters/:name`, every mark but `report`, `_publish` and `_unpublish` are `404
not_found`, a list naming `markedBy`, `mark` or a `counter:`/`mark:` sort is refused,
and a `write: "none"` collection is read-only.

The report API is OFF by default too, for the same reason (`fake.moderation.report`
rejects `report_unavailable`); pass `reports: true` to serve it. Viewer-keyed
collections are served at `@me` with the server's rules; `viewerKeyedClosed:
['votes']` closes a collection's write switch and `viewerKeysUnconfigured: true` makes
every `@me` call answer 503, so the app's handling of each can be tested. The fake's
derived keys have the server's shape but not its values: never compare a key across the
two.

Where it differs from the server on purpose:

- `PUT …/:key/marks/report`, which civitai.com still answers as a report for apps built
  on SDKs before 0.30, is `404` here like every other mark: no SDK from 0.33 on sends it.
- A declaration using a feature the platform has not shipped — `write: "owner"` or
  `"anyone"`, `kind: "log"`/`maxEntries`, `ttlSeconds`, `dailyWritesPerAuthor` —
  makes `createFakeStorage` throw, naming it, instead of failing per request. It is
  not a manifest validator otherwise; `civitai app validate` is.
- A list `nextCursor` is an opaque token, refused for any other collection, sort or
  filter than the query that issued it. Treat it as opaque against the server too.
- It has no model versions of its own, so a collection's `ownedModelVersions` rule
  checks writes against the viewer's `modelVersions` — the ids that viewer owns,
  none by default (so every id is refused, as the server refuses one that is not
  the writer's):
  `fake.as({ viewer: { username: 'bob', modelVersions: [4317] } })`. It does not
  model the server's ownership lookup failing (a retryable 503
  `service_unavailable`).

**Imports: a fork and its parent in one fake.** `sources` adds other apps by blockId,
each with its own manifest, data, `status` and `consent`; `as({ app })` acts as one of
them, so a test can seed the parent's data the fork then reads through
`collection(name, { from })`. The fake checks what the server checks, in its order:
the manifest's `storage.imports`, `access`, the source's approval, declaration and
`exportable`, `apps:storage:import` on the token, and the viewer's grant
(`importGrants`; by default exactly the manifest's imports, as if every prompt had been
allowed — pass `{}` or a narrower grant to test the prompt). Revoke
`apps:storage:publish` in a source's `consent` to reach the publish-in-source refusal,
and pass `requestGrants` to answer the client's prompt for it: return `true` (Allow —
the fake records the grant in that source and the client's one retry lands) or `false`
("Not now").
A `token: 'dev'` caller is refused every import, as the server refuses a dev token —
which is why a dev-tunnel preview cannot show a fork its parent's data, and this is
where a fork author tests that path instead.

```ts
import { createFakeStorage } from '@civitai/sdk/testing';

const fake = createFakeStorage({
  blockId: 'my-fork',
  manifest: forkManifest, // declares storage.imports from 'parent-app'
  sources: { 'parent-app': { manifest: parentManifest } },
  viewer: { username: 'alice' },
});
await fake.as({ app: 'parent-app' }).storage.collection('notes').put('n1', { text: 'from the parent' });
const doc = await fake.storage.collection('notes', { from: 'parent-app' }).get('n1'); // the parent's document
```

`extensions` is the platform's switch. A manifest's `extends` always gets the server's parser
rules (a private collection without `keyedBy`, covered by a `read` import, at most 4).
- Off (the default): as on civitai.com today, and after a rollback. The collection serves as
  plain private storage, `info()` names no base, and `storage.extended()` refuses
  `extensions_not_supported`.
- `extensions: true`: `info()` lists each extension's base, and `storage.extended()` merges
  over the same store.

The fake does not run the submit-time checks against other apps' approved manifests (base
approved, `exportable`, property collisions, chains, immutability). A dev-tunnel preview
runs with extensions on; its base reads are refused `import_dev_token`, as every import there
is.

`fake.calls` records every request and answer. Options also cover smaller `limits`,
`consent` (revoked scopes, or `'unavailable'`), `appStatus`, `disabled` and a custom
`moderate`; by default the scanner refuses the words in `FAKE_STORAGE_MODERATION`.
That default is the server's enforced moderation. The host picks each app's
moderation mode for shared data, and enforce is not the default there: expect
shadow (scanned after the write) or off, where neither a hit nor a scanner outage
refuses a write. So never rely on a refusal to keep content out of shared data:
a write the fake refuses may land on the server, and other viewers read it. Pass
`moderate: () => null` to test what such an app sees. The fake does not model
moderator hides or the review-preview namespace, and at the `Http` seam there is no
URL resolution — the client refuses the segments a URL would
rewrite (`''`, `.`, `..`) before sending.

### The legacy key/value stores

There is no published fake for app storage, on purpose. The seam is `fetch`, so
pass your own `fetch` to `initialize({ token, fetch })` and the client's URLs,
bodies, statuses and date revival are all real — which a fake replacing the
`storage` client would not be. Two things to get right in one you write:

- **Make the page size small** (2 or 3, not the server's 50). A page that holds
  every fixture is exactly how a caller that never forwards `cursor` passes a
  whole green suite.
- **Put `updatedAt` on the wire as an ISO string**, as `res.json()` does. Hand
  the client a `Date` and its revival becomes unobservable, since
  `new Date(aDate)` is a `Date`.

This SDK's own suite keeps one at
[`test/support/fake-app-storage.ts`](./test/support/fake-app-storage.ts); it is
not exported, because four of the five fleet apps that store per-viewer state
need knobs it does not have (injected latency, prefix-targeted refusals, quota
overrides, a cursor it ignores, a read that never settles). Copy it if it helps.

## Web storage in a block

A published block is framed at its own origin, `https://<blockId>.civit.ai`
(on its run page, at its version path `/v/<sha>/`), where web storage works normally, scoped to
the app
([Frame origin and browser storage](https://developer.civitai.com/apps/guide/concepts#frame-origin)).
Some frames are still at an **opaque origin**: civitai's `intersectSandbox`
withholds `allow-same-origin` from an `unverified` block that declares an
`apps:storage:shared:*` scope, and from the frame a moderator reviews a block
in. There, `localStorage` and `sessionStorage` do not merely come back empty —
*reading the property throws*:

```
SecurityError: Failed to read the 'localStorage' property from 'Window':
The document is sandboxed and lacks the 'allow-same-origin' flag.
```

Guarding your own call sites is not enough, because a dependency that touches
storage while its module body evaluates takes the app down before any of your
code runs — and libraries routinely mislabel the failure as something else.

So the package ships a repair behind its own subpath. Importing
`@civitai/sdk/safe-storage` installs a spec-shaped in-memory `Storage` over any
web-storage global that is present but unusable. It is inert where storage works
and where there is none at all (Node/SSR/workers), and it never replaces a
healthy store.

🔴 **This is not automatic. Add the import yourself, as the first import in your
entry module** — `import '@civitai/sdk'` on its own installs nothing:

```
import '@civitai/sdk/safe-storage'; // side-effect import; keep it FIRST
import 'some-library-that-reads-localStorage';
```

The import *is* the install, so for most blocks that line is the whole of it.
There is nothing to configure. The subpath does export two functions, for the
cases the import alone cannot cover:

- `installSafeStorage(scope?)` — run the repair at a *specific moment* rather
  than at module-evaluation time. The one that matters: immediately before an
  `await import('some-lib')` that reads storage while evaluating. A hoisted
  static import cannot be placed "after" anything, so a dynamic import is the
  case the side-effect line does not solve. Returns which globals it replaced.
- `createMemoryStorage()` — the spec-shaped in-memory `Storage` itself, if you
  want one without touching any global.

Two things about that line:

- **First is the whole point.** ES imports are hoisted and evaluated in order,
  so a storage-touching dependency imported *above* this one still evaluates
  first and nothing can reach it in time. Put it above every other import,
  including your framework's.
- **It is a side-effect-only import, so bundlers must be told to keep it.** The
  package declares a `sideEffects` allowlist naming
  `./dist/safe-storage/index.js` for exactly that reason; `sideEffects: false`
  would license every bundler to drop it. The package root
  (`./dist/index.js`) is deliberately *not* in that allowlist — it is pure
  re-exports and stays fully tree-shakeable.

### Two things "inert where storage works" hides

Both only ever happen at a **real** origin, which is where a published block
now runs — neither can occur in the opaque frames this subpath exists for.

- **It writes a probe key.** Classifying a store means a real round trip, so at
  import each of `localStorage` and `sessionStorage` gets one
  `setItem('__civitai_app_sdk_storage_probe__', '1')` followed immediately by
  `removeItem`. Net contents are unchanged and neither store object is replaced
  — but per the Web Storage spec each write queues a `storage` event in the
  other documents sharing the store, so a cross-tab listener that does not
  filter by key will see spurious events.
- **A FULL store counts as broken.** The write probe cannot tell "quota
  exhausted" from "storage disabled" — a `QuotaExceededError` classifies the
  store as unusable, and the repair swaps in the in-memory fallback, seeded
  first from every entry it could still read. Nothing readable is lost, but the
  store stops persisting: writes after that point are session-scoped and gone
  on reload. At a real origin with a full `localStorage` (a published block's
  included), it is a downgrade from persistent to session-scoped that you opted
  into by importing this subpath.

A block built on `@civitai/app-sdk/blocks` already gets this: that entry imports
its own copy (`@civitai/app-sdk/safe-storage`). A block that has finished porting
to `@civitai/sdk` imports neither, which is why this line exists.

The fallback is session-scoped — nothing survives a reload, which is the honest
semantic at an opaque origin, since there is no origin to persist against. Even
at a real origin browsers may evict it, so treat web storage in a block as a
cache, never a source of truth. The durable
per-viewer store is a `private` [document-storage](#document-storage) collection.

## Checks

- `npm run api` regenerates [`api/public-api.md`](./api/public-api.md) from the
  compiler's own declarations; CI fails when it is stale.
- `npm run check:parity` fails when a message sent here has no handler in the
  host, checked against a committed snapshot of civitai's handler inventory.
  Refresh it with `npm run snapshot:host`.
- `npm run check:layering` keeps `core` free of any domain.
- `src/workflows/types.generated.ts` is a generated copy of the block workflow
  types `@civitai/app-sdk/blocks` defines. The repo's guard suite
  (`pnpm test:guards`) fails when it no longer matches its source; refresh it
  with `npm run gen:workflow-types`.

See [`BREAKING.md`](./BREAKING.md) for what an app gives up moving from
`@civitai/app-sdk` 0.x and `@civitai/blocks-react`.

## License

MIT
