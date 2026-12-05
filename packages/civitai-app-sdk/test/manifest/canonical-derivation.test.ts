/**
 * `defineBlock` is DERIVED from the canonical schema. This suite is the part of
 * that claim a reader can check.
 *
 * WHAT EACH BLOCK BELOW IS WORTH, stated so nobody reads more into it:
 *   - HARNESS CONTROLS. Until both have been watched to work, every result here
 *     is a fact about the harness. The negative control shows `defineBlock` CAN
 *     say no; the positive control shows the Ajv oracle CAN say yes. A suite
 *     whose oracle rejects everything would pass the divergence ledger vacuously.
 *   - THE #330 CLOSING CONDITION. Every shipped `block.manifest.json` is
 *     accepted. This is the assertion the issue names; it fails on all seven at
 *     `9a060f3`.
 *   - NOT-ABOVE-THE-CANONICAL. The regression body. Each fixture is one rule the
 *     PREVIOUS implementation hand-wrote above the canonical; the canonical
 *     accepts it, so `defineBlock` must. These are the cases that go red on the
 *     previous commit.
 *   - DERIVED-NOT-MIRRORED. Rules nobody wrote down here at all, enforced only
 *     because Ajv reads them out of the vendored schema. If the implementation
 *     ever stops compiling the schema, these die.
 *   - INVARIANT GUARDS, labelled. Green before the change as well as after — NOT
 *     regression coverage, and not counted as any.
 */
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import ts from 'typescript';
import { describe, expect, it } from 'vitest';

import { defineBlock, loadCanonicalSchema } from '../../src/manifest/defineBlock.js';
import { BlockManifestError } from '../../src/blocks/manifestError.js';
import { BLOCK_SCOPES, BLOCK_TAGLINE_MAX_LENGTH } from '../../src/blocks/scopes.js';
import type { BlockManifest } from '../../src/blocks/types.js';
import { canonicalAccepts, shippedManifests, valid, without } from './fixtures.js';

/** Every keyword of the collection-schema subset (civitai/civitai#7491), once. */
const COLLECTION_SCHEMA = {
  type: 'object',
  description: 'A saved card.',
  required: ['title'],
  additionalProperties: false,
  properties: {
    title: { type: 'string', minLength: 1, maxLength: 80, pattern: '^[^<>]*$' },
    rating: { type: 'integer', minimum: 1, maximum: 5 },
    tags: { type: 'array', minItems: 0, maxItems: 6, items: { type: ['string', 'null'] } },
    tone: { enum: ['warm', 'cool', 7, null] },
    kind: { const: 'card' },
    scores: { type: 'object', additionalProperties: { type: 'number' } },
  },
};

/** One migration op of each kind (civitai/civitai#7661's worked example, plus #10932's `erase`). */
const MIGRATIONS = [
  { op: 'default', path: '/title', value: 'Untitled' },
  { op: 'rename', from: '/name', to: '/title' },
  { op: 'remove', path: '/legacy' },
  { op: 'erase', path: '/secret' },
  { op: 'acknowledge', path: '/rating', keyword: 'maximum' },
];

/** A manifest whose one private collection `cards` declares `migrations`. */
const migrationsOn = (migrations: unknown) =>
  valid({ storage: { collections: { cards: { visibility: 'private', schema: COLLECTION_SCHEMA, migrations } } } });

/** `n` distinct `remove` ops. */
/** A `hook.sha256`: 64 lowercase hex characters, not all one digit. */
const HOOK_SHA = '0123456789abcdef'.repeat(4);
const removeOps = (n: number) => Array.from({ length: n }, (_, i) => ({ op: 'remove', path: `/f${i}` }));

const accept = (manifest: Record<string, unknown>) =>
  defineBlock({ manifest: manifest as unknown as BlockManifest });

function rejection(manifest: Record<string, unknown>): BlockManifestError {
  try {
    accept(manifest);
  } catch (err) {
    if (err instanceof BlockManifestError) return err;
    throw err;
  }
  throw new Error('expected defineBlock to throw, it did not');
}

describe('harness controls', () => {
  it('NEGATIVE CONTROL: defineBlock can say no (a canonical rule, not a divergence)', () => {
    // `blockId` pattern lives ONLY in the schema — nothing below hand-writes it.
    const err = rejection(valid({ blockId: 'X' }));
    expect(err.field).toBe('blockId');
  });

  it('POSITIVE CONTROL: the Ajv oracle can say yes (a zero here makes the ledger vacuous)', () => {
    expect(canonicalAccepts(valid())).toBe(true);
  });

  it('POSITIVE CONTROL: the Ajv oracle can say no', () => {
    expect(canonicalAccepts(valid({ contentRating: 'nc17' }))).not.toBe(true);
  });
});

describe('#330 closing condition: every shipped block.manifest.json is accepted', () => {
  const shipped = shippedManifests();

  it('found the shipped manifests at all (INVARIANT GUARD — green before this change too)', () => {
    expect(shipped.length).toBeGreaterThanOrEqual(7);
  });

  it.each(shipped.map((m) => [m.label, m] as const))('%s', (_label, { manifest }) => {
    expect(() => defineBlock({ manifest })).not.toThrow();
  });

  it.each(shipped.map((m) => [m.label, m] as const))(
    '%s is accepted by the canonical schema itself',
    (_label, { manifest }) => {
      expect(canonicalAccepts(manifest)).toBe(true);
    },
  );
});

/**
 * Each case: the canonical ACCEPTS it, therefore `defineBlock` must. Every one
 * of them is a rule the previous implementation hand-wrote above the canonical,
 * and every one is red at `9a060f3`.
 */
describe('NOT ABOVE THE CANONICAL: rules the previous implementation invented', () => {
  const cases: Array<[string, Record<string, unknown>]> = [
    // -- deleted in this change -------------------------------------------
    [
      '$schema pointing at a vendored copy (canonical: "ignored by the platform validator")',
      valid({ $schema: './node_modules/@civitai/app-sdk/schemas/app-block/v1.json' }),
    ],
    ['$schema pointing at a v2 preview', valid({ $schema: 'https://civitai.com/schemas/app-block/v2.json' })],
    ['appId absent', without(['appId'])],
    ['appId as a number (not a canonical property at all)', valid({ appId: 137 })],
    ['assets present (not a canonical property; the server ignores it)', valid({ assets: [{ url: 'x' }] })],
    ['targets[].priority non-integer (not a canonical property)', valid({ targets: [{ slotId: 's', priority: 1.5 }] })],
    // -- already relaxed by the previous commit; pinned so they stay relaxed
    ["type: 'embed' is still refused, but type may be omitted", without(['type'])],
    // A manifest must declare a surface (the canonical's top-level `allOf[1].anyOf`):
    // `targets` may go only when `page` comes in its place.
    [
      'targets omitted, page declared (canonical: "Optional for a page app")',
      without(['targets'], { page: { path: '/', title: 'Fixture Block' } }),
    ],
    [
      'page omitted, one target declared (a slot-only app declares its surface by targets)',
      valid({ targets: [{ slotId: 'model.sidebar_top' }] }),
    ],
    ['bugs: an https issue-tracker URL on any host', valid({ bugs: 'https://example.com/support' })],
    ['iframe omitted (canonical declares no required sub-fields on it)', without(['iframe'])],
    ['iframe with only sandbox', valid({ iframe: { sandbox: 'allow-scripts' } })],
    ['iframe.maxHeight null', valid({ iframe: { minHeight: 137, maxHeight: null } })],
    ['minApiVersion omitted', without(['minApiVersion'])],
    ['a 137-character name (the canonical caps nothing)', valid({ name: 'x'.repeat(137) })],
    ['an empty scopes array (the canonical sets no minItems)', valid({ scopes: [] })],
    // -- analytics: a valid declaration is accepted (control for the rejections below)
    [
      'analytics with all three property types',
      valid({
        analytics: {
          events: {
            render_started: { description: 'The user pressed Generate.' },
            render_finished: {
              properties: {
                style: { type: 'enum', values: ['anime', 'photo'] },
                seconds: { type: 'number' },
                upscaled: { type: 'boolean' },
              },
            },
          },
        },
      }),
    ],
    ['analytics as an empty object (`events` is optional)', valid({ analytics: {} })],
    ['analytics with an empty events map', valid({ analytics: { events: {} } })],
    // -- storage: valid declarations are accepted (controls for the rejections below)
    [
      'storage: a private collection with path indexes',
      valid({
        storage: {
          collections: { notes: { visibility: 'private', indexes: { status: 'string', 'meta.round': 'number' } } },
        },
      }),
    ],
    [
      'storage: a shared write:"own" collection with counters, marks and showAuthor',
      valid({
        storage: {
          collections: {
            posts: { visibility: 'shared', write: 'own', counters: ['plays'], marks: ['vote'], showAuthor: true },
          },
        },
      }),
    ],
    [
      'storage: a shared write:"none" collection with one counter',
      valid({ storage: { collections: { tally: { visibility: 'shared', write: 'none', counters: ['plays'] } } } }),
    ],
    [
      'storage: ownedModelVersions on a shared write:"own" collection (1 and 4 pointers)',
      valid({
        storage: {
          collections: {
            one: { visibility: 'shared', write: 'own', ownedModelVersions: ['/modelVersionId'] },
            four: {
              visibility: 'shared',
              write: 'own',
              ownedModelVersions: ['/a', '/workflow/modelVersionId', '/_x/b_2/c/D9', `/${'v'.repeat(64)}`],
            },
          },
        },
      }),
    ],
    // RESERVED features validate offline and are refused only at submit (the
    // canonical says so; KNOWN_GAPS['storage-server-only-rules']). Pinned so a
    // future local rejection of them is a decision, not an accident.
    [
      'storage: a RESERVED log collection with maxEntries (refused at submit, not here)',
      valid({ storage: { collections: { events: { kind: 'log', visibility: 'private', maxEntries: 50 } } } }),
    ],
    // `registry` (civitai/civitai#7931). RED before the re-vendor: an unknown key on
    // the closed collection object. RESERVED, so refused at submit, not here.
    [
      'storage: a RESERVED registry "public" on a shared "own" and a shared "none" collection',
      valid({
        storage: {
          collections: {
            posts: { visibility: 'shared', write: 'own', registry: 'public' },
            tally: { visibility: 'shared', write: 'none', counters: ['plays'], registry: 'public' },
          },
        },
      }),
    ],
    // `hook` (civitai/civitai#7832). RED before the re-vendor: an unknown key on the
    // closed collection object. In a limited rollout, so refused at submit (for an
    // account the platform has not enabled), not here. The canonical
    // allows it on every collection kind; `timeoutMs` at both bounds.
    [
      'storage: a limited-rollout hook on a private, a shared "own" and a shared "none" collection',
      valid({
        storage: {
          collections: {
            notes: { visibility: 'private', hook: { file: 'hooks/notes.mjs', sha256: HOOK_SHA } },
            posts: { visibility: 'shared', write: 'own', hook: { file: 'a_b/c-d/x.y.js', sha256: HOOK_SHA, timeoutMs: 1 } },
            tally: {
              visibility: 'shared',
              write: 'none',
              counters: ['plays'],
              hook: { file: 'tally.js', sha256: HOOK_SHA, timeoutMs: 500 },
            },
          },
        },
      }),
    ],
    // `readHook` (civitai/civitai#11246). RED before the re-vendor: an unknown key on the
    // closed collection object. In a limited rollout, so refused at submit (for an account
    // the platform has not enabled), not here. On a private, a
    // shared "own" and a viewer-keyed collection, beside a write `hook` pinning the same
    // file, and with `indexes`; `timeoutMs` at both bounds.
    [
      'storage: a limited-rollout readHook on a private, a shared "own" and a viewer-keyed collection',
      valid({
        storage: {
          collections: {
            notes: {
              visibility: 'private',
              hook: { file: 'hooks/notes.mjs', sha256: HOOK_SHA },
              readHook: { file: 'hooks/notes.mjs', sha256: HOOK_SHA },
            },
            posts: {
              visibility: 'shared',
              write: 'own',
              indexes: { stars: 'number' },
              readHook: { file: 'a_b/c-d/view.y.js', sha256: HOOK_SHA, timeoutMs: 1 },
            },
            votes: {
              visibility: 'shared',
              write: 'own',
              keyedBy: 'viewer',
              readHook: { file: 'votes-view.js', sha256: HOOK_SHA, timeoutMs: 500 },
            },
          },
        },
      }),
    ],
    // `keyedBy` (viewer-keyed documents). RED before the re-vendor: an unknown key on
    // the closed collection object. Both values, on a shared write:"own" collection,
    // once with `kind` "docs" stated and alongside the fields it may sit beside.
    [
      'storage: keyedBy "viewer" and "parent+viewer" on shared write:"own" collections',
      valid({
        storage: {
          collections: {
            likes: { visibility: 'shared', write: 'own', keyedBy: 'viewer' },
            votes: {
              kind: 'docs',
              visibility: 'shared',
              write: 'own',
              keyedBy: 'parent+viewer',
              showAuthor: true,
              indexes: { choice: 'string' },
              schema: { type: 'object', properties: { choice: { type: 'string', maxLength: 16 } } },
            },
          },
        },
      }),
    ],
    // `extends` (civitai/civitai#10805, an extension of another app's collection). RED
    // before the re-vendor: an unknown key on the closed collection object. On a private
    // collection, once with `kind` "docs" stated, beside the read import that covers it.
    [
      'storage: extends on a private collection, beside the read import of its source',
      valid({
        storage: {
          imports: [{ from: 'ledger-app', collections: ['entries'], access: 'read' }],
          collections: {
            notes: { visibility: 'private', extends: { from: 'ledger-app', collection: 'entries' } },
            ratings: {
              kind: 'docs',
              visibility: 'private',
              extends: { from: 'ledger-app', collection: 'entries' },
              indexes: { stars: 'number' },
            },
          },
        },
      }),
    ],
    // -- storage imports (civitai/civitai#7494). RED before the re-vendor: `storage`
    // was `additionalProperties: false` with `collections` required, `exportable` was
    // an unknown key on a collection, and `apps:storage:import` was not in the scope enum.
    [
      'storage: imports alone (no collections), with the apps:storage:import scope',
      valid({
        scopes: ['apps:storage', 'apps:storage:import'],
        scopeJustifications: { 'apps:storage:import': 'Reads your notes from the app this one was forked from.' },
        storage: { imports: [{ from: 'parent-app', collections: ['notes', 'prefs'], access: 'readwrite' }] },
      }),
    ],
    [
      'storage: collections and imports together; a read import; 8 imports of 16 collections at the bounds',
      valid({
        storage: {
          collections: { notes: { visibility: 'private' } },
          imports: Array.from({ length: 8 }, (_, i) => ({
            from: `src-${i}${'x'.repeat(i === 7 ? 35 : 0)}`,
            collections: Array.from({ length: i === 0 ? 16 : 1 }, (_, j) => `c${j}`),
            access: i % 2 === 0 ? 'read' : 'readwrite',
          })),
        },
      }),
    ],
    [
      'storage: exportable false on a private and a shared collection',
      valid({
        storage: {
          collections: {
            notes: { visibility: 'private', exportable: false },
            posts: { visibility: 'shared', write: 'own', exportable: true },
          },
        },
      }),
    ],
    // A collection `schema` (civitai/civitai#7491). RED before the re-vendor: the
    // collection object is `additionalProperties: false`, so `schema` was an
    // unknown key whatever it held.
    [
      'storage: a collection schema using every keyword, on a private and a shared "own" collection',
      valid({
        storage: {
          collections: {
            cards: { visibility: 'private', schema: COLLECTION_SCHEMA },
            posts: { visibility: 'shared', write: 'own', schema: COLLECTION_SCHEMA },
            open: { visibility: 'private', schema: {} },
          },
        },
      }),
    ],
    // A collection's `migrations` (civitai/civitai#7661). RED before the re-vendor,
    // for the same reason as `schema` above: an unknown key on a closed object.
    [
      'storage: migrations with one op of each kind, on a private and a shared "own" collection',
      valid({
        storage: {
          collections: {
            cards: { visibility: 'private', schema: COLLECTION_SCHEMA, migrations: MIGRATIONS },
            posts: { visibility: 'shared', write: 'own', migrations: MIGRATIONS },
          },
        },
      }),
    ],
    [
      'storage: acknowledge at the document root and inside items (`""` and `*` are acknowledge-only)',
      migrationsOn([
        { op: 'acknowledge', path: '', keyword: 'additionalProperties' },
        { op: 'acknowledge', path: '/tags/*', keyword: 'type' },
      ]),
    ],
    [
      'storage: a migration path with ~0 / ~1 escapes and 15 segments',
      migrationsOn([{ op: 'remove', path: '/a~0b/c~1d' }, { op: 'remove', path: '/s'.repeat(15) }]),
    ],
    ['storage: exactly 32 migrations', migrationsOn(removeOps(32))],
    // Whether an op COVERS a breaking change needs the previous approved
    // manifest, so it validates here and is decided at submit
    // (KNOWN_GAPS['storage-migrations-server-only-rules']).
    ['storage: a migration that covers nothing (decided at submit, not here)', migrationsOn(removeOps(1))],
    // The server-only bounds validate offline and are refused at submit
    // (KNOWN_GAPS['storage-collection-schema-server-only-rules']).
    [
      'storage: a collection schema over the server-only pattern-count bound (refused at submit, not here)',
      valid({
        storage: {
          collections: {
            cards: {
              visibility: 'private',
              schema: {
                properties: Object.fromEntries(
                  Array.from({ length: 17 }, (_, i) => [`p${i}`, { pattern: '^x', maxLength: 5 }]),
                ),
              },
            },
          },
        },
      }),
    ],
  ];

  it.each(cases)('%s', (_label, manifest) => {
    // If this line fails, the fixture is wrong, not the implementation.
    expect(canonicalAccepts(manifest), 'fixture must be canonical-VALID').toBe(true);
    expect(() => accept(manifest)).not.toThrow();
  });
});

/**
 * Rules that exist here ONLY because Ajv reads them out of the vendored schema.
 * Nothing in `src/manifest/defineBlock.ts` names any of these fields. Delete the
 * Ajv compile and every case below goes green-when-it-should-be-red.
 */
describe('DERIVED, NOT MIRRORED: canonical rules no line of this package writes down', () => {
  const cases: Array<[string, Record<string, unknown>, string]> = [
    ['blockId pattern', valid({ blockId: 'Not-A-DNS-Label' }), 'blockId'],
    ['blockId minLength', valid({ blockId: 'ab' }), 'blockId'],
    ['version pattern', valid({ version: 'v1' }), 'version'],
    ['contentRating enum', valid({ contentRating: 'nc17' }), 'contentRating'],
    ["type enum is ['block'] — 'embed' is NOT a member", valid({ type: 'embed' }), 'type'],
    ['scopes enum', valid({ scopes: ['not:a:scope'] }), 'scopes[0]'],
    ['targets maxItems', valid({ targets: Array.from({ length: 17 }, () => ({ slotId: 's' })) }), 'targets'],
    ['targets[].slotId required', valid({ targets: [{ priority: 1 }] }), 'targets[0].slotId'],
    ['iframe.minHeight floor', valid({ iframe: { minHeight: 39 } }), 'iframe.minHeight'],
    ['iframe.maxHeight ceiling', valid({ iframe: { maxHeight: 4137 } }), 'iframe.maxHeight'],
    ['iframe additionalProperties:false', valid({ iframe: { minHeight: 137, bogus: 1 } }), 'iframe.bogus'],
    ['minApiVersion pattern', valid({ minApiVersion: '1.0-beta' }), 'minApiVersion'],
    ['renderMode enum', valid({ renderMode: 'canvas' }), 'renderMode'],
    // RED before this re-vendor: without the canonical's `auth` enum the
    // top-level object is open (it declares no `additionalProperties`), so Ajv
    // accepts ANY `auth` value and no rejection happens. This is the regression
    // case for the schema re-vendor itself.
    ['auth enum', valid({ auth: 'api-key' }), 'auth'],
    ['bootSkeleton type', valid({ bootSkeleton: 'yes' }), 'bootSkeleton'],
    ['category enum', valid({ category: 'miscellaneous' }), 'category'],
    ['tagline maxLength (RAW, per the canonical)', valid({ tagline: 'x'.repeat(141) }), 'tagline'],
    ['repository pattern', valid({ repository: 'git@github.com:owner/repo.git' }), 'repository'],
    ['bugs pattern', valid({ bugs: 'http://example.com/issues' }), 'bugs'],
    ['bugs is a string, not the npm object form', valid({ bugs: { url: 'https://example.com/issues' } }), 'bugs'],
    ['buildCommand allowlist', valid({ buildCommand: 'rm -rf /', outputDir: 'dist' }), 'buildCommand'],
    ['allOf: outputDir required with buildCommand', valid({ buildCommand: 'vite build' }), 'outputDir'],
    ['outputDir traversal', valid({ buildCommand: 'vite build', outputDir: '../../etc' }), 'outputDir'],
    ['publicSettingsKeys maxItems', valid({ publicSettingsKeys: Array.from({ length: 33 }, (_, i) => `k${i}`) }), 'publicSettingsKeys'],
    ['assetBundleUrl pattern', valid({ assetBundleUrl: 'http://cdn.example.com/b.zip' }), 'assetBundleUrl'],
    ['page.path required', valid({ page: { title: 'T' } }), 'page.path'],
    ['page additionalProperties:false', valid({ page: { path: '/x', title: 'T', bogus: 1 } }), 'page.bogus'],
    // A manifest must declare at least one surface: the canonical's top-level
    // `allOf[1].anyOf` (a SEVENTH oneOf/anyOf site — see the LEDGER below). Its
    // members pin no `const`, so no member is preferred and Ajv's first error —
    // the first member's, on `targets` — is what is reported.
    ['allOf: a manifest with neither targets nor page declares no surface', without(['targets']), 'targets'],
    [
      'allOf: an empty targets array is no surface without page',
      valid({ targets: [] }),
      'targets',
    ],
    // -- analytics (custom events): every rule below is the canonical's ------
    [
      "analytics: no free-text 'string' property type",
      valid({ analytics: { events: { searched: { properties: { query: { type: 'string' } } } } } }),
      'analytics.events.searched.properties.query.type',
    ],
    [
      'analytics: an event name must be lowercase snake_case',
      valid({ analytics: { events: { RenderStarted: {} } } }),
      'analytics.events.RenderStarted',
    ],
    [
      'analytics: an enum must declare values',
      valid({ analytics: { events: { picked: { properties: { style: { type: 'enum' } } } } } }),
      'analytics.events.picked.properties.style.values',
    ],
    [
      'analytics: an enum must declare at least one value',
      valid({ analytics: { events: { picked: { properties: { style: { type: 'enum', values: [] } } } } } }),
      'analytics.events.picked.properties.style.values',
    ],
    [
      'analytics: unknown key on analytics',
      valid({ analytics: { events: {}, sampleRate: 0.5 } }),
      'analytics.sampleRate',
    ],
    [
      'analytics: unknown key on an event',
      valid({ analytics: { events: { clicked: { category: 'ui' } } } }),
      'analytics.events.clicked.category',
    ],
    [
      'analytics: unknown key on a property declaration',
      valid({
        analytics: {
          events: { clicked: { properties: { via: { type: 'enum', values: ['key'], label: 'x' } } } },
        },
      }),
      'analytics.events.clicked.properties.via.label',
    ],
    // A property declaration is a `oneOf` of three closed shapes. The error
    // reported is the one from the member whose `type` the declaration names
    // (see the discriminated-`oneOf` block below for the messages), so an extra
    // key is reported as that key, not as the first member's missing `values`.
    [
      'analytics: unknown key on a boolean property declaration',
      valid({ analytics: { events: { clicked: { properties: { on: { type: 'boolean', label: 'x' } } } } } }),
      'analytics.events.clicked.properties.on.label',
    ],
    [
      'analytics: values on a number property',
      valid({ analytics: { events: { timed: { properties: { seconds: { type: 'number', values: ['1'] } } } } } }),
      'analytics.events.timed.properties.seconds.values',
    ],
    // -- storage (document-store collections): every rule below is the canonical's
    // `collections` OR `imports` (the canonical's `anyOf`, a third oneOf/anyOf site — see
    // the LEDGER below). No member pins a `const`, so Ajv's first error is reported.
    ['storage: collections required', valid({ storage: {} }), 'storage.collections'],
    [
      'storage imports: at least one',
      valid({ storage: { imports: [] } }),
      'storage.imports',
    ],
    [
      'storage imports: at most eight',
      valid({
        storage: {
          imports: Array.from({ length: 9 }, (_, i) => ({ from: `src-${i}`, collections: ['notes'], access: 'read' })),
        },
      }),
      'storage.imports',
    ],
    [
      'storage imports: from is a blockId',
      valid({ storage: { imports: [{ from: 'Parent_App', collections: ['notes'], access: 'read' }] } }),
      'storage.imports[0].from',
    ],
    [
      'storage imports: collection names are distinct',
      valid({ storage: { imports: [{ from: 'parent-app', collections: ['notes', 'notes'], access: 'read' }] } }),
      'storage.imports[0].collections',
    ],
    [
      'storage imports: at most 16 collections',
      valid({
        storage: {
          imports: [{ from: 'parent-app', collections: Array.from({ length: 17 }, (_, j) => `c${j}`), access: 'read' }],
        },
      }),
      'storage.imports[0].collections',
    ],
    [
      'storage imports: access is read or readwrite',
      valid({ storage: { imports: [{ from: 'parent-app', collections: ['notes'], access: 'write' }] } }),
      'storage.imports[0].access',
    ],
    [
      'storage imports: an import names its access',
      valid({ storage: { imports: [{ from: 'parent-app', collections: ['notes'] }] } }),
      'storage.imports[0].access',
    ],
    [
      'storage: exportable is a boolean',
      valid({ storage: { collections: { notes: { visibility: 'private', exportable: 'no' } } } }),
      'storage.collections.notes.exportable',
    ],
    ['storage: at least one collection', valid({ storage: { collections: {} } }), 'storage.collections'],
    [
      'storage: a collection name must be lowercase snake_case',
      valid({ storage: { collections: { Notes: { visibility: 'private' } } } }),
      'storage.collections.Notes',
    ],
    [
      'storage: unknown key on storage',
      valid({ storage: { collections: { n: { visibility: 'private' } }, quota: 1 } }),
      'storage.quota',
    ],
    [
      'storage: unknown key on a collection',
      valid({ storage: { collections: { notes: { visibility: 'private', bogus: 1 } } } }),
      'storage.collections.notes.bogus',
    ],
    [
      'storage: a shared collection must declare write',
      valid({ storage: { collections: { posts: { visibility: 'shared' } } } }),
      'storage.collections.posts.write',
    ],
    // The next four are `false` subschemas, which Ajv words as "boolean schema
    // is false". The FIELD is right and is what these pin; the wording is
    // Ajv's, and `defineBlock` keeps Ajv's wording everywhere.
    [
      'storage: a private collection carries no shared-only field',
      valid({ storage: { collections: { notes: { visibility: 'private', write: 'own' } } } }),
      'storage.collections.notes.write',
    ],
    [
      'storage: maxEntries belongs to log collections only',
      valid({ storage: { collections: { notes: { visibility: 'private', maxEntries: 5 } } } }),
      'storage.collections.notes.maxEntries',
    ],
    [
      'storage: no dailyWritesPerAuthor on a write:"none" collection',
      valid({
        storage: {
          collections: { tally: { visibility: 'shared', write: 'none', counters: ['p'], dailyWritesPerAuthor: 5 } },
        },
      }),
      'storage.collections.tally.dailyWritesPerAuthor',
    ],
    // ownedModelVersions (civitai/civitai#6132): placement and pointer shape are
    // the canonical's; nothing in this package writes either down.
    [
      'storage: no ownedModelVersions on a private collection',
      valid({ storage: { collections: { notes: { visibility: 'private', ownedModelVersions: ['/v'] } } } }),
      'storage.collections.notes.ownedModelVersions',
    ],
    [
      'storage: no ownedModelVersions on a write:"none" collection',
      valid({
        storage: {
          collections: { tally: { visibility: 'shared', write: 'none', counters: ['p'], ownedModelVersions: ['/v'] } },
        },
      }),
      'storage.collections.tally.ownedModelVersions',
    ],
    [
      'storage: no ownedModelVersions on a write:"anyone" collection',
      valid({ storage: { collections: { board: { visibility: 'shared', write: 'anyone', ownedModelVersions: ['/v'] } } } }),
      'storage.collections.board.ownedModelVersions',
    ],
    [
      'storage: ownedModelVersions declares at least one pointer',
      valid({ storage: { collections: { posts: { visibility: 'shared', write: 'own', ownedModelVersions: [] } } } }),
      'storage.collections.posts.ownedModelVersions',
    ],
    [
      'storage: ownedModelVersions declares at most four pointers',
      valid({
        storage: {
          collections: {
            posts: { visibility: 'shared', write: 'own', ownedModelVersions: ['/a', '/b', '/c', '/d', '/e'] },
          },
        },
      }),
      'storage.collections.posts.ownedModelVersions',
    ],
    [
      'storage: ownedModelVersions pointers are distinct',
      valid({ storage: { collections: { posts: { visibility: 'shared', write: 'own', ownedModelVersions: ['/a', '/a'] } } } }),
      'storage.collections.posts.ownedModelVersions',
    ],
    [
      'storage: an ownedModelVersions pointer never indexes into an array',
      valid({ storage: { collections: { posts: { visibility: 'shared', write: 'own', ownedModelVersions: ['/items/0'] } } } }),
      'storage.collections.posts.ownedModelVersions[0]',
    ],
    [
      'storage: an ownedModelVersions pointer has at most four segments',
      valid({
        storage: { collections: { posts: { visibility: 'shared', write: 'own', ownedModelVersions: ['/a/b/c/d/e'] } } },
      }),
      'storage.collections.posts.ownedModelVersions[0]',
    ],
    [
      'storage: an ownedModelVersions segment is at most 64 characters',
      valid({
        storage: {
          collections: { posts: { visibility: 'shared', write: 'own', ownedModelVersions: [`/${'v'.repeat(65)}`] } },
        },
      }),
      'storage.collections.posts.ownedModelVersions[0]',
    ],
    // registry (civitai/civitai#7931): shared-only and a one-member enum, both the
    // canonical's; nothing in this package writes either down.
    [
      'storage: no registry on a private collection',
      valid({ storage: { collections: { notes: { visibility: 'private', registry: 'public' } } } }),
      'storage.collections.notes.registry',
    ],
    [
      'storage: registry is "public" or absent',
      valid({ storage: { collections: { posts: { visibility: 'shared', write: 'own', registry: 'private' } } } }),
      'storage.collections.posts.registry',
    ],
    // keyedBy (viewer-keyed documents): its two values, shared write:"own" docs only, and
    // no counters or marks beside it are all the canonical's; nothing in this package
    // writes any of them down. The server's parser refuses each of these too.
    [
      'storage: keyedBy is "viewer" or "parent+viewer"',
      valid({ storage: { collections: { votes: { visibility: 'shared', write: 'own', keyedBy: 'parent' } } } }),
      'storage.collections.votes.keyedBy',
    ],
    [
      'storage: no keyedBy on a private collection',
      valid({ storage: { collections: { notes: { visibility: 'private', keyedBy: 'viewer' } } } }),
      'storage.collections.notes.keyedBy',
    ],
    [
      'storage: no keyedBy on a write:"anyone" collection',
      valid({ storage: { collections: { board: { visibility: 'shared', write: 'anyone', keyedBy: 'viewer' } } } }),
      'storage.collections.board.keyedBy',
    ],
    [
      'storage: no keyedBy on a write:"owner" collection',
      valid({ storage: { collections: { feed: { visibility: 'shared', write: 'owner', keyedBy: 'parent+viewer' } } } }),
      'storage.collections.feed.keyedBy',
    ],
    [
      'storage: no keyedBy on a write:"none" collection',
      valid({ storage: { collections: { tally: { visibility: 'shared', write: 'none', marks: ['vote'], keyedBy: 'viewer' } } } }),
      'storage.collections.tally.keyedBy',
    ],
    [
      'storage: no keyedBy on a kind:"log" collection',
      valid({ storage: { collections: { events: { kind: 'log', visibility: 'shared', write: 'own', keyedBy: 'viewer' } } } }),
      'storage.collections.events.keyedBy',
    ],
    [
      'storage: keyedBy cannot be combined with counters',
      valid({ storage: { collections: { votes: { visibility: 'shared', write: 'own', keyedBy: 'viewer', counters: ['plays'] } } } }),
      'storage.collections.votes.counters',
    ],
    [
      'storage: keyedBy cannot be combined with marks',
      valid({ storage: { collections: { votes: { visibility: 'shared', write: 'own', keyedBy: 'parent+viewer', marks: ['vote'] } } } }),
      'storage.collections.votes.marks',
    ],
    // readHook beside registry: the canonical's allOf rule (the registry export is read with
    // no viewer, so a read hook could not run for it). The twin without readHook draws only
    // the RESERVED registry, which the canonical accepts.
    [
      'storage: readHook never beside registry',
      valid({
        storage: {
          collections: {
            posts: { visibility: 'shared', write: 'own', registry: 'public', readHook: { file: 'hooks/a.js', sha256: HOOK_SHA } },
          },
        },
      }),
      'storage.collections.posts.registry',
    ],
    // extends: its shape and "private docs only" are the canonical's; nothing in this
    // package writes them down. What only the server checks is KNOWN_GAPS['storage-extends-server-only-rules'].
    [
      'storage: extends only on a private collection',
      valid({ storage: { collections: { posts: { visibility: 'shared', write: 'own', extends: { from: 'ledger-app', collection: 'entries' } } } } }),
      'storage.collections.posts.visibility',
    ],
    [
      'storage: extends never on a kind:"log" collection',
      valid({ storage: { collections: { events: { kind: 'log', visibility: 'private', extends: { from: 'ledger-app', collection: 'entries' } } } } }),
      'storage.collections.events.kind',
    ],
    [
      'storage: extends takes only from and collection',
      valid({ storage: { collections: { notes: { visibility: 'private', extends: { from: 'ledger-app', collection: 'entries', via: 'urn' } } } } }),
      'storage.collections.notes.extends.via',
    ],
    [
      'storage: extends.from is a blockId',
      valid({ storage: { collections: { notes: { visibility: 'private', extends: { from: 'Ledger_App', collection: 'entries' } } } } }),
      'storage.collections.notes.extends.from',
    ],
    [
      'storage: extends.collection is a collection name',
      valid({ storage: { collections: { notes: { visibility: 'private', extends: { from: 'ledger-app', collection: 'Entries' } } } } }),
      'storage.collections.notes.extends.collection',
    ],
    [
      'storage: `key` is a built-in sort key, not an index name',
      valid({ storage: { collections: { notes: { visibility: 'private', indexes: { key: 'string' } } } } }),
      'storage.collections.notes.indexes.key',
    ],
    [
      'storage: index type enum',
      valid({ storage: { collections: { notes: { visibility: 'private', indexes: { status: 'text' } } } } }),
      'storage.collections.notes.indexes.status',
    ],
    [
      'storage: `report` is built in and must not be declared as a mark',
      valid({ storage: { collections: { posts: { visibility: 'shared', write: 'own', marks: ['report'] } } } }),
      'storage.collections.posts.marks[0]',
    ],
    // The canonical's SECOND `oneOf`/`anyOf` site (see the LEDGER below). Its
    // members pin no `const`, so no member is preferred and Ajv's first error
    // — the first member's missing `counters` — is what is reported.
    [
      'storage: a write:"none" collection must declare a counter or a mark',
      valid({ storage: { collections: { tally: { visibility: 'shared', write: 'none' } } } }),
      'storage.collections.tally.counters',
    ],
    // -- a collection `schema` (civitai/civitai#7491): the keyword subset is the canonical's
    [
      'storage schema: a keyword outside the subset',
      valid({ storage: { collections: { notes: { visibility: 'private', schema: { format: 'date' } } } } }),
      'storage.collections.notes.schema.format',
    ],
    [
      'storage schema: an unknown type name',
      valid({ storage: { collections: { notes: { visibility: 'private', schema: { type: 'date' } } } } }),
      'storage.collections.notes.schema.type',
    ],
    [
      'storage schema: additionalProperties is a boolean or a schema',
      valid({ storage: { collections: { notes: { visibility: 'private', schema: { additionalProperties: 'no' } } } } }),
      'storage.collections.notes.schema.additionalProperties',
    ],
    [
      'storage schema: a pattern needs a maxLength on the same schema',
      valid({
        storage: { collections: { notes: { visibility: 'private', schema: { properties: { t: { pattern: '^a' } } } } } },
      }),
      'storage.collections.notes.schema.properties.t.maxLength',
    ],
    [
      'storage schema: not on a write:"none" collection',
      valid({
        storage: { collections: { tally: { visibility: 'shared', write: 'none', counters: ['p'], schema: {} } } },
      }),
      'storage.collections.tally.schema',
    ],
    // -- a collection's `migrations` (civitai/civitai#7661): placement is the canonical's
    [
      'storage migrations: not on a write:"none" collection',
      valid({
        storage: {
          collections: {
            tally: { visibility: 'shared', write: 'none', counters: ['p'], migrations: [{ op: 'remove', path: '/x' }] },
          },
        },
      }),
      'storage.collections.tally.migrations',
    ],
    ['scopeJustifications value maxLength', valid({ scopeJustifications: { 'models:read:self': 'x'.repeat(501) } }), 'scopeJustifications.models:read:self'],
  ];

  it.each(cases)('%s', (_label, manifest, field) => {
    expect(canonicalAccepts(manifest), 'fixture must be canonical-INVALID').not.toBe(true);
    expect(rejection(manifest).field).toBe(field);
  });

  // Before the canonical declared `imports` and `exportable`, each was an unknown key —
  // refused at `storage.imports` / `….exportable` itself, the field several cases above
  // name. The field cannot tell the rule from its absence; the message can.
  it.each(cases.filter(([label]) => label.startsWith('storage imports:') || label.includes('exportable')))(
    '%s — refused by the rule, not as an unknown key',
    (_label, manifest) => {
      expect(rejection(manifest).message).not.toContain('is not a known property');
    },
  );

  // Before the canonical declared `schema` (and, later, `migrations`), it was an
  // unknown key on every collection — refused at `….schema` itself, which is ALSO
  // where the write:"none" rule refuses it. The field cannot tell the two apart;
  // the message can.
  it.each(
    cases.filter(([label]) => label.startsWith('storage schema: not on') || label.startsWith('storage migrations: not on')),
  )(
    '%s — refused by the rule, not as an unknown key',
    (_label, manifest) => {
      expect(rejection(manifest).message).not.toContain('is not a known property');
    },
  );

  // Before the canonical declared `ownedModelVersions`, every case above that
  // names it was ALREADY refused at the same field — as an unknown key. The
  // field alone therefore cannot tell the rule from its absence; this can.
  it.each(cases.filter(([label]) => label.includes('ownedModelVersions')))(
    '%s — refused by the rule, not as an unknown key',
    (_label, manifest) => {
      expect(rejection(manifest).message).not.toContain('is not a known property');
    },
  );

  // Before the canonical declared `keyedBy`, every case above that refuses it at
  // `….keyedBy` was ALREADY refused there — as an unknown key. The message tells the
  // rule from its absence. The counters/marks cases are refused at another field, so
  // their field alone already does.
  it.each(cases.filter(([label]) => label.includes('keyedBy')))(
    '%s — refused by the rule, not as an unknown key',
    (_label, manifest) => {
      expect(rejection(manifest).message).not.toContain('is not a known property');
    },
  );

  it('the PascalCase scope hint fires on the scope case, not a neighbour', () => {
    const err = rejection(valid({ scopes: ['ModelsReadSelf'] }));
    expect(err.field).toBe('scopes[0]');
    expect(err.message).toContain('colon-separated lowercase');
  });
});

/**
 * A manifest with no surface is told BOTH fixes. Ajv's own report for the
 * canonical's surface clause is its first member's complaint, "manifest.targets
 * is required" (or "must NOT have fewer than 1 items" for `targets: []`), which
 * never mentions `page` — the fix a full-page app needs. The message is pinned
 * WHOLE, as a literal, and it is civitai/civitai's `manifestSurfaceError` text
 * (its own test, block-manifest-surface.test.ts, pins the same string), so the
 * build and the platform's submit refusal say the same thing.
 *
 * REGRESSION: the two "no surface" rows are red before the message change.
 * The CONTROL rows pin that the rewrite is scoped to the surface clause: a
 * manifest that HAS a surface but breaks another rule keeps Ajv's own message.
 */
describe('a manifest with no surface is told to add a page or targets', () => {
  const NO_SURFACE =
    'manifest must declare at least one surface: add a "page" object for a full-page app ' +
    '(e.g. "page": { "path": "/", "title": "My App" }), or a non-empty "targets" array for a ' +
    'model-page slot app (e.g. "targets": [{ "slotId": "model.sidebar_top" }])';

  const noSurface: Array<[string, Record<string, unknown>]> = [
    ['neither targets nor page', without(['targets'])],
    ['targets: [] and no page', valid({ targets: [] })],
  ];

  it.each(noSurface)('%s: names both fixes, at field targets', (_label, manifest) => {
    expect(canonicalAccepts(manifest), 'fixture must be canonical-INVALID').not.toBe(true);
    const err = rejection(manifest);
    expect(err.message).toBe(NO_SURFACE);
    expect(err.field).toBe('targets');
  });

  it('CONTROL: a page app with a bad blockId is told about blockId, not the surface', () => {
    const err = rejection(without(['targets'], { blockId: 'X', page: { path: '/', title: 'T' } }));
    expect(err.field).toBe('blockId');
    expect(err.message).not.toBe(NO_SURFACE);
  });

  // Ajv reports `allOf` members in order, so with no surface AND a broken
  // `allOf[0]` (buildCommand without outputDir) the picked error is `allOf[0]`'s.
  // The surface clause has failed too, but the rewrite applies only to an error
  // from inside it: this is the one case that tells "the picked error is the
  // surface's" from "the surface clause failed somewhere in the list".
  it('CONTROL: an earlier allOf error is reported as itself even when the surface is missing', () => {
    const manifest = without(['targets'], { buildCommand: 'pnpm build' });
    const err = rejection(manifest);
    expect(err.field).toBe('outputDir');
    expect(err.message).toBe('manifest.outputDir is required');
  });

  it('CONTROL: a non-empty targets entry missing its slotId is told about the entry', () => {
    const err = rejection(valid({ targets: [{ priority: 1 }] }));
    expect(err.field).toBe('targets[0].slotId');
    expect(err.message).toBe('manifest.targets[0].slotId is required');
  });
});

/**
 * A migration op's SHAPE (civitai/civitai#7661) is the canonical's, reached
 * through `$defs.storageMigrationOp` — a `oneOf` discriminated on `op` — and
 * `$defs.storageMigrationPath`. Nothing in this package writes any of it down.
 *
 * Only the FIELD's prefix is pinned, not the whole field or the wording. The
 * op is reached through `$ref`, and a path through a SECOND `$ref`
 * (`storageMigrationPath`), so which error `preferDiscriminatedBranch` ends up
 * reporting depends on the `schemaPath`s Ajv gives across those references
 * (see its doc comment) — not measured when this block was written. What is
 * pinned is the verdict, and that the refusal lands inside `migrations` rather
 * than on the collection: before the re-vendor, `migrations` itself was refused
 * as an unknown key, which the second assertion tells apart.
 *
 * Every row has an accept twin in NOT ABOVE THE CANONICAL.
 */
/**
 * A collection `hook`'s SHAPE (civitai/civitai#7832) is the canonical's, reached through
 * `$defs.storageCollectionHook`. Nothing in this package writes any of it down, and this
 * package adds no hook behaviour. As for migrations, only the field's prefix is pinned (the
 * shape is reached through `$ref`), plus that the refusal is not `hook` being an unknown key,
 * which is what every row was before the re-vendor. Every row has an accept twin in NOT ABOVE
 * THE CANONICAL.
 */
describe('DERIVED, NOT MIRRORED: a storage collection hook is shaped by the canonical', () => {
  const AT = 'storage.collections.posts.hook';
  const cases: Array<[string, unknown]> = [
    ['no sha256', { file: 'hooks/a.js' }],
    ['no file', { sha256: HOOK_SHA }],
    ['an unknown key', { file: 'hooks/a.js', sha256: HOOK_SHA, entry: 'default' }],
    ['an uppercase sha256', { file: 'hooks/a.js', sha256: HOOK_SHA.toUpperCase() }],
    ['a 63-character sha256', { file: 'hooks/a.js', sha256: HOOK_SHA.slice(1) }],
    ['a file that is not .js or .mjs', { file: 'hooks/a.ts', sha256: HOOK_SHA }],
    ['a file with a leading /', { file: '/hooks/a.js', sha256: HOOK_SHA }],
    ['a file with a .. segment', { file: 'hooks/../a.js', sha256: HOOK_SHA }],
    ['a hidden file', { file: 'hooks/.a.js', sha256: HOOK_SHA }],
    ['a file under node_modules', { file: 'node_modules/x/a.js', sha256: HOOK_SHA }],
    ['a 201-character file', { file: `${'a'.repeat(198)}.js`, sha256: HOOK_SHA }],
    ['timeoutMs 0', { file: 'hooks/a.js', sha256: HOOK_SHA, timeoutMs: 0 }],
    ['timeoutMs 501', { file: 'hooks/a.js', sha256: HOOK_SHA, timeoutMs: 501 }],
    ['a fractional timeoutMs', { file: 'hooks/a.js', sha256: HOOK_SHA, timeoutMs: 1.5 }],
    ['not an object', 'hooks/a.js'],
  ];

  it.each(cases)('%s', (_label, hook) => {
    const manifest = valid({ storage: { collections: { posts: { visibility: 'shared', write: 'own', hook } } } });
    expect(canonicalAccepts(manifest), 'fixture must be canonical-INVALID').not.toBe(true);
    const err = rejection(manifest);
    expect(err.field === AT || err.field.startsWith(`${AT}.`), `refused at ${err.field}: ${err.message}`).toBe(true);
    expect(err.message).not.toBe(`manifest.${AT} is not a known property here`);
  });

  it('a 200-character file is the bound, accepted (the twin of the 201 row)', () => {
    const manifest = valid({
      storage: { collections: { posts: { visibility: 'shared', write: 'own', hook: { file: `${'a'.repeat(197)}.js`, sha256: HOOK_SHA } } } },
    });
    expect(canonicalAccepts(manifest)).toBe(true);
    expect(() => accept(manifest)).not.toThrow();
  });
});

/**
 * A collection `readHook`'s SHAPE (civitai/civitai#11246) is the canonical's, reached through
 * `$defs.storageCollectionReadHook` — a separate `$def` from the write hook's, so a canonical
 * change to one can move without the other. Nothing in this package writes any of it down.
 * Same pins as the hook block above. Every row has an accept twin in NOT ABOVE THE CANONICAL.
 */
describe('DERIVED, NOT MIRRORED: a storage collection readHook is shaped by the canonical', () => {
  const AT = 'storage.collections.posts.readHook';
  const cases: Array<[string, unknown]> = [
    ['no sha256', { file: 'hooks/a.js' }],
    ['no file', { sha256: HOOK_SHA }],
    ['an unknown key', { file: 'hooks/a.js', sha256: HOOK_SHA, entry: 'read' }],
    ['an uppercase sha256', { file: 'hooks/a.js', sha256: HOOK_SHA.toUpperCase() }],
    ['a 63-character sha256', { file: 'hooks/a.js', sha256: HOOK_SHA.slice(1) }],
    ['a file that is not .js or .mjs', { file: 'hooks/a.ts', sha256: HOOK_SHA }],
    ['a file with a leading /', { file: '/hooks/a.js', sha256: HOOK_SHA }],
    ['a file with a .. segment', { file: 'hooks/../a.js', sha256: HOOK_SHA }],
    ['a hidden file', { file: 'hooks/.a.js', sha256: HOOK_SHA }],
    ['a file under node_modules', { file: 'node_modules/x/a.js', sha256: HOOK_SHA }],
    ['a 201-character file', { file: `${'a'.repeat(198)}.js`, sha256: HOOK_SHA }],
    ['timeoutMs 0', { file: 'hooks/a.js', sha256: HOOK_SHA, timeoutMs: 0 }],
    ['timeoutMs 501', { file: 'hooks/a.js', sha256: HOOK_SHA, timeoutMs: 501 }],
    ['a fractional timeoutMs', { file: 'hooks/a.js', sha256: HOOK_SHA, timeoutMs: 1.5 }],
    ['not an object', 'hooks/a.js'],
  ];

  it.each(cases)('%s', (_label, readHook) => {
    const manifest = valid({ storage: { collections: { posts: { visibility: 'shared', write: 'own', readHook } } } });
    expect(canonicalAccepts(manifest), 'fixture must be canonical-INVALID').not.toBe(true);
    const err = rejection(manifest);
    expect(err.field === AT || err.field.startsWith(`${AT}.`), `refused at ${err.field}: ${err.message}`).toBe(true);
    expect(err.message).not.toBe(`manifest.${AT} is not a known property here`);
  });

  it('a 200-character file is the bound, accepted (the twin of the 201 row)', () => {
    const manifest = valid({
      storage: { collections: { posts: { visibility: 'shared', write: 'own', readHook: { file: `${'a'.repeat(197)}.js`, sha256: HOOK_SHA } } } },
    });
    expect(canonicalAccepts(manifest)).toBe(true);
    expect(() => accept(manifest)).not.toThrow();
  });
});

describe('DERIVED, NOT MIRRORED: a storage migration op is shaped by the canonical', () => {
  const AT = 'storage.collections.cards.migrations';
  const cases: Array<[string, unknown]> = [
    // twin: one op of each kind
    ['an op that does not exist', [{ op: 'drop', path: '/legacy' }]],
    ['a default with no value', [{ op: 'default', path: '/title' }]],
    ['a rename with no to', [{ op: 'rename', from: '/name' }]],
    ['a remove with an extra key', [{ op: 'remove', path: '/legacy', value: 1 }]],
    ['an erase with an extra key', [{ op: 'erase', path: '/secret', keyword: 'type' }]],
    ['an erase with no path', [{ op: 'erase' }]],
    ['an acknowledge with no keyword', [{ op: 'acknowledge', path: '/rating' }]],
    ['acknowledge of a newly required field (cover it with a default)', [{ op: 'acknowledge', path: '/title', keyword: 'required' }]],
    // twin: acknowledge at the document root and inside items
    ['a remove at the document root', [{ op: 'remove', path: '' }]],
    ['a remove with a * segment', [{ op: 'remove', path: '/tags/*' }]],
    ['an erase at the document root', [{ op: 'erase', path: '' }]],
    ['an erase with a * segment', [{ op: 'erase', path: '/tags/*' }]],
    ['a rename to a * segment', [{ op: 'rename', from: '/name', to: '/*' }]],
    // twin: ~0 / ~1 escapes and 15 segments
    ['a path with a bare ~', [{ op: 'remove', path: '/a~b' }]],
    ['a path with no leading /', [{ op: 'remove', path: 'legacy' }]],
    ['a 16-segment path', [{ op: 'remove', path: '/s'.repeat(16) }]],
    // twin: exactly 32 migrations
    ['33 migrations', removeOps(33)],
    ['no migrations', []],
    ['not an array', { op: 'remove', path: '/legacy' }],
  ];

  it.each(cases)('%s', (_label, migrations) => {
    const manifest = migrationsOn(migrations);
    expect(canonicalAccepts(manifest), 'fixture must be canonical-INVALID').not.toBe(true);
    const err = rejection(manifest);
    expect(err.field === AT || err.field.startsWith(`${AT}[`), `refused at ${err.field}: ${err.message}`).toBe(true);
    expect(err.message).not.toBe(`manifest.${AT} is not a known property here`);
  });
});

/**
 * WHICH error a failed `oneOf` reports. Ajv lists every member's errors in
 * member order, so the plain first error is the first member's complaint
 * whatever the author wrote; `defineBlock` instead reports from the member
 * whose `const` discriminator the instance names. Whole messages are pinned,
 * not fragments: the wording is the thing under test.
 *
 * The VERDICT is not in question here — every case is also asserted
 * canonical-invalid, and the accept/reject cases above pin that the selection
 * changes no verdict.
 */
describe('a failed discriminated oneOf reports the member the author wrote', () => {
  const decl = (properties: Record<string, unknown>) =>
    valid({ analytics: { events: { timed: { properties } } } });
  const AT = 'analytics.events.timed.properties';

  const cases: Array<[string, Record<string, unknown>, string, string]> = [
    [
      'an unknown key on a number property names that key',
      decl({ seconds: { type: 'number', min: 0 } }),
      `${AT}.seconds.min`,
      `manifest.${AT}.seconds.min is not a known property when \`type\` is "number"`,
    ],
    [
      '`values` on a number property is named as not allowed on a number',
      decl({ seconds: { type: 'number', values: ['1'] } }),
      `${AT}.seconds.values`,
      `manifest.${AT}.seconds.values is not a known property when \`type\` is "number"`,
    ],
    [
      'an unknown key on a boolean property names that key',
      decl({ on: { type: 'boolean', label: 'x' } }),
      `${AT}.on.label`,
      `manifest.${AT}.on.label is not a known property when \`type\` is "boolean"`,
    ],
    [
      'an unknown key on an enum property names that key',
      decl({ via: { type: 'enum', values: ['key'], label: 'x' } }),
      `${AT}.via.label`,
      `manifest.${AT}.via.label is not a known property when \`type\` is "enum"`,
    ],
    [
      'an enum without `values` still says `values` is required',
      decl({ style: { type: 'enum' } }),
      `${AT}.style.values`,
      `manifest.${AT}.style.values is required`,
    ],
    [
      'a type no member names still gets the allowed-types message',
      decl({ query: { type: 'string' } }),
      `${AT}.query.type`,
      `manifest.${AT}.query.type must be equal to one of the allowed values ("enum", "number", "boolean")`,
    ],
    [
      'a missing `type` still says `type` is required',
      decl({ query: { values: ['a'] } }),
      `${AT}.query.type`,
      `manifest.${AT}.query.type is required`,
    ],
    [
      'two bad declarations: the first is reported, from its OWN member',
      decl({ on: { type: 'boolean', label: 'x' }, seconds: { type: 'number', values: ['1'] } }),
      `${AT}.on.label`,
      `manifest.${AT}.on.label is not a known property when \`type\` is "boolean"`,
    ],
    // PREFIX-NAMED SIBLINGS. `…/s` is a string prefix of `…/seconds` without
    // being its parent, so the two declarations' errors must not be pooled.
    // The longer-name-first cases are the ones that go wrong if they are: the
    // shorter sibling's members then swallow every error of the longer one and
    // what is left to report is its summary ("must match exactly one schema in
    // oneOf"). The shorter-name-first cases pin the other order.
    [
      'prefix-named siblings, longer name first (`seconds` then `s`)',
      decl({ seconds: { type: 'number', min: 0 }, s: { type: 'enum', values: ['a'], x: 1 } }),
      `${AT}.seconds.min`,
      `manifest.${AT}.seconds.min is not a known property when \`type\` is "number"`,
    ],
    [
      'prefix-named siblings, longer name first (`count_total` then `count`)',
      decl({ count_total: { type: 'boolean', label: 'x' }, count: { type: 'number', values: ['1'] } }),
      `${AT}.count_total.label`,
      `manifest.${AT}.count_total.label is not a known property when \`type\` is "boolean"`,
    ],
    [
      'prefix-named siblings, shorter name first (`s` then `seconds`)',
      decl({ s: { type: 'enum', values: ['a'], x: 1 }, seconds: { type: 'number', min: 0 } }),
      `${AT}.s.x`,
      `manifest.${AT}.s.x is not a known property when \`type\` is "enum"`,
    ],
    [
      'prefix-named siblings, shorter name first (`count` then `count_total`)',
      decl({ count: { type: 'number', values: ['1'] }, count_total: { type: 'boolean', label: 'x' } }),
      `${AT}.count.values`,
      `manifest.${AT}.count.values is not a known property when \`type\` is "number"`,
    ],
  ];

  it.each(cases)('%s', (_label, manifest, field, message) => {
    expect(canonicalAccepts(manifest), 'fixture must be canonical-INVALID').not.toBe(true);
    const err = rejection(manifest);
    expect(err.message).toBe(message);
    expect(err.field).toBe(field);
  });

  it('an unknown key OUTSIDE any oneOf keeps the plain wording', () => {
    const err = rejection(valid({ iframe: { minHeight: 137, bogus: 1 } }));
    expect(err.message).toBe('manifest.iframe.bogus is not a known property here');
  });

  /**
   * The selection is generic (any `oneOf` / `anyOf` whose members pin one
   * property to a `const`), so it applies to every such site the canonical
   * ever gains. Today there are EIGHT sites. Two are discriminated: the analytics
   * property declaration (on `type`) and a storage migration op (on `op`,
   * civitai/civitai#7661's `$defs.storageMigrationOp`). The first's messages are
   * pinned whole below; the migration op is reached through `$ref` (its paths
   * through a second one), so the DERIVED migration-op block above pins only
   * the verdict and the field's prefix for it. The other four have no `const`
   * discriminator, so the selection leaves their reports alone, and what
   * `defineBlock` says for each is pinned in the DERIVED rejections above:
   * `storage`'s "collections or imports" (civitai/civitai#7494), a
   * `write: "none"` storage collection's "at least one counter or mark", and a
   * collection schema's `type` (one name or a list) and `additionalProperties`
   * (a boolean or a schema), both from civitai/civitai#7491's `$defs`. The
   * seventh is the only one at the TOP LEVEL rather than under a property: the
   * root `allOf[1].anyOf` (civitai/civitai#8735), "a non-empty `targets` or a
   * `page`", likewise with no `const` discriminator. The eighth sits inside an
   * `if`: the storage collection's "`write` is not own, or `kind` is log" test that
   * gates `keyedBy: false`. One member pins `kind` to a `const`, but Ajv reports
   * nothing from an `if` (a failed condition is not an error), so no report ever
   * comes from it; what `defineBlock` says when its `then` refuses `keyedBy` is
   * pinned in the DERIVED rejections above. This
   * ledger fails when a site is added or removed, so that whoever re-vendors
   * it looks at what `defineBlock` then says for the new site.
   */
  it('LEDGER: the canonical has exactly eight oneOf/anyOf sites', () => {
    const sites: string[] = [];
    const scan = (node: unknown, path: string): void => {
      if (Array.isArray(node)) return node.forEach((child, i) => scan(child, `${path}/${i}`));
      if (typeof node !== 'object' || node === null) return;
      for (const [key, child] of Object.entries(node)) {
        if ((key === 'oneOf' || key === 'anyOf') && Array.isArray(child)) sites.push(`${path}/${key}`);
        scan(child, `${path}/${key}`);
      }
    };
    scan(loadCanonicalSchema(), '#');
    const NAME = '^[a-z][a-z0-9_]{0,63}$';
    const COLLECTION = '^[a-z][a-z0-9_]{0,31}$';
    expect(sites).toEqual([
      `#/properties/analytics/properties/events/patternProperties/${NAME}` +
        `/properties/properties/patternProperties/${NAME}/allOf/1/oneOf`,
      '#/properties/storage/anyOf',
      // The `if` that gates `keyedBy: false` (write not "own", or kind "log"). allOf/6 since
      // the re-vendor of civitai/civitai#10805 put the `extends` rule at allOf/0.
      `#/properties/storage/properties/collections/patternProperties/${COLLECTION}/allOf/6/if/anyOf`,
      // write:"none" declares at least one counter or mark. allOf/9 since the re-vendor of
      // civitai/civitai#11246 put the `readHook`-refuses-`registry` rule at allOf/7.
      `#/properties/storage/properties/collections/patternProperties/${COLLECTION}/allOf/9/then/anyOf`,
      '#/$defs/storageCollectionSchema/properties/type/anyOf',
      '#/$defs/storageCollectionSchema/properties/additionalProperties/anyOf',
      '#/$defs/storageMigrationOp/oneOf',
      // Top level, not property level: a manifest declares at least one surface.
      '#/allOf/1/anyOf',
    ]);
  });
});

/**
 * The body of `export interface <name>` in a TypeScript source, from the
 * declaration line to the first line that is exactly `}`.
 *
 * Deliberately crude — it reads SOURCE TEXT, so it cannot resolve `extends` or
 * a mapped type, and a shape that ever needs either should move to a real
 * compiler-API walk rather than being regex-widened.
 *
 * 🔴 IT RETURNS `''` FOR AN INTERFACE IT CANNOT FIND, and an empty body makes
 * every property check below "match nothing" and report clean — a guard that
 * retires itself the first time an interface is renamed or reformatted. Every
 * call site below therefore asserts the returned body is non-empty before
 * using it (the two `BlockManifestV1` reads and the per-shape read in the nested
 * test). Pair any new caller with the same assertion.
 */
function interfaceBody(src: string, name: string): string {
  const start = src.indexOf(`export interface ${name} {`);
  if (start < 0) return '';
  const rest = src.slice(start);
  const end = rest.indexOf('\n}');
  return end < 0 ? '' : rest.slice(0, end);
}

/**
 * Manifest shapes typed on `BlockManifestV1` AHEAD of the vendored schema
 * bytes: `TYPED_AHEAD` holds top-level KEYS (for the nested test's ledger) and
 * `DEEP_TYPED_AHEAD` holds shape PATHS in the walker's grammar (for
 * `SHAPE_LEDGER`). BOTH ARE EMPTY, and that is the normal state.
 *
 * They stay because the shape ledgers below are EXACT. This repo's practice is
 * to type a new manifest field before the published schema carries it, so that
 * the scheduled re-vendor lands on an already-typed interface — and with an
 * exact ledger a new shape would turn that re-vendor red however well it was
 * typed. A shape listed here is expected by its ledger only once the vendored
 * schema carries it, which keeps the suite green on both sides of the
 * re-vendor. When the bytes land, move the entry into `LEDGER` /
 * `SHAPE_LEDGER` and empty this again.
 *
 * A `DEEP_TYPED_AHEAD` entry is matched on the PATH itself, so it can exempt a
 * new shape under a key the schema already has (`analytics.events.*.range`).
 *
 * A new FIRST-LEVEL shape always needs its path (`foo`, or `foo[]` for an
 * array of objects) in `DEEP_TYPED_AHEAD`, because the walker sees every
 * first-level shape. Whether it ALSO needs its key in `TYPED_AHEAD` depends on
 * how the schema declares it: the older NESTED test collects a top-level
 * property only when it carries `properties` inline (directly, or on its
 * `items`), so an inline shape needs both entries, and one declared only
 * through composition (`allOf` / `oneOf` / `anyOf`) needs the deep entry alone.
 */
const TYPED_AHEAD: string[] = [];
const DEEP_TYPED_AHEAD: string[] = [];

/**
 * 🔴 LEDGER of every object-shape PATH the walker finds in the canonical below
 * the root, first level included. Exact: the deep test fails when the set
 * GROWS (a shape nobody has typed or looked at) or SHRINKS (the walker stopped
 * finding one, which would make the key check vacuous for it).
 */
const SHAPE_LEDGER = [
  'analytics',
  'analytics.events.*',
  'analytics.events.*.properties.*',
  'goods[]',
  'iframe',
  'page',
  // `storage`: its collection map, and each collection's `indexes`. The
  // `indexes` shape exists only because the canonical declares its three
  // reserved names (`key`, `createdAt`, `updatedAt`) as `false` properties;
  // the type carries them as `?: never`, which is how TypeScript forbids a key.
  'storage',
  'storage.collections.*',
  'storage.collections.*.indexes',
  // Each of `storage.imports` (civitai/civitai#7494), typed by `BlockStorageImport`.
  'storage.imports[]',
  'targets[]',
];

/** Every shape path the walker found below the root, sorted. */
function shapePaths(shapes: SchemaShapes): string[] {
  return [...shapes.keys.keys()].filter((p) => p !== '').sort();
}

/** The paths a shape ledger must equal: the ledger, plus each typed-ahead path the schema already carries. */
function expectedShapePaths(
  shapes: Map<string, unknown>,
  ledger: string[],
  typedAhead: string[],
): string[] {
  return [...ledger, ...typedAhead.filter((p) => shapes.has(p))].sort();
}

/** One member of a `oneOf` / `anyOf` whose members each pin `key` to a `const`. */
interface SchemaVariant {
  key: string;
  value: unknown;
  keys: string[];
}

interface SchemaShapes {
  /** Path → every property name the schema declares there, across all composition. */
  keys: Map<string, Set<string>>;
  /** Path → the discriminated members found there, each with its own property names. */
  variants: Map<string, SchemaVariant[]>;
}

/**
 * Every object shape in a JSON schema, keyed by a path from the manifest root
 * (`''`), with the property names the schema declares on it.
 *
 * Path grammar: `a.b` for a named property, `a.*` for a value reached through
 * `patternProperties` or an `additionalProperties` schema (a map), `a[]` for an
 * array's `items`.
 *
 * COMPOSITION IS EXPANDED RECURSIVELY and adds no path segment: a node stands
 * for itself plus every `allOf` / `oneOf` / `anyOf` member and every `if` /
 * `then` / `else` subschema, and each of those is expanded the same way (a
 * member of a member — the property declaration is `allOf[ {…}, { oneOf: […] } ]`).
 * A node's key set is the UNION of `properties` over that whole expansion,
 * because any one of them is a key a manifest can legally carry there, and
 * every node of the expansion is descended into, so a nested shape declared
 * only inside a branch of a branch, or only under a `then`, is still found.
 * (`if` is included on purpose: a condition that names a key is reasoning
 * about a key a manifest can carry.)
 *
 * Where a `oneOf` / `anyOf` in that expansion has members that each pin the
 * same property to a `const`, the members are also recorded as `variants`, so
 * the caller can check each member's keys against the matching member of the
 * TypeScript union instead of against the flattened union.
 *
 * WHAT IT DOES NOT READ — a shape reachable only through one of these is
 * invisible, and nothing below fails when one is added:
 *   - `$ref` / `$defs` are not resolved. (The canonical uses none today. A
 *     `$ref` REPLACING an inline shape does fail the ledger, as a shrink.)
 *   - `not`, `dependentSchemas`, `prefixItems`, `contains`, `propertyNames`,
 *     `unevaluatedProperties` and `unevaluatedItems` subschemas.
 *   - A `oneOf` / `anyOf` whose members do NOT share a `const` discriminator
 *     gets the flattened key check only: a key the schema adds on one member is
 *     satisfied by a type that carries it on any member.
 */
function schemaShapes(root: unknown): SchemaShapes {
  const keys = new Map<string, Set<string>>();
  const variants = new Map<string, SchemaVariant[]>();
  const join = (path: string, seg: string) => (path === '' ? seg : `${path}.${seg}`);
  const isObj = (v: unknown): v is Record<string, unknown> =>
    typeof v === 'object' && v !== null && !Array.isArray(v);
  const composed = (n: Record<string, unknown>): Record<string, unknown>[] => [
    ...(['allOf', 'oneOf', 'anyOf'] as const).flatMap((k) =>
      Array.isArray(n[k]) ? (n[k] as unknown[]).filter(isObj) : [],
    ),
    ...(['if', 'then', 'else'] as const).flatMap((k) => (isObj(n[k]) ? [n[k]] : [])),
  ];
  /** The node plus everything composed into it, to any depth. */
  const expand = (n: Record<string, unknown>): Record<string, unknown>[] => [
    n,
    ...composed(n).flatMap(expand),
  ];
  const ownKeys = (n: Record<string, unknown>): string[] =>
    isObj(n.properties) ? Object.keys(n.properties) : [];
  const keysOf = (n: Record<string, unknown>): string[] => expand(n).flatMap(ownKeys);
  const constOf = (member: Record<string, unknown>, key: string): { value: unknown } | null => {
    const prop = isObj(member.properties) ? member.properties[key] : undefined;
    return isObj(prop) && 'const' in prop ? { value: prop.const } : null;
  };
  const variantsOf = (n: Record<string, unknown>): SchemaVariant[] =>
    (['oneOf', 'anyOf'] as const).flatMap((k) => {
      const members = Array.isArray(n[k]) ? (n[k] as unknown[]).filter(isObj) : [];
      const key = members[0]
        ? ownKeys(members[0]).find((c) => members.every((m) => constOf(m, c) !== null))
        : undefined;
      if (key === undefined) return [];
      return members.map((m) => ({ key, value: constOf(m, key)!.value, keys: keysOf(m) }));
    });
  const walk = (n: unknown, path: string): void => {
    if (!isObj(n)) return;
    const nodes = expand(n);
    const found = nodes.flatMap(ownKeys);
    if (found.length > 0) {
      const set = keys.get(path) ?? new Set<string>();
      found.forEach((k) => set.add(k));
      keys.set(path, set);
    }
    const discriminated = nodes.flatMap(variantsOf);
    if (discriminated.length > 0) {
      variants.set(path, [...(variants.get(path) ?? []), ...discriminated]);
    }
    for (const node of nodes) {
      if (isObj(node.properties)) {
        for (const [k, v] of Object.entries(node.properties)) walk(v, join(path, k));
      }
      if (isObj(node.patternProperties)) {
        for (const v of Object.values(node.patternProperties)) walk(v, join(path, '*'));
      }
      if (isObj(node.additionalProperties)) walk(node.additionalProperties, join(path, '*'));
      if (isObj(node.items)) walk(node.items, `${path}[]`);
    }
  };
  walk(root, '');
  return { keys, variants };
}

/**
 * The OBJECT members of the type reached by `path` from `BlockManifestV1`
 * (`''` is the manifest itself), via the COMPILER (not a source regex), so a
 * type alias, a union or a `Record<string, X>` resolves the same way an inline
 * literal passed to `defineBlock` is checked. A union yields one entry per
 * object member; a primitive (`string[]`'s element) yields none, so a schema
 * shape cannot be "typed" by `String.prototype`. Returns `null` when the path
 * does not resolve to any object type, which the callers report by name.
 */
let compiled: { checker: ts.TypeChecker; decl: ts.InterfaceDeclaration } | null | undefined;
function typeMembersAt(path: string): { checker: ts.TypeChecker; members: ts.Type[] } | null {
  if (compiled === undefined) {
    const file = fileURLToPath(new URL('../../src/blocks/types.ts', import.meta.url));
    const program = ts.createProgram([file], {
      strict: true,
      noEmit: true,
      target: ts.ScriptTarget.ES2022,
      module: ts.ModuleKind.ESNext,
      moduleResolution: ts.ModuleResolutionKind.Bundler,
      skipLibCheck: true,
    });
    const decl = program
      .getSourceFile(file)
      ?.statements.find(
        (s): s is ts.InterfaceDeclaration =>
          ts.isInterfaceDeclaration(s) && s.name.text === 'BlockManifestV1',
      );
    compiled = decl ? { checker: program.getTypeChecker(), decl } : null;
  }
  if (!compiled) return null;
  const { checker, decl } = compiled;
  // Each step reads every UNION MEMBER on its own, so a key one member carries
  // (a private-only `extends`) resolves; `getPropertyOfType` on the union itself
  // finds only a key every member carries.
  const split = (x: ts.Type): ts.Type[] => {
    const nn = checker.getNonNullableType(x);
    return nn.isUnion() ? nn.types : [nn];
  };
  let atPath: ts.Type[] = split(checker.getTypeAtLocation(decl.name));
  for (const seg of path === '' ? [] : path.split(/\.|(?=\[\])/)) {
    const next: ts.Type[] = [];
    for (const t of atPath) {
      let n: ts.Type | undefined;
      if (seg === '*') {
        n = checker.getIndexInfoOfType(t, ts.IndexKind.String)?.type;
      } else if (seg === '[]') {
        n = checker.isArrayType(t) ? checker.getTypeArguments(t as ts.TypeReference)[0] : undefined;
      } else {
        const sym = checker.getPropertyOfType(t, seg);
        n = sym ? checker.getTypeOfSymbolAtLocation(sym, decl) : undefined;
      }
      if (n) next.push(...split(n));
    }
    if (next.length === 0) return null;
    atPath = next;
  }
  const members = [...new Set(atPath)].filter((m) => m.flags & ts.TypeFlags.Object);
  return members.length > 0 ? { checker, members } : null;
}

/**
 * The property names TypeScript gives the type at `path`. A union contributes
 * every member's keys; {@link typeVariantKeysAt} is the per-member read.
 */
function typeKeysAt(path: string): Set<string> | null {
  const at = typeMembersAt(path);
  if (!at) return null;
  return new Set(at.members.flatMap((m) => at.checker.getPropertiesOfType(m).map((p) => p.name)));
}

/**
 * The property names of the ONE union member at `path` whose `key` property is
 * the literal `value` (`type: 'number'`), or `null` when no member is.
 */
function typeVariantKeysAt(path: string, key: string, value: unknown): Set<string> | null {
  const at = typeMembersAt(path);
  if (!at) return null;
  const { checker, members } = at;
  const literal = (t: ts.Type): unknown =>
    t.isLiteral() ? t.value : t.flags & ts.TypeFlags.BooleanLiteral ? checker.typeToString(t) === 'true' : undefined;
  const member = members.find((m) => {
    const sym = checker.getPropertyOfType(m, key);
    return sym !== undefined && literal(checker.getTypeOfSymbol(sym)) === value;
  });
  return member ? new Set(checker.getPropertiesOfType(member).map((p) => p.name)) : null;
}

/**
 * `$schema` is a JSON-Schema META key, not a manifest field — a manifest may
 * carry it to name the schema it validates against, and the TYPE should not.
 */
const ROOT_META_ONLY = ['$schema'];

/**
 * Every key the schema declares on a shape (the root included) that the type
 * at the same path does not carry, as `path.key`; a shape whose path resolves
 * to no object type is reported once, by path. For a discriminated union each
 * member's keys are checked against the matching TypeScript member, reported
 * as `path[key="value"].name`.
 *
 * DELIBERATELY ONE-WAY (schema keys ⊆ typed keys, not equality): this repo
 * types a new field before the published schema carries it, so a type with a
 * key the bytes do not have yet is the normal state for a while, and an exact
 * match would turn that window red.
 */
function untypedSchemaKeys({ keys, variants }: SchemaShapes): string[] {
  const untyped: string[] = [];
  const at = (path: string, k: string) => (path === '' ? k : `${path}.${k}`);
  for (const path of [...keys.keys()].sort()) {
    const schemaKeys = keys.get(path)!;
    const typed = typeKeysAt(path);
    if (typed === null || typed.size === 0) {
      untyped.push(`${path} (no object type resolves at this path from BlockManifestV1)`);
      continue;
    }
    for (const k of schemaKeys) {
      if (path === '' && ROOT_META_ONLY.includes(k)) continue;
      if (!typed.has(k)) untyped.push(at(path, k));
    }
    for (const variant of variants.get(path) ?? []) {
      const label = `${path}[${variant.key}=${JSON.stringify(variant.value)}]`;
      const member = typeVariantKeysAt(path, variant.key, variant.value);
      if (member === null) {
        untyped.push(`${label} (no union member with that ${variant.key} at this path)`);
        continue;
      }
      for (const k of variant.keys) {
        if (!member.has(k) && typed.has(k)) untyped.push(`${label}.${k}`);
      }
    }
  }
  return untyped;
}

describe('lockstep with the vendored schema (INVARIANT GUARDS — green before this change too)', () => {
  const schema = loadCanonicalSchema() as {
    required: string[];
    properties: Record<string, { maxLength?: number; items?: { enum?: string[] } }>;
  };

  it('BLOCK_TAGLINE_MAX_LENGTH equals the canonical tagline bound', () => {
    expect(BLOCK_TAGLINE_MAX_LENGTH).toBe(schema.properties.tagline?.maxLength);
  });

  it('the canonical requires exactly five fields', () => {
    expect([...schema.required].sort()).toEqual(
      ['blockId', 'contentRating', 'name', 'scopes', 'version'].sort(),
    );
  });

  /**
   * 🔴 RE-INSTATES A GUARD A REFACTOR DROPPED, rather than adding a new one.
   * `test/blocks/schema-parity.test.ts` carried this claim — *"DRIFT GUARD: the
   * schema's scope enum is EXACTLY the SDK's BLOCK_SCOPES set. If either side
   * gains/loses a scope without the other, this fails"* — until `d41293d`
   * (#352) deleted that file, rewriting schema-parity as an Ajv-backed
   * DIFFERENTIAL which judges FIXTURES rather than constant sets. This
   * assertion went as collateral. (`BLOCK_CATEGORIES` ↔ the schema's `category`
   * enum died in the same move and is NOT restored here.)
   *
   * ⚠ NOT byte-for-byte the same assertion, and the difference is the one this
   * block argues about: the historic form compared two `Set`s, which
   * structurally cannot see a duplicate. The sorted-array form below can, which
   * is why the duplicate case below it is a real addition rather than something
   * that was previously guarded and lost.
   *
   * It is not redundant with the `describe('BLOCK_SCOPES')` in
   * `test/blocks/scopes.test.ts`: that one compares `BLOCK_SCOPES` against
   * `CANONICAL_BLOCK_SCOPES`, a literal transcription kept in that same file,
   * so both halves move in a single edit. This crosses to the VENDORED SCHEMA —
   * a separately re-vendored artifact, and the thing that actually validates a
   * manifest. Measured: removing a non-shipped scope from the schema alone
   * fails ONLY this assertion, with the other suite green.
   *
   * Why it has teeth beyond documentation: `BLOCK_SCOPES` is a live enforcement
   * surface in a second package — `civitai-blocks-react`'s
   * `src/internal/consent.ts` builds `isKnownBlockScope` from
   * `Object.values(BLOCK_SCOPES)` — while the server and `defineBlock` gate on
   * the schema enum. Divergence means a scope the server grants that
   * blocks-react rejects as unknown.
   */
  it('every canonical top-level property is TYPED on BlockManifestV1 — fails when the schema grows', () => {
    // 🔴 THE GAP THIS CLOSES, MEASURED: the canonical schema carried `goods` while
    // `BlockManifestV1` did not, so `defineBlock`'s own documented inline-literal
    // form rejected a goods declaration with TS2353 while Ajv accepted the same
    // manifest loaded from a JSON file. Nothing could see it — the check below
    // this one pins the scopes ENUM against BLOCK_SCOPES, and nothing pinned the
    // schema's PROPERTY SET against the interface's KEYS.
    //
    // Read from the TypeScript SOURCE rather than a hand-written list, so the
    // ledger cannot drift from the type it claims to describe. (Deliberately
    // the source and not `dist/blocks/types.d.ts`: the emitted declarations are
    // a build artifact this suite must not require, and `defineBlock`'s
    // inline-literal form is checked against the source anyway.)
    const src = readFileSync(
      new URL('../../src/blocks/types.ts', import.meta.url),
      'utf8',
    );
    const body = interfaceBody(src, 'BlockManifestV1');
    // Positive control on the parse, the same one the nested test applies to
    // each shape it resolves: an empty body makes EVERY property check below
    // "match nothing" and report clean, so a renamed or reformatted interface
    // would silently retire this guard rather than fail it.
    expect(body, 'interface BlockManifestV1 not found in types.ts').not.toBe('');
    // `$schema` is a JSON-Schema META key, not a manifest field — a manifest may
    // carry it to name the schema it validates against, and the TYPE should not.
    // Named as the one exception rather than widening the filter until it passes:
    // an unexplained allowlist is how this class of guard goes quiet.
    const META_ONLY = ['$schema'];
    const schemaProps = Object.keys(schema.properties ?? {}).filter(
      (k) => !META_ONLY.includes(k),
    );
    expect(schemaProps.length).toBeGreaterThan(5); // positive control on the read
    const untyped = schemaProps.filter(
      (k) => !new RegExp(`^\\s{2}${k}\\??:`, 'm').test(body),
    );
    expect(untyped, 'canonical properties with no BlockManifestV1 key').toEqual([]);
  });

  /**
   * 🔴 THE SAME GAP, ONE LEVEL DOWN — and the level where it is most likely to
   * reopen. The guard above is TOP-LEVEL only, so adding
   * `goods.items.properties.badgeUrl` to the vendored schema passed a fully
   * green suite while `defineBlock` rejected the very same manifest with
   * TS2353: exactly the failure class this change exists to close, just nested.
   * `goods[]` is the newest of these shapes and the likeliest to grow.
   *
   * Nothing here is hand-listed except the LEDGER below. The nested shapes are
   * DERIVED from the schema (any top-level property that is an object with
   * `properties`, or an array whose `items` is), and the interface that types
   * each one is read off `BlockManifestV1`'s own declaration — so a shape the
   * schema grows is covered the moment someone extends the ledger, rather than
   * needing a new test written for it.
   */
  it('every canonical NESTED property is TYPED on the interface that models it', () => {
    const src = readFileSync(new URL('../../src/blocks/types.ts', import.meta.url), 'utf8');
    const manifestBody = interfaceBody(src, 'BlockManifestV1');
    expect(manifestBody, 'interface BlockManifestV1 not found in types.ts').not.toBe('');

    /**
     * Top-level schema properties whose value shape carries its own
     * `properties` — directly, or as an array's `items`.
     *
     * 🔴 KEYED ON `properties`, NOT ON `type === 'object'`, and the difference
     * is what the ledger below is worth. JSON Schema does not require `type`,
     * so a nested shape written without it — the common form once a schema
     * starts composing — would not have been collected, the ledger would still
     * have matched its expected keys, and the TS2353 gap this test exists
     * to close would have reopened silently. A shape's own `properties` is the
     * thing this test actually reads, so it is the right thing to select on.
     *
     * ⚠️ RESIDUAL, AND DELIBERATELY NOT PAPERED OVER: a nested object reached
     * through `$ref`, `oneOf`, `anyOf` or `allOf` carries no inline
     * `properties`, so it is still invisible here and the ledger would still
     * match. The canonical schema composes no FIRST-LEVEL shape that way today
     * (measured: the shapes ledgered below are the complete first-level set). Resolving
     * them needs a real schema walk rather than a wider predicate, and the
     * honest statement is that this guard covers INLINE shapes only — so the
     * "fails when the set GROWS" claim below is scoped to those. (Below the
     * first level — and for first-level shapes too — composition IS read: see
     * the walker test further down and the limits stated on `schemaShapes`.)
     */
    const nested: { key: string; props: string[] }[] = [];
    for (const [key, def] of Object.entries(schema.properties ?? {})) {
      const shape = def as unknown as {
        properties?: Record<string, unknown>;
        items?: { properties?: Record<string, unknown> };
      };
      const objectShape =
        shape && typeof shape === 'object' && 'properties' in shape && shape.properties
          ? shape.properties
          : shape?.items &&
              typeof shape.items === 'object' &&
              'properties' in shape.items &&
              shape.items.properties
            ? shape.items.properties
            : null;
      if (objectShape) nested.push({ key, props: Object.keys(objectShape) });
    }

    // 🔴 LEDGER, not a filter. It fails when the set of INLINE nested shapes
    // GROWS (the schema gained one nobody has looked at) AND when it SHRINKS
    // (the derivation stopped finding them, which would make every assertion
    // below vacuous — the failure mode a plain `forEach` over an empty list
    // cannot show). It cannot see a shape composed via `$ref`/`oneOf`/`anyOf`;
    // see the derivation's note above.
    //
    // A `TYPED_AHEAD` shape is expected only once the vendored schema carries
    // it; see that list for why it exists.
    const LEDGER = ['analytics', 'goods', 'iframe', 'page', 'storage', 'targets'];
    const present = new Set(Object.keys(schema.properties ?? {}));
    const expected = [...LEDGER, ...TYPED_AHEAD.filter((k) => present.has(k))].sort();
    expect(
      nested.map((n) => n.key).sort(),
      'nested object shapes in the canonical schema',
    ).toEqual(expected);

    const untyped: string[] = [];
    for (const { key, props } of nested) {
      // `goods?: BlockManifestGood[];` → `BlockManifestGood`. An INLINE object
      // literal captures nothing, which fails the next assertion by name rather
      // than silently skipping the shape.
      const named = new RegExp(`^\\s{2}${key}\\??:\\s*([A-Za-z_$][\\w$]*)`, 'm').exec(manifestBody);
      expect(named?.[1], `BlockManifestV1.${key} must be typed by a named interface`).toBeTruthy();
      const nestedBody = interfaceBody(src, named![1]);
      // Positive control on the parse: a typo'd or renamed interface yields an
      // empty body, under which EVERY property below "matches nothing" and the
      // whole shape would report clean.
      expect(nestedBody, `interface ${named![1]} not found in types.ts`).not.toBe('');
      for (const p of props) {
        if (!new RegExp(`^\\s{2}${p}\\??:`, 'm').test(nestedBody)) {
          untyped.push(`${key}.${p} (missing on ${named![1]})`);
        }
      }
    }
    expect(untyped, 'canonical nested properties with no interface key').toEqual([]);
  });

  /**
   * 🔴 THE SAME GAP, AT ANY DEPTH. The two tests above read one level of
   * inline `properties`. `analytics` is the first canonical shape that nests
   * further through `patternProperties` (a map keyed by event name) and
   * `allOf` → `oneOf` (the property-declaration union), so a canonical that
   * added `analytics.events.<name>.category` kept the whole suite green while
   * `defineBlock`'s inline form rejected `category` with TS2353 and Ajv
   * accepted it. This walks every shape the schema declares, the root and the
   * first level included, and checks its keys against the type the COMPILER
   * resolves at the same path.
   *
   * What the walker reads and what it does not is stated once, on
   * `schemaShapes`. The synthetic cases in the next `describe` are what show
   * each kind of composition is actually reached.
   */
  it('every canonical property the shape walker reaches, at any depth, is TYPED', () => {
    const shapes = schemaShapes(schema);
    // Positive controls on the walker: it must find the root, the first-level
    // shapes the test above ledgers, and the one discriminated union, or the
    // assertions below are about an empty map.
    expect(shapes.keys.has('') && shapes.keys.has('iframe') && shapes.keys.has('goods[]')).toBe(true);
    expect(shapes.variants.get('analytics.events.*.properties.*')?.map((v) => v.value)).toEqual([
      'enum',
      'number',
      'boolean',
    ]);

    expect(shapePaths(shapes), 'object shapes in the canonical schema').toEqual(
      expectedShapePaths(shapes.keys, SHAPE_LEDGER, DEEP_TYPED_AHEAD),
    );
    expect(untypedSchemaKeys(shapes), 'canonical properties with no type key').toEqual([]);
  });

  it('the type resolver follows each path kind to the right type (positive control)', () => {
    // The deep test already fails on a path that resolves to nothing. This
    // pins that the resolver follows each path KIND to the right type — the
    // root, a map value (`*`), a union's members, an array's items (`[]`) —
    // rather than to some other non-empty type. `arrayContaining`, not
    // equality: the key check is one-way, so the type may carry a key the
    // schema does not have yet.
    expect([...(typeKeysAt('') ?? [])]).toEqual(expect.arrayContaining(['blockId', 'analytics']));
    expect([...(typeKeysAt('analytics.events.*') ?? [])]).toEqual(
      expect.arrayContaining(['description', 'properties']),
    );
    expect([...(typeKeysAt('analytics.events.*.properties.*') ?? [])]).toEqual(
      expect.arrayContaining(['type', 'values']),
    );
    expect([...(typeKeysAt('goods[]') ?? [])]).toContain('priceBuzz');
    expect([...(typeKeysAt('targets[]') ?? [])]).toContain('slotId');
    expect(typeKeysAt('analytics.nope.*')).toBeNull();
    // A primitive is not an object shape: `scopes[]` is a string, and its
    // `String.prototype` members must not count as typed keys.
    expect(typeKeysAt('scopes[]')).toBeNull();

    // One union MEMBER, selected by its discriminator literal.
    const decl = 'analytics.events.*.properties.*';
    expect([...(typeVariantKeysAt(decl, 'type', 'enum') ?? [])].sort()).toEqual(['type', 'values']);
    expect([...(typeVariantKeysAt(decl, 'type', 'number') ?? [])]).toEqual(['type']);
    expect(typeVariantKeysAt(decl, 'type', 'string')).toBeNull();
  });

  it('the scopes enum holds exactly BLOCK_SCOPES — fails if either side grows OR shrinks', () => {
    const schemaEnum = schema.properties.scopes?.items?.enum;
    // Positive control. A moved JSON path yields `undefined`, which would throw
    // an opaque TypeError below; this names the failure instead. It is a
    // DIAGNOSTIC, not additional coverage — say so rather than counting it.
    expect(Array.isArray(schemaEnum)).toBe(true);
    expect(schemaEnum!.length).toBeGreaterThan(0);

    // Sorted arrays, not Sets: the failure output then names the offending
    // strings on both sides.
    expect([...schemaEnum!].sort()).toEqual([...Object.values(BLOCK_SCOPES)].sort());
  });

  /**
   * 🔴 NOT SUBSUMED BY THE ASSERTION ABOVE — an audit argued it was, and the
   * argument is refutable by counter-example, so it is recorded here rather
   * than re-litigated. Two `BLOCK_SCOPES` KEYS may legally share one VALUE
   * (`{ X: 'a', Y: 'a' }`), so against a schema enum `['a','a','b']` the sorted
   * arrays are EQUAL and the equality above passes while a duplicate exists.
   * This is the only assertion that fires in that state.
   */
  it('the scopes enum has no duplicates', () => {
    // 🔴 NO `?? []` DEFAULT, deliberately. An empty array satisfies
    // `Set(x).size === x.length` trivially, so defaulting would make this pass
    // vacuously under exactly the failure its sibling's positive control exists
    // to catch — a moved JSON path. Measured: with `?? []` and the path moved
    // to `.oneOfEnum`, this test alone reported PASS.
    const schemaEnum = schema.properties.scopes?.items?.enum;
    expect(Array.isArray(schemaEnum)).toBe(true);
    expect(new Set(schemaEnum!).size).toBe(schemaEnum!.length);
  });
});

/**
 * The shape walker and its ledger, exercised on SYNTHETIC MUTATIONS of the
 * canonical (a `structuredClone`; the vendored file is never touched).
 *
 * The real canonical can only show the walker is green today. Each case here
 * adds one thing the real schema does not have, in one kind of place — a
 * member of a member, an array's `items` behind an `anyOf`, a `then`, an
 * `else`, an `if`, the root's own `then` — and pins exactly which shape path
 * appears and which key is reported untyped. Skip a composition kind in
 * `schemaShapes` and the case for that kind goes red.
 */
/**
 * 🔴 The walker above does not resolve `$ref`, but a storage collection's `hook`, `readHook`,
 * `extends`, `schema` and each `migrations` op are declared ONLY through `$ref` into `$defs`.
 * So a key or a discriminated member added inside one of those `$defs` was invisible to it:
 * the re-vendor that brought the fifth migration op, `erase` (civitai/civitai#10932), went
 * green while `BlockStorageMigrationOp` had no `erase` member and tsc refused one that Ajv
 * accepted. This walks each `$def` a collection property references (directly, or through
 * `items`) with the same `schemaShapes`, re-rooted at the property's path, and runs the same
 * one-way check (`untypedSchemaKeys`) against the type there, member by member for a union
 * discriminated on a `const`. Not followed: a `$ref` nested inside a `$def` (the collection
 * `schema` references itself); the ledger below pins which sites are reached.
 */
describe('lockstep with the vendored schema: collection fields reached through $ref', () => {
  const COLLECTION = '^[a-z][a-z0-9_]{0,31}$';
  /** Every `$ref` site under a collection, as `path → $def name`. Exact, so it cannot shrink silently. */
  const REF_SITES: Record<string, string> = {
    'storage.collections.*.extends': 'storageCollectionExtends',
    'storage.collections.*.hook': 'storageCollectionHook',
    'storage.collections.*.migrations[]': 'storageMigrationOp',
    'storage.collections.*.readHook': 'storageCollectionReadHook',
    'storage.collections.*.schema': 'storageCollectionSchema',
  };

  function refSites(): Record<string, string> {
    const canonical = loadCanonicalSchema() as {
      properties: { storage: { properties: { collections: { patternProperties: Record<string, { properties: Record<string, unknown> }> } } } };
    };
    const props = canonical.properties.storage.properties.collections.patternProperties[COLLECTION]!.properties;
    const refOf = (n: unknown): string | null => {
      const ref = (n as { $ref?: unknown } | undefined)?.$ref;
      return typeof ref === 'string' && ref.startsWith('#/$defs/') ? ref.slice('#/$defs/'.length) : null;
    };
    const out: Record<string, string> = {};
    for (const [key, node] of Object.entries(props)) {
      const direct = refOf(node);
      if (direct) out[`storage.collections.*.${key}`] = direct;
      const viaItems = refOf((node as { items?: unknown } | undefined)?.items);
      if (viaItems) out[`storage.collections.*.${key}[]`] = viaItems;
    }
    return out;
  }

  /** `schemaShapes` of each referenced `$def`, every path re-rooted under its site. */
  function refShapes(sites: Record<string, string>): SchemaShapes {
    const defs = (loadCanonicalSchema() as { $defs: Record<string, unknown> }).$defs;
    const keys = new Map<string, Set<string>>();
    const variants = new Map<string, SchemaVariant[]>();
    for (const [site, def] of Object.entries(sites)) {
      const shapes = schemaShapes(defs[def]);
      const under = (p: string) => (p === '' ? site : p.startsWith('[]') ? `${site}${p}` : `${site}.${p}`);
      for (const [p, k] of shapes.keys) keys.set(under(p), k);
      for (const [p, v] of shapes.variants) variants.set(under(p), v);
    }
    return { keys, variants };
  }

  it('LEDGER: the $ref sites under a collection are exactly these', () => {
    expect(refSites()).toEqual(REF_SITES);
  });

  it('every key and every discriminated member of each referenced $def is TYPED at its site', () => {
    expect(untypedSchemaKeys(refShapes(refSites()))).toEqual([]);
  });

  it('CONTROL: a migration op the type has no member for is reported', () => {
    const shapes = refShapes({ 'storage.collections.*.migrations[]': 'storageMigrationOp' });
    const ops = shapes.variants.get('storage.collections.*.migrations[]') ?? [];
    expect(ops.map((v) => v.value)).toEqual(['default', 'rename', 'remove', 'erase', 'acknowledge']);
    ops.push({ key: 'op', value: 'purge', keys: ['op', 'path'] });
    expect(untypedSchemaKeys(shapes)).toEqual([
      'storage.collections.*.migrations[][op="purge"] (no union member with that op at this path)',
    ]);
  });
});

describe('the shape walker on synthetic schemas (guards on the guard above)', () => {
  // A JSON schema, edited by path.
  type Node = Record<string, any>;
  const NAME = '^[a-z][a-z0-9_]{0,63}$';
  const eventOf = (s: Node): Node => s.properties.analytics.properties.events.patternProperties[NAME];
  const declOf = (s: Node): Node => eventOf(s).properties.properties.patternProperties[NAME];
  const membersOf = (s: Node): Node[] => declOf(s).allOf[1].oneOf;
  const mutated = (edit: (s: Node) => void) => {
    const s = structuredClone(loadCanonicalSchema()) as Node;
    edit(s);
    return schemaShapes(s);
  };
  const DECL = 'analytics.events.*.properties.*';
  const NO_TYPE = '(no object type resolves at this path from BlockManifestV1)';

  it('CONTROL: the helpers reach the nodes they name, and the unmutated clone is clean', () => {
    const s = structuredClone(loadCanonicalSchema()) as Node;
    expect(Object.keys(eventOf(s).properties)).toEqual(['description', 'properties']);
    expect(membersOf(s).map((m) => m.properties.type.const)).toEqual(['enum', 'number', 'boolean']);
    const shapes = mutated(() => {});
    expect(shapePaths(shapes)).toEqual([...SHAPE_LEDGER].sort());
    expect(untypedSchemaKeys(shapes)).toEqual([]);
  });

  const cases: Array<[string, (s: Node) => void, string[], string[]]> = [
    [
      'a nested object shape on a member of a member (the `number` branch)',
      (s) => {
        membersOf(s)[1]!.properties.range = { type: 'object', properties: { min: { type: 'number' } } };
      },
      [`${DECL}.range`],
      [`${DECL}.range`, `${DECL}.range ${NO_TYPE}`],
    ],
    [
      "an array's `items` becoming an `anyOf` with an object member",
      (s) => {
        membersOf(s)[0]!.properties.values.items = {
          anyOf: [{ type: 'string' }, { type: 'object', properties: { label: { type: 'string' } } }],
        };
      },
      [`${DECL}.values[]`],
      [`${DECL}.values[] ${NO_TYPE}`],
    ],
    [
      'a key under `then` on the event shape',
      (s) => {
        eventOf(s).if = { required: ['description'] };
        eventOf(s).then = { properties: { category: { type: 'string' } } };
      },
      [],
      ['analytics.events.*.category'],
    ],
    [
      'a key under `else` on `analytics`',
      (s) => {
        s.properties.analytics.if = { required: ['events'] };
        s.properties.analytics.else = { properties: { disabled: { type: 'boolean' } } };
      },
      [],
      ['analytics.disabled'],
    ],
    [
      'a key named only by an `if` condition',
      (s) => {
        eventOf(s).if = { properties: { kind: { const: 'timed' } } };
      },
      [],
      ['analytics.events.*.kind'],
    ],
    [
      'a whole new object shape under the ROOT `then`',
      (s) => {
        s.allOf[0].then.properties = {
          build: { type: 'object', properties: { cache: { type: 'boolean' } } },
        };
      },
      ['build'],
      ['build', `build ${NO_TYPE}`],
    ],
    [
      'a key added to ONE union member that the type carries only on ANOTHER',
      (s) => {
        membersOf(s)[1]!.properties.values = { type: 'array' };
      },
      [],
      [`${DECL}[type="number"].values`],
    ],
    [
      'a new union member the type has no member for',
      (s) => {
        membersOf(s).push({ type: 'object', properties: { type: { const: 'string' } } });
      },
      [],
      [`${DECL}[type="string"] (no union member with that type at this path)`],
    ],
  ];

  it.each(cases)('GROWTH: %s', (_label, edit, newPaths, untyped) => {
    const shapes = mutated(edit);
    expect(shapePaths(shapes)).toEqual([...SHAPE_LEDGER, ...newPaths].sort());
    expect(untypedSchemaKeys(shapes)).toEqual(untyped);
  });

  it('SHRINK: a shape the walker stops finding leaves the ledger unequal', () => {
    const shapes = mutated((s) => {
      delete eventOf(s).properties.properties;
    });
    expect(shapePaths(shapes)).toEqual([...SHAPE_LEDGER].filter((p) => p !== DECL).sort());
  });

  /**
   * `DEEP_TYPED_AHEAD` is empty, so the real ledger cannot show the mechanism
   * works. These do, with a synthetic list: an entry is expected exactly when
   * the schema carries that PATH — including a new shape under a key the
   * schema already has, which a filter on the top-level key could not exempt.
   */
  describe('the typed-ahead mechanism (synthetic list)', () => {
    const AHEAD = [`${DECL}.range`];
    const withRange = () =>
      mutated((s) => {
        membersOf(s)[1]!.properties.range = { type: 'object', properties: { min: { type: 'number' } } };
      });

    it('a typed-ahead path the schema does NOT carry yet is not expected', () => {
      const shapes = mutated(() => {});
      expect(shapePaths(shapes)).toEqual(expectedShapePaths(shapes.keys, SHAPE_LEDGER, AHEAD));
    });

    it('a typed-ahead path the schema DOES carry is expected, under an existing top-level key', () => {
      const shapes = withRange();
      expect(shapePaths(shapes)).toEqual(expectedShapePaths(shapes.keys, SHAPE_LEDGER, AHEAD));
      expect(expectedShapePaths(shapes.keys, SHAPE_LEDGER, AHEAD)).toContain(`${DECL}.range`);
    });

    it('CONTROL: without the typed-ahead entry the same schema fails the ledger', () => {
      const shapes = withRange();
      expect(shapePaths(shapes)).not.toEqual(expectedShapePaths(shapes.keys, SHAPE_LEDGER, []));
    });
  });
});
