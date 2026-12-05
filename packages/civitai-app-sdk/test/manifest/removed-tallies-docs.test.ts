import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

import ts from 'typescript';
import { describe, expect, it } from 'vitest';

import { KNOWN_GAPS } from '../../src/manifest/defineBlock.js';

/**
 * civitai.com removed counters, marks and `write: "none"` (civitai/civitai#10391). The manifest
 * types KEEP them, because a collection that already declares one may keep it, so the type
 * system cannot pin the removal: these pin the DOCS instead, against the vendored canonical
 * schema (itself byte-pinned to civitai.com by `scripts/check-canonical-schema.sh`).
 *
 * The `@deprecated` text of `counters` and `marks` must be the canonical description's opening,
 * word for word (whitespace normalised), so the two cannot drift apart: a reworded canonical
 * fails here until the types follow it.
 */

const norm = (s: string) => s.replace(/\s+/g, ' ').trim();

const TYPES = fileURLToPath(new URL('../../src/blocks/types.ts', import.meta.url));
const source = ts.createSourceFile(TYPES, readFileSync(TYPES, 'utf8'), ts.ScriptTarget.Latest, true);

function member(iface: string, name: string): ts.PropertySignature {
  let found: ts.PropertySignature | undefined;
  source.forEachChild((node) => {
    if (ts.isInterfaceDeclaration(node) && node.name.text === iface) {
      for (const m of node.members) {
        if (ts.isPropertySignature(m) && m.name.getText(source) === name) found = m;
      }
    }
  });
  if (!found) throw new Error(`${iface}.${name} not found in types.ts`);
  return found;
}

const docOf = (m: ts.PropertySignature) =>
  norm(ts.getJSDocCommentsAndTags(m).map((d) => d.getText(source).replace(/^\s*\/?\*+\/?/gm, ' ')).join(' '));

const deprecatedOf = (m: ts.PropertySignature) => {
  const tag = ts.getJSDocTags(m).find((t) => t.tagName.text === 'deprecated');
  return tag === undefined ? undefined : norm(ts.getTextOfJSDocComment(tag.comment) ?? '');
};

const canonical = JSON.parse(
  readFileSync(fileURLToPath(new URL('../../schemas/app-block/v1.json', import.meta.url)), 'utf8'),
) as { properties: { storage: { properties: { collections: { patternProperties: Record<string, { properties: Record<string, { description: string; deprecated?: boolean }> }> } } } } };
const collection = Object.values(canonical.properties.storage.properties.collections.patternProperties)[0]!.properties;

describe('counters, marks and write "none" are documented as REMOVED', () => {
  it.each(['counters', 'marks'])('%s: @deprecated, and its text opens the canonical description word for word', (name) => {
    const text = deprecatedOf(member('BlockStorageSharedCollectionDeclaration', name));
    expect(text, `${name} has no @deprecated tag`).toBeDefined();
    expect(text!.startsWith('REMOVED — use a viewer-keyed collection (`keyedBy`) instead')).toBe(true);
    // Not a fragment: it carries the whole "serves none / refuses a new one" statement.
    expect(text!.length).toBeGreaterThan(250);
    expect(collection[name]!.deprecated).toBe(true);
    expect(norm(collection[name]!.description).startsWith(text!)).toBe(true);
  });

  it("write: the 'none' bullet is the canonical's REMOVED statement", () => {
    const doc = docOf(member('BlockStorageSharedCollectionDeclaration', 'write'));
    const bullet =
      "`'none'` — REMOVED (it existed for counters, which were removed): civitai.com refuses it on a collection that the " +
      "app's previous approved version did not already declare with `'none'`, and serves a collection that keeps it " +
      "READ-ONLY (nobody creates, updates or deletes its documents). Use `'own'` with `keyedBy` (a viewer-keyed " +
      'collection) instead.';
    expect(doc).toContain(bullet);
    // The same statement, in the canonical's quoting.
    const asCanonical = bullet.replace(/`'(\w+)'`/g, '"$1"').replace('"none" — REMOVED', '"none" is REMOVED');
    expect(norm(collection.write!.description)).toContain(asCanonical);
    // The text that presented them as live is gone.
    expect(doc).not.toContain('viewers only increment');
    expect(doc).not.toContain('can still mark and count');
  });

  it('KNOWN_GAPS names them as removed and refused at submit', () => {
    expect(norm(KNOWN_GAPS['storage-server-only-rules'])).toContain(
      '`counters`, `marks` and `write` "none" are REMOVED (civitai.com serves none of them and refuses one a ' +
        "collection did not already declare in the app's previous approved version; use a viewer-keyed " +
        'collection, `keyedBy`, instead)',
    );
  });
});

/**
 * `hook`, `readHook` and `extends` are switched ON and rolled out per submitting account
 * (civitai/civitai#11364 reworded the canonical from RESERVED). Each sentence is pinned WHOLE,
 * and must be in BOTH the vendored canonical and the types' docs: a canonical reword, or a type
 * doc that still says RESERVED, is red here.
 */
const interfaceDoc = (iface: string) => {
  let found: ts.InterfaceDeclaration | undefined;
  source.forEachChild((node) => {
    if (ts.isInterfaceDeclaration(node) && node.name.text === iface) found = node;
  });
  if (!found) throw new Error(`${iface} not found in types.ts`);
  return norm(ts.getJSDocCommentsAndTags(found).map((d) => d.getText(source).replace(/^\s*\/?\*+\/?/gm, ' ')).join(' '));
};

const ROLLOUT = {
  hook:
    'Optional, in a limited rollout: a new or changed hook is refused at submit, on the git-push path and at ' +
    'approve unless the platform has enabled hooks for the account that submitted the version; a hook kept ' +
    'exactly as approved is accepted.',
  readHook:
    'Optional, in a limited rollout: a new or changed read hook is refused at submit, on the git-push path and ' +
    'at approve unless the platform has enabled read hooks for the account that submitted the version; a read ' +
    'hook kept exactly as approved is accepted.',
  extends:
    'Optional, in a limited rollout: a new `extends` is refused at submit, on the git-push path and at approve ' +
    'unless the platform has enabled extensions for the account that submitted the version.',
} as const;

describe('hook, readHook and extends are documented as a limited rollout, not RESERVED', () => {
  it.each(Object.keys(ROLLOUT) as (keyof typeof ROLLOUT)[])('%s: the canonical states the sentence', (name) => {
    expect(norm(collection[name]!.description)).toContain(ROLLOUT[name]);
  });

  it.each([
    ['BlockStorageCollectionHook', ROLLOUT.hook],
    ['BlockStorageCollectionReadHook', ROLLOUT.readHook],
    ['BlockStorageCollectionExtends', ROLLOUT.extends],
  ])('%s: its doc carries the sentence', (iface, sentence) => {
    const doc = interfaceDoc(iface);
    expect(doc).toContain(sentence);
    expect(doc).not.toContain('RESERVED');
  });

  it.each([
    ['BlockStorageSharedCollectionDeclaration', 'hook', ROLLOUT.hook],
    ['BlockStorageSharedCollectionDeclaration', 'readHook', ROLLOUT.readHook],
    ['BlockStoragePrivateCollectionDeclaration', 'extends', ROLLOUT.extends],
  ])('%s.%s: its doc carries the sentence', (iface, name, sentence) => {
    const doc = docOf(member(iface, name));
    expect(doc).toContain(sentence);
    expect(doc).not.toContain('RESERVED');
  });

  it.each([['hook'], ['readHook']])('BlockStoragePrivateCollectionDeclaration.%s: points at the rollout, not RESERVED', (name) => {
    const doc = docOf(member('BlockStoragePrivateCollectionDeclaration', name));
    expect(doc).toContain('Limited rollout — see');
    expect(doc).not.toContain('RESERVED');
  });

  it('KNOWN_GAPS lists them as a limited rollout, not among the RESERVED features', () => {
    const gaps = norm(KNOWN_GAPS['storage-server-only-rules']);
    expect(gaps).toContain(
      'A new or changed `hook` or `readHook`, and a new `extends`, are in a limited rollout: each validates ' +
        'offline and is refused at submit, on the git-push path and at approve unless the platform has enabled ' +
        'that feature for the account that submitted the version.',
    );
    const reserved = gaps.slice(gaps.indexOf('RESERVED features'), gaps.indexOf('validate offline and are refused at submit'));
    expect(reserved).toContain('`registry`');
    expect(reserved).not.toMatch(/extends|readHook|`hook`/);
  });
});
